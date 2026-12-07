import { createHash } from "node:crypto";
import type { Importer, NormalisedEvent, Section } from "@/lib/types";
import { longestStreak, nf, top } from "@/lib/stats";
import { makeGuess, makeQuiz } from "@/lib/quiz";
import { getConnection } from "@/lib/oauth/connections";
import { OWNER } from "@/lib/users";

const QUERY = `
query($login:String!,$from:DateTime!,$to:DateTime!){
  user(login:$login){
    contributionsCollection(from:$from,to:$to){
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      restrictedContributionsCount
      contributionCalendar{ weeks{ contributionDays{ date contributionCount } } }
      commitContributionsByRepository(maxRepositories:100){
        repository{ nameWithOwner isPrivate owner{ login } primaryLanguage{ name } }
        contributions{ totalCount }
      }
    }
  }
}`;

type Resp = {
  data?: {
    user: {
      contributionsCollection: {
        totalCommitContributions: number;
        totalPullRequestContributions: number;
        totalIssueContributions: number;
        totalPullRequestReviewContributions: number;
        restrictedContributionsCount: number;
        contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] };
        commitContributionsByRepository: {
          repository: { nameWithOwner: string; isPrivate: boolean; owner: { login: string }; primaryLanguage: { name: string } | null };
          contributions: { totalCount: number };
        }[];
      };
    };
  };
  errors?: { message: string }[];
};

