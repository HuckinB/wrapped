import { OWNER } from "@/lib/users";
import { getConnection } from "@/lib/oauth/connections";
import type { Importer, NormalisedEvent, Section, Slide } from "@/lib/types";
import { MONTHS, nf, prettyDate, sumBy, top } from "@/lib/stats";
import { local } from "@/lib/time";
import { makeGuess, makeQuiz, makeReveal } from "@/lib/quiz";

const API = "https://api.steampowered.com";

type Owned = { appid: number; name?: string; playtime_forever: number; playtime_2weeks?: number; rtime_last_played?: number; has_community_visible_stats?: boolean };
type Ach = { apiname: string; achieved: number; unlocktime: number };

async function api<T>(path: string, params: Record<string, string>, tries = 3): Promise<T | null> {
  const url = `${API}/${path}?${new URLSearchParams(params)}`;
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url);
    if (res.ok) return (await res.json()) as T;
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
      continue;
    }
    return null; // 400/403: game has no stats or private details
  }
  return null;
}

async function pool<T, R>(items: T[], size: number, fn: (i: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) out.push(await fn(items[next++]));
    }),
  );
  return out;
}

const hrs = (min: number) => (min >= 600 ? nf.format(Math.round(min / 60)) : (min / 60).toFixed(1));

// Run daily: Steam only exposes lifetime playtime, so each run stores a snapshot and
// aggregate() derives the year from diffs. Achievements carry real unlock times.
export const steam: Importer = {
  platform: "steam",
  lookbackDays: 7,

  async run({ year, userId }) {
    const conn = await getConnection(userId, "steam");
    const steamid = conn?.accountId ?? (userId === OWNER ? process.env.STEAM_ID : undefined);
    if (!steamid) {
      if (userId !== OWNER) return [];
      throw new Error("Connect Steam on /admin (or set STEAM_ID)");
    }
    const key = process.env.STEAM_API_KEY;
    if (!key) throw new Error("STEAM_API_KEY is not set on the server");

    const owned = await api<{ response: { games?: Owned[] } }>("IPlayerService/GetOwnedGames/v1/", {
      key,
      steamid,
      include_appinfo: "1",
      include_played_free_games: "1",
      format: "json",
    });
    const games = owned?.response.games;
    if (!games?.length) throw new Error("No games returned. Set Steam profile > Game details to Public, and check STEAM_ID.");

    const now = new Date();
    const date = local(now).date;
    const events: NormalisedEvent[] = [];

    for (const g of games)
      if (g.playtime_forever > 0)
        events.push({
          type: "playtime",
          key: `${date}|${g.appid}`,
          ts: now,
          payload: { app: g.appid, name: g.name ?? `App ${g.appid}`, min: g.playtime_forever, last: g.rtime_last_played ?? 0, rec: g.playtime_2weeks ?? 0 },
        });
    events.push({
      type: "library",
      key: date,
      ts: now,
      payload: { owned: games.length, unplayed: games.filter((g) => g.playtime_forever === 0).length },
    });

    // Achievements for games touched this year
    const since = Date.UTC(year, 0, 1) / 1000;
    // Steam may omit last-played times; then check achievements on every game that has stats.
    const hasLast = games.some((g) => (g.rtime_last_played ?? 0) > 0);
    const active = hasLast
      ? games.filter((g) => g.playtime_forever > 0 && (g.rtime_last_played ?? 0) >= since)
      : games.filter((g) => g.playtime_forever > 0 && g.has_community_visible_stats !== false);
    await pool(active, 6, async (g) => {
      const r = await api<{ playerstats?: { achievements?: Ach[] } }>("ISteamUserStats/GetPlayerAchievements/v1/", {
        key,
        steamid,
        appid: String(g.appid),
        l: "en",
      });
      for (const a of r?.playerstats?.achievements ?? [])
        if (a.achieved && a.unlocktime)
          events.push({
            type: "achievement",
            key: `${g.appid}|${a.apiname}`,
            ts: new Date(a.unlocktime * 1000),
            payload: { game: g.name ?? `App ${g.appid}` },
          });
    });

    return events;
  },

  aggregate(events: NormalisedEvent[], year: number): Section | null {
    const yStart = Date.UTC(year, 0, 1);
    const rows = events.filter((e) => e.type === "playtime").sort((a, b) => a.ts.getTime() - b.ts.getTime());
    const inYear = rows.filter((e) => e.ts.getTime() >= yStart);
    if (!inYear.length) return null;

    const firstSnap = rows[0].ts.getTime();
    const hasBaseline = firstSnap < yStart; // a snapshot from before Jan 1
    const lastSnap = inYear[inYear.length - 1].ts.getTime();
    const spanDays = (lastSnap - (hasBaseline ? yStart : inYear[0].ts.getTime())) / 86_400_000;
    const trackedSince = hasBaseline ? null : local(new Date(inYear[0].ts)).date;

    // Per-app deltas between consecutive snapshots
    const byApp = new Map<number, NormalisedEvent[]>();
    for (const r of rows) byApp.set(r.payload.app as number, [...(byApp.get(r.payload.app as number) ?? []), r]);

    const yearMin = new Map<string, number>();
    const months = new Array(12).fill(0) as number[];
    const perDay = new Map<string, Map<string, number>>();
    for (const list of byApp.values()) {
      const name = list[list.length - 1].payload.name as string;
      const appFirstTs = list[0].ts.getTime();
      let prev = appFirstTs <= firstSnap + 86_400_000 ? (list[0].payload.min as number) : 0; // new library entries start at 0
      let prevTs = appFirstTs;
      for (const r of list) {
        const min = r.payload.min as number;
        const delta = r.ts.getTime() >= yStart ? Math.max(min - prev, 0) : 0;
        if (delta) {
          const l = local(r.ts);
          yearMin.set(name, (yearMin.get(name) ?? 0) + delta);
          months[l.month] += delta;
          // Only attribute to a single day when snapshots are consecutive; a missed run would smear days together.
          if (r.ts.getTime() - prevTs <= 2 * 86_400_000) {
            const day = perDay.get(l.date) ?? new Map<string, number>();
            day.set(name, (day.get(name) ?? 0) + delta);
            perDay.set(l.date, day);
          }
        }
        prevTs = r.ts.getTime();
        prev = min;
      }
    }
    const trackedMin = [...yearMin.values()].reduce((a, b) => a + b, 0);

    // Games touched this year, from the newest snapshot
    const latest = new Map<number, NormalisedEvent>();
    for (const r of inYear) latest.set(r.payload.app as number, r);
    const ach = events.filter((e) => e.type === "achievement" && e.ts.getTime() >= yStart);
    const achGames = new Set(ach.map((e) => e.payload.game as string));
    const everPlayed = [...latest.values()];
    const hasLast = everPlayed.some((r) => (r.payload.last as number) > 0);
    // Without last-played times, "this year" = games with tracked playtime diffs or recent (2-week) play.
    const active = hasLast
      ? everPlayed.filter((r) => (r.payload.last as number) * 1000 >= yStart)
      : everPlayed.filter((r) => yearMin.has(r.payload.name as string) || (r.payload.rec as number) > 0 || achGames.has(r.payload.name as string));
    const knownYear = hasLast || active.length > 0;
    const lib = events.filter((e) => e.type === "library").sort((a, b) => b.ts.getTime() - a.ts.getTime())[0];

    // Ranking: diffs once there's enough history, otherwise all-time hours of this year's games
    const useDiff = spanDays >= 30 && trackedMin >= 60;
    const ranked: [string, number][] = useDiff
      ? top(yearMin, 12)
      : (hasLast ? active : everPlayed).map((r) => [r.payload.name as string, r.payload.min as number] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const suffix = useDiff ? "" : " all time";
    const allTime = !useDiff && !hasLast;

    const slides: Slide[] = [
      {
        kind: "stat",
        label: knownYear ? `Games you played in ${year}` : "Games you've played",
        value: nf.format(knownYear ? active.length : everPlayed.length),
        sub: lib
          ? `out of ${nf.format(lib.payload.owned as number)} in your library${knownYear && !hasLast ? " (from achievements and recent play)" : ""}`
          : undefined,
      },
    ];

    if (trackedMin >= 300 && spanDays >= 14)
      slides.push(
        makeGuess({
          question: `How many hours do you think you played on Steam in ${year}?`,
          answer: Math.round(trackedMin / 60),
          unit: "hours",
          reveal: trackedSince ? `Tracked since ${prettyDate(trackedSince)}, so the full year is higher.` : `That's ${(trackedMin / 1440).toFixed(1)} full days.`,
        }),
      );

    if (ranked.length) {
      const opt = ([name, min]: [string, number]) => ({ label: name, sub: `${hrs(min)} hours${suffix}` });
      const q = makeQuiz({
        question: allTime ? "What is your most played Steam game of all time?" : `What was your most played game of ${year}?`,
        correct: opt(ranked[0]),
        others: ranked.slice(1).map(opt),
        reveal: `${ranked[0][0]}, with ${hrs(ranked[0][1])} hours${suffix}.`,
        seed: `steam-top-${year}`,
      });
      if (q) slides.push(q);
      slides.push({
        kind: "list",
        label: useDiff ? "Your top games" : allTime ? "Your most played games (all time)" : "Your top games (all-time hours)",
        items: ranked.slice(0, 5).map(([name, min]) => ({ name, value: `${hrs(min)} hours${suffix}` })),
      });
    }

    if (spanDays >= 45 && trackedMin > 0)
      slides.push({
        kind: "bars",
        label: `Steam hours by month · busiest was ${MONTHS[months.indexOf(Math.max(...months))]}`,
        items: months.map((m, i) => ({ name: MONTHS[i], value: Math.round(m / 60) })),
      });

    if (perDay.size >= 7) {
      const byDay = sumBy([...perDay], ([d]) => d, ([, apps]) => [...apps.values()].reduce((a, b) => a + b, 0));
      const [[day, min]] = top(byDay, 1);
      const [[game]] = top(perDay.get(day)!, 1);
      slides.push({ kind: "stat", label: "Your biggest gaming day", value: prettyDate(day), sub: `${hrs(min)} hours, mostly ${game}` });
    }

    if (ach.length) {
      const [topGame] = top(sumBy(ach, (e) => e.payload.game as string, () => 1), 1);
      slides.push({
        kind: "stat",
        label: "Achievements unlocked",
        value: nf.format(ach.length),
        sub: `most of them in ${topGame[0]} (${nf.format(topGame[1])})`,
      });
    }

    if (lib) {
      const owned = lib.payload.owned as number;
      const unplayed = lib.payload.unplayed as number;
      const pct = Math.round((unplayed / owned) * 100);
      slides.push({ kind: "stat", label: "Games you own but never played", value: nf.format(unplayed), sub: `${pct}% of your library` });
      slides.push(
        pct >= 50
          ? makeReveal({ prompt: "Tap to reveal your Steam type", emoji: "🗃️", title: "The Collector", text: `${pct}% of your library is untouched. The sales got you again.` })
          : pct >= 25
            ? makeReveal({ prompt: "Tap to reveal your Steam type", emoji: "🛒", title: "The Optimist", text: `${nf.format(unplayed)} games waiting for "one day". You mean well.` })
            : makeReveal({ prompt: "Tap to reveal your Steam type", emoji: "🏁", title: "The Finisher", text: `Only ${pct}% of your library is unplayed. You actually play what you buy.` }),
      );
    }

    return { platform: "steam", title: "Steam", accent: "from-sky-500 to-indigo-700", slides };
  },
};
