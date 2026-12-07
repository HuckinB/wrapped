import type { Importer, NormalisedEvent, Section, Slide } from "@/lib/types";
import { nf, sumBy, top } from "@/lib/stats";
import { displayName } from "@/lib/privacy";
import { makeGuess, makeQuiz, makeReveal } from "@/lib/quiz";
import { dayStat, monthBars, num, partSlides, sumHours, total } from "./shared";

export const discord: Importer = {
  platform: "discord",

  aggregate(events: NormalisedEvent[], year): Section | null {
    const days = events.filter((e) => e.type === "msg_day");
    if (!days.length) return null;

    const sent = total(days, "n");
    const slides: Slide[] = [];

    slides.push(
      makeGuess({
        question: `How many Discord messages do you think you sent in ${year}?`,
        answer: sent,
        unit: "messages",
        reveal: `That's ${nf.format(Math.round(sent / 365))} a day on average.`,
      }),
    );
    slides.push({ kind: "stat", label: "Words you typed on Discord", value: nf.format(total(days, "words")), sub: `across ${nf.format(new Set(days.map((e) => e.payload.ch)).size)} chats and channels` });

    const guild = days.filter((e) => e.payload.kind === "guild");
    const servers = sumBy(guild, (e) => e.payload.server as string, (e) => num(e, "n"));
    if (servers.size) {
      const [best] = top(servers, 1);
      const opt = ([name, n]: [string, number]) => ({ label: name, sub: `${nf.format(n)} messages` });
      const q = makeQuiz({
        question: `Which server did you talk in most in ${year}?`,
        correct: opt(best),
        others: [...servers].filter(([n]) => n !== best[0]).map(opt),
        count: 4,
        reveal: `${best[0]}, with ${nf.format(best[1])} messages.`,
        seed: `discord-server-${year}`,
        label: "Where do you hang out?",
      });
      if (q) slides.push(q);
      slides.push({ kind: "list", label: "Your top servers", items: top(servers, 3).map(([name, n]) => ({ name, value: `${nf.format(n)} messages` })) });
    }

    const dms = days.filter((e) => e.payload.kind !== "guild");
    const people = sumBy(dms, (e) => e.payload.name as string, (e) => num(e, "n"));
    if (people.size) {
      const [best] = top(people, 1);
      const opt = ([name, n]: [string, number]) => ({ label: displayName(name), sub: `${nf.format(n)} messages` });
      const q = makeQuiz({
        question: "Who did you message most in DMs?",
        correct: opt(best),
        others: [...people].filter(([n]) => n !== best[0]).map(opt),
        count: 5,
        reveal: `${displayName(best[0])}, with ${nf.format(best[1])} messages.`,
        seed: `discord-dm-${year}`,
        label: "Who's your top DM?",
      });
      if (q) slides.push(q);
    }

    slides.push(...partSlides(sumHours(days), { what: "chat on Discord", noun: "Discord chatting", seed: `discord-part-${year}`, label: "Quick quiz" }));

    const busy = dayStat("Your busiest Discord day", days, (e) => num(e, "n"), "messages");
    if (busy) slides.push(busy);
    const bars = monthBars("Discord by month", days, (e) => num(e, "n"));
    if (bars) slides.push(bars);

    const dmN = total(dms, "n");
    const dmHeavy = dmN > sent * 0.6;
    slides.push(
      makeReveal({
        prompt: "Tap to reveal your Discord type",
        emoji: dmHeavy ? "💌" : "🏰",
        title: dmHeavy ? "The Private Messenger" : "The Server Dweller",
        text: dmHeavy
          ? `${Math.round((dmN / sent) * 100)}% of your messages were in DMs. You like it one-on-one.`
          : `Only ${Math.round((dmN / sent) * 100)}% of your messages were DMs. You live in the servers.`,
      }),
    );

    return { platform: "discord", title: "Discord", accent: "from-indigo-500 to-violet-700", slides };
  },
};