export const github: Importer = {
  platform: "github",

  async run({ userId, year }) {
    const conn = await getConnection(userId, "github");
    const owner = userId === OWNER;
    const login = conn?.accountId ?? (owner ? process.env.GITHUB_USER : undefined);
    const token = conn?.token ?? (owner ? process.env.GITHUB_TOKEN : undefined);
    if (!login || !token) {
      if (!owner) return [];
      throw new Error("Connect GitHub on /admin (or set GITHUB_USER / GITHUB_TOKEN)");
    }

    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        query: QUERY,
        variables: { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
      }),
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const json = (await res.json()) as Resp;
    if (json.errors?.length || !json.data) throw new Error(json.errors?.map((e) => e.message).join("; ") ?? "No data");

    const c = json.data.user.contributionsCollection;
    const events: NormalisedEvent[] = [];

    for (const w of c.contributionCalendar.weeks)
      for (const d of w.contributionDays)
        if (d.contributionCount > 0)
          events.push({ type: "day", key: d.date, ts: new Date(d.date + "T12:00:00Z"), payload: { count: d.contributionCount } });

    // Friends' private repo names are never stored (their page is public); the owner opted in to showing his own.
    let hiddenN = 0;
    for (const r of c.commitContributionsByRepository) {
      const own = r.repository.owner.login.toLowerCase() === login.toLowerCase();
      const hide = r.repository.isPrivate && !owner;
      events.push({
        type: "repo",
        key: hide ? `${year}:${createHash("sha1").update(r.repository.nameWithOwner).digest("hex")}` : `${year}:${r.repository.nameWithOwner}`,
        ts: new Date(`${year}-12-31T12:00:00Z`),
        payload: {
          name: hide ? `Private repo ${++hiddenN}` : r.repository.nameWithOwner,
          private: r.repository.isPrivate,
          owner: hide && !own ? "Other organisations" : r.repository.owner.login,
          own,
          language: r.repository.primaryLanguage?.name ?? null,
          commits: r.contributions.totalCount,
        },
      });
    }

    events.push({
      type: "totals",
      key: String(year),
      ts: new Date(`${year}-12-31T12:00:00Z`),
      payload: {
        commits: c.totalCommitContributions,
        prs: c.totalPullRequestContributions,
        issues: c.totalIssueContributions,
        reviews: c.totalPullRequestReviewContributions,
        restricted: c.restrictedContributionsCount,
      },
    });

    return events;
  },

  aggregate(events, year): Section | null {
    const days = events.filter((e) => e.type === "day");
    const repos = events.filter((e) => e.type === "repo");
    const totals = events.find((e) => e.type === "totals")?.payload as
      | { commits: number; prs: number; issues: number; reviews: number }
      | undefined;
    if (!days.length) return null;

    const total = days.reduce((s, d) => s + (d.payload.count as number), 0);
    const busiest = days.reduce((a, b) => ((b.payload.count as number) > (a.payload.count as number) ? b : a));
    const streak = longestStreak(days.map((d) => d.key));

    type RepoP = { name: string; language: string | null; commits: number; private?: boolean; owner?: string; own?: boolean };
    const repoMap = new Map<string, number>();
    const langMap = new Map<string, number>();
    const ownerMap = new Map<string, number>();
    let privateCommits = 0;
    let allCommits = 0;
    // Private repo names are shown by default; set WRAPPED_HIDE_PRIVATE_REPOS=1 to anonymise them.
    const hide = process.env.WRAPPED_HIDE_PRIVATE_REPOS === "1";
    const privates = repos.map((r) => r.payload as RepoP).filter((p) => p.private).sort((a, b) => b.commits - a.commits);
    const label = new Map<RepoP, string>(hide ? privates.map((p, i) => [p, `Private repo ${i + 1}${p.own === false && p.owner ? ` · ${p.owner}` : ""}`]) : []);
    for (const r of repos) {
      const p = r.payload as RepoP;
      if (p.name === "Private repo") continue; // legacy anonymised rows from earlier imports
      const name = label.get(p) ?? p.name;
      repoMap.set(name, (repoMap.get(name) ?? 0) + p.commits);
      if (p.language) langMap.set(p.language, (langMap.get(p.language) ?? 0) + p.commits);
      if (p.owner) ownerMap.set(p.own ? "Personal" : p.owner, (ownerMap.get(p.own ? "Personal" : p.owner) ?? 0) + p.commits);
      allCommits += p.commits;
      if (p.private) privateCommits += p.commits;
    }

    const topLang = top(langMap, 1)[0];
    const langQuiz = topLang
      ? makeQuiz({
          question: `Which language did you commit the most in ${year}?`,
          correct: { label: topLang[0], sub: `${nf.format(topLang[1])} commits` },
          others: [...langMap].filter(([l]) => l !== topLang[0]).map(([l, n]) => ({ label: l, sub: `${nf.format(n)} commits` })),
          reveal: `${topLang[0]}, with ${nf.format(topLang[1])} commits.`,
          seed: `github-lang-${year}`,
        })
      : null;

    const slides: Section["slides"] = [
      makeGuess({
        question: `How many contributions do you think you made on GitHub in ${year}?`,
        answer: total,
        unit: "contributions",
        reveal: `Across ${days.length} active days.`,
      }),
      {
        kind: "stat",
        label: "Busiest day",
        value: new Date(busiest.key).toLocaleDateString("en-GB", { day: "numeric", month: "long" }),
        sub: `${nf.format(busiest.payload.count as number)} contributions`,
      },
      { kind: "stat", label: "Longest streak", value: `${streak} days`, sub: "in a row" },
      { kind: "list", label: "Top repos", items: top(repoMap, 5).map(([name, n]) => ({ name, value: `${nf.format(n)} commits` })) },
      ...(langQuiz ? [langQuiz] : []),
      { kind: "bars", label: "Top languages", items: top(langMap, 5).map(([name, value]) => ({ name, value })) },
    ];
    if (privateCommits > 0 && allCommits > 0)
      slides.push({
        kind: "stat",
        label: "Of your commits were in private repos",
        value: `${Math.round((privateCommits / allCommits) * 100)}%`,
        sub: `${nf.format(privateCommits)} private · ${nf.format(allCommits - privateCommits)} public`,
      });
    if (ownerMap.size > 1)
      slides.push({
        kind: "list",
        label: "Where you commit",
        items: top(ownerMap, 4).map(([name, n]) => ({ name, value: `${nf.format(n)} commits` })),
      });
    if (totals && (totals.prs || totals.reviews))
      slides.push({
        kind: "stat",
        label: "Pull requests opened",
        value: nf.format(totals.prs),
        sub: `${nf.format(totals.reviews)} reviews · ${nf.format(totals.issues)} issues`,
      });

    return { platform: "github", title: "GitHub", accent: "from-emerald-500 to-teal-700", slides };
  },
};
