import type { Importer, NormalisedEvent, Section, Slide } from "@/lib/types";
import { nf, sumBy, top } from "@/lib/stats";
import { makeGuess, makeQuiz, makeReveal } from "@/lib/quiz";
import { dayStat, monthBars, num, partSlides, sumHours, total } from "./shared";

export const google: Importer = {
  platform: "google",

  aggregate(events: NormalisedEvent[], year): Section | null {
    const yt = events.filter((e) => e.type === "yt_day");
    const web = events.filter((e) => e.type === "web_day");
    if (!yt.length && !web.length) return null;
    const slides: Slide[] = [];

    if (yt.length) {
      const videos = total(yt.filter((e) => e.payload.kind === "video"), "n");
      const music = total(yt.filter((e) => e.payload.kind === "music"), "n");
      slides.push(
        makeGuess({
          question: `How many YouTube videos do you think you watched in ${year}?`,
          answer: videos,
          unit: "videos",
          reveal: music ? `Plus ${nf.format(music)} plays on YouTube Music.` : "That's a lot of recommendations.",
        }),
      );

      const channels = sumBy(yt.filter((e) => e.payload.kind === "video"), (e) => e.payload.channel as string, (e) => num(e, "n"));
      channels.delete("Unknown");
      if (channels.size) {
        const [best] = top(channels, 1);
        const opt = ([name, n]: [string, number]) => ({ label: name, sub: `${nf.format(n)} videos` });
        const q = makeQuiz({
          question: "Which channel did you watch most?",
          correct: opt(best),
          others: [...channels].filter(([n]) => n !== best[0]).map(opt),
          count: 4,
          reveal: `${best[0]}, ${nf.format(best[1])} videos.`,
          seed: `yt-channel-${year}`,
          label: "Your top channel",
        });
        if (q) slides.push(q);
        slides.push({ kind: "list", label: "Your top YouTube channels", items: top(channels, 3).map(([name, n]) => ({ name, value: `${nf.format(n)} videos` })) });
      }

      const artists = sumBy(yt.filter((e) => e.payload.kind === "music"), (e) => e.payload.channel as string, (e) => num(e, "n"));
      if (artists.size)
        slides.push({ kind: "list", label: "Top on YouTube Music", items: top(artists, 3).map(([name, n]) => ({ name, value: `${nf.format(n)} plays` })) });

      slides.push(...partSlides(sumHours(yt), { what: "watch YouTube", noun: "YouTube", seed: `yt-part-${year}`, label: "Quick quiz" }));
      const busy = dayStat("Your biggest YouTube day", yt, (e) => num(e, "n"), "videos");
      if (busy) slides.push(busy);
      const bars = monthBars("YouTube by month", yt, (e) => num(e, "n"));
      if (bars) slides.push(bars);

      if (videos + music > 0)
        slides.push(
          makeReveal({
            prompt: "Tap to reveal your YouTube type",
            emoji: music > videos ? "🎶" : "📺",
            title: music > videos ? "The Soundtracker" : "The Binge Watcher",
            text: music > videos ? `${nf.format(music)} music plays against ${nf.format(videos)} videos. YouTube is your radio.` : `${nf.format(videos)} videos against ${nf.format(music)} music plays. Eyes on the screen.`,
          }),
        );
    }

    if (web.length) {
      const sites = sumBy(web, (e) => e.payload.domain as string, (e) => num(e, "n"));
      const [best] = top(sites, 1);
      slides.push({ kind: "stat", label: "Pages you opened in Chrome", value: nf.format(total(web, "n")), sub: `across ${nf.format(sites.size)} different sites` });
      const opt = ([name, n]: [string, number]) => ({ label: name, sub: `${nf.format(n)} pages` });
      const q = makeQuiz({
        question: "Which site did you visit most?",
        correct: opt(best),
        others: [...sites].filter(([n]) => n !== best[0]).map(opt),
        count: 4,
        reveal: `${best[0]}, ${nf.format(best[1])} pages.`,
        seed: `web-top-${year}`,
        label: "Your top site",
      });
      if (q) slides.push(q);
      slides.push({ kind: "list", label: "Your most visited sites", items: top(sites, 5).map(([name, n]) => ({ name, value: `${nf.format(n)} pages` })) });
    }

    return slides.length ? { platform: "google", title: "Google", accent: "from-red-500 to-yellow-500", slides } : null;
  },
};
