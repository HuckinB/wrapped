import type { Importer, NormalisedEvent, Section, Slide } from "@/lib/types";
import { longestStreak, nf } from "@/lib/stats";
import { makeGuess } from "@/lib/quiz";
import { dateOf, dayStat, monthBars, num, partSlides, sumHours, total } from "./shared";

export function aiChatImporter(cfg: { platform: string; title: string; accent: string; assistant: string; models?: boolean }): Importer {
  return {
    platform: cfg.platform,

    aggregate(events: NormalisedEvent[], year): Section | null {
      const days = events.filter((e) => e.type === "chat_day");
      const convos = events.filter((e) => e.type === "convo");
      if (!days.length) return null;

      const sent = total(days, "sent");
      const received = total(days, "received");
      const words = total(days, "words");
      const slides: Slide[] = [];

      slides.push(
        makeGuess({
          question: `How many messages do you think you sent ${cfg.assistant} in ${year}?`,
          answer: sent,
          unit: "messages",
          reveal: `And ${cfg.assistant} replied ${nf.format(received)} times.`,
        }),
      );
      slides.push({
        kind: "stat",
        label: `Conversations with ${cfg.assistant}`,
        value: nf.format(convos.length || days.reduce((s, e) => s + num(e, "convs"), 0)),
        sub: `${nf.format(days.length)} days you showed up`,
      });
      slides.push({
        kind: "stat",
        label: "Words you typed",
        value: nf.format(words),
        sub: `about ${nf.format(Math.max(1, Math.round(words / 250)))} pages of a book`,
      });

      slides.push(...partSlides(sumHours(days), { what: `chat with ${cfg.assistant}`, noun: `${cfg.assistant} chats`, seed: `${cfg.platform}-part-${year}`, label: "Quick quiz" }));

      const busy = dayStat(`Your busiest day with ${cfg.assistant}`, days, (e) => num(e, "sent"), "messages");
      if (busy) slides.push(busy);

      const streak = longestStreak(days.map(dateOf));
      if (streak > 1) slides.push({ kind: "stat", label: "Longest streak", value: `${streak} days`, sub: "in a row, chatting every day" });

      const bars = monthBars(`${cfg.title} by month`, days, (e) => num(e, "sent"));
      if (bars) slides.push(bars);

      if (cfg.models) {
        const m = new Map<string, number>();
        for (const e of days) for (const [k, v] of Object.entries((e.payload.models ?? {}) as Record<string, number>)) m.set(k, (m.get(k) ?? 0) + v);
        const list = [...m].sort((a, b) => b[1] - a[1]).slice(0, 3);
        if (list.length)
          slides.push({ kind: "list", label: "Your favourite models", items: list.map(([name, n]) => ({ name, value: `${nf.format(n)} messages` })) });
      }

      if (convos.length) {
        const longest = convos.reduce((a, b) => (num(b, "msgs") > num(a, "msgs") ? b : a));
        slides.push({
          kind: "stat",
          label: "Your longest conversation",
          value: `${nf.format(num(longest, "msgs"))} messages`,
          sub: num(longest, "spanDays") > 1 ? `stretched over ${num(longest, "spanDays")} days` : "in a single sitting",
        });
        const avg = convos.reduce((s, e) => s + num(e, "msgs"), 0) / convos.length;
        const deep = avg >= 12;
        slides.push({
          kind: "reveal",
          label: "Your type",
          prompt: `Tap to reveal how you use ${cfg.assistant}`,
          emoji: deep ? "🤿" : "⚡",
          title: deep ? "The Deep Diver" : "The Quick Asker",
          text: deep
            ? `Your chats average ${Math.round(avg)} messages. You stay for the whole conversation.`
            : `Your chats average ${Math.round(avg)} messages. Ask, get, go.`,
        });
      }

      return { platform: cfg.platform, title: cfg.title, accent: cfg.accent, slides };
    },
  };
}
