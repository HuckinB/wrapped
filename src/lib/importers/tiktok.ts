import type { Importer, NormalisedEvent, Section, Slide } from "@/lib/types";
import { MONTHS, MONTHS_FULL, PART_NAMES, duration, hourLabel, nf, prettyDate, sumBy, top } from "@/lib/stats";
import { makeGuess, makeQuiz, makeReveal, partPersona } from "@/lib/quiz";
import { displayName } from "@/lib/privacy";

const num = (e: NormalisedEvent, k: string) => (e.payload[k] as number) ?? 0;
const total = (evs: NormalisedEvent[], k: string) => evs.reduce((s, e) => s + num(e, k), 0);

export const tiktok: Importer = {
  platform: "tiktok",

  aggregate(events, year): Section | null {
    const by = (t: string) => events.filter((e) => e.type === t);
    const watch = by("watch_day");
    if (!watch.length) return null;

    const videos = total(watch, "videos");
    const ms = total(watch, "ms");
    const slides: Slide[] = [];

    slides.push({
      kind: "stat",
      label: "Videos watched",
      value: nf.format(videos),
      sub: `about ${nf.format(Math.round(videos / watch.length))} on every day you scrolled`,
    });
    slides.push(
      makeGuess({
        question: `How many hours do you think you spent scrolling TikTok in ${year}?`,
        answer: Math.round(ms / 3_600_000),
        unit: "hours",
        reveal: `About ${duration(ms)} (estimated), or ${(ms / 86_400_000).toFixed(1)} full days of your year.`,
      }),
    );

    const binge = watch.reduce((a, b) => (num(b, "videos") > num(a, "videos") ? b : a));
    slides.push({
      kind: "stat",
      label: "Your biggest binge day",
      value: prettyDate(binge.key),
      sub: `${nf.format(num(binge, "videos"))} videos · ${duration(num(binge, "ms"))}`,
    });

    const longest = watch.reduce((a, b) => (num(b, "longestMs") > num(a, "longestMs") ? b : a));
    if (num(longest, "longestMs") > 0)
      slides.push({
        kind: "stat",
        label: "Longest single scroll session",
        value: duration(num(longest, "longestMs")),
        sub: `on ${prettyDate(longest.key)}, without a 5 minute break`,
      });

    const hours = new Array(24).fill(0) as number[];
    for (const e of watch) (e.payload.hours as number[]).forEach((n, h) => (hours[h] += n));
    const parts = PART_NAMES.map((_, p) => hours.slice(p * 6, p * 6 + 6).reduce((a, b) => a + b, 0));
    const peakPart = parts.indexOf(Math.max(...parts));
    const partOpt = (p: number) => ({ label: PART_NAMES[p], sub: `${nf.format(parts[p])} videos` });
    const partQuiz = makeQuiz({
      question: "When do you scroll the most?",
      correct: partOpt(peakPart),
      others: [0, 1, 2, 3].filter((p) => p !== peakPart).map(partOpt),
      reveal: `${PART_NAMES[peakPart]}, with a peak around ${hourLabel(hours.indexOf(Math.max(...hours)))}.`,
      seed: `tiktok-part-${year}`,
    });
    if (partQuiz) slides.push(partQuiz);
    slides.push({
      kind: "bars",
      label: `When you scroll · peak hour is ${hourLabel(hours.indexOf(Math.max(...hours)))}`,
      items: PART_NAMES.map((name, p) => ({ name, value: parts[p] })),
    });

    const months = new Array(12).fill(0) as number[];
    for (const e of watch) months[Number(e.key.slice(5, 7)) - 1] += num(e, "videos");
    const bestMonth = months.indexOf(Math.max(...months));
    const monthOpt = (m: number) => ({ label: MONTHS_FULL[m], sub: `${nf.format(months[m])} videos` });
    const monthQuiz = makeQuiz({
      question: `Which month did you watch the most TikTok in ${year}?`,
      correct: monthOpt(bestMonth),
      others: months.map((_, m) => m).filter((m) => m !== bestMonth && months[m] > 0).map(monthOpt),
      reveal: `${MONTHS_FULL[bestMonth]}, with ${nf.format(months[bestMonth])} videos.`,
      seed: `tiktok-month-${year}`,
    });
    if (monthQuiz) slides.push(monthQuiz);
    slides.push({
      kind: "bars",
      label: `Videos by month · busiest was ${MONTHS[months.indexOf(Math.max(...months))]}`,
      items: months.map((value, i) => ({ name: MONTHS[i], value })),
    });

    const persona = partPersona(peakPart, "scrolling");
    slides.push(
      makeReveal({
        prompt: "Tap to reveal your scroller type",
        emoji: persona.emoji,
        title: persona.title,
        text: `${persona.text} On a typical scrolling day you watch ${nf.format(Math.round(videos / watch.length))} videos.`,
      }),
    );

    const likes = total(by("like_day"), "n");
    const engagement = [
      { name: "Likes", value: likes },
      { name: "Shares", value: total(by("share_day"), "n") },
      { name: "Comments", value: total(by("comment_day"), "n") },
      { name: "Searches", value: total(by("search_day"), "n") },
    ].filter((x) => x.value > 0);
    if (engagement.length)
      slides.push({
        kind: "bars",
        label: likes >= 2000 ? "How you engage (TikTok only exports your last 2,000 likes)" : "How you engage",
        items: engagement,
      });

    const opens = by("login_day");
    if (opens.length)
      slides.push({
        kind: "stat",
        label: "Times you opened TikTok",
        value: nf.format(total(opens, "n")),
        sub: `on ${nf.format(opens.length)} different days`,
      });

    const chats = by("chat_day");
    const sent = total(chats, "sent");
    const received = total(chats, "received");
    if (sent + received > 0) {
      const perContact = sumBy(chats, (e) => e.payload.contact as string, (e) => num(e, "sent") + num(e, "received"));
      slides.push({
        kind: "stat",
        label: "Messages you sent on TikTok",
        value: nf.format(sent),
        sub: `${nf.format(received)} received across ${nf.format(perContact.size)} chats`,
      });
      slides.push({
        kind: "list",
        label: "Your top chats",
        items: top(perContact, 3).map(([name, n]) => ({ name: displayName(name), value: `${nf.format(n)} messages` })),
      });
    }

    const gained = total(by("follower_day"), "n");
    const followed = total(by("following_day"), "n");
    if (gained + followed > 0)
      slides.push({
        kind: "stat",
        label: "New followers",
        value: nf.format(gained),
        sub: `and you followed ${nf.format(followed)} new accounts`,
      });

    const lives = total(by("live_day"), "n");
    if (lives > 0) slides.push({ kind: "stat", label: "LIVEs you dropped into", value: nf.format(lives) });

    return { platform: "tiktok", title: "TikTok", accent: "from-pink-500 to-cyan-600", slides };
  },
};
