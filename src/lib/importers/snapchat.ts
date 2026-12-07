import type { Importer, NormalisedEvent, Section, Slide } from "@/lib/types";
import { MONTHS, duration, nf, prettyDate, sumBy, top } from "@/lib/stats";
import { displayName } from "@/lib/privacy";

const num = (e: NormalisedEvent, k: string) => (e.payload[k] as number) ?? 0;
const total = (evs: NormalisedEvent[], k: string) => evs.reduce((s, e) => s + num(e, k), 0);

export const snapchat: Importer = {
  platform: "snapchat",

  aggregate(events): Section | null {
    const by = (t: string) => events.filter((e) => e.type === t);
    const snaps = by("snap_day");
    const chats = by("chat_day");
    if (!snaps.length && !chats.length) return null;

    const slides: Slide[] = [];

    const sentSnaps = total(snaps, "sent");
    if (snaps.length) {
      slides.push({
        kind: "stat",
        label: "Snaps sent",
        value: nf.format(sentSnaps),
        sub: `${nf.format(total(snaps, "received"))} received`,
      });
      const v = total(snaps, "sentVideo");
      const i = total(snaps, "sentImage");
      if (v + i > 0)
        slides.push({
          kind: "bars",
          label: v > i ? "You're a video snapper" : "You're a photo snapper",
          items: [
            { name: "Videos", value: v },
            { name: "Photos", value: i },
          ],
        });
    }

    const sentChats = total(chats, "sent");
    if (chats.length)
      slides.push({
        kind: "stat",
        label: "Chats sent",
        value: nf.format(sentChats),
        sub: `${nf.format(total(chats, "received"))} received`,
      });

    const all = [...snaps, ...chats];
    const friends = sumBy(all, (e) => e.payload.contact as string, (e) => num(e, "sent") + num(e, "received"));
    if (friends.size)
      slides.push({
        kind: "list",
        label: "Your top friends on Snapchat",
        items: top(friends, 3).map(([name, n]) => ({ name: displayName(name), value: `${nf.format(n)} snaps and chats` })),
      });

    const perDay = sumBy(all, (e) => e.ts.toISOString().slice(0, 10), (e) => num(e, "sent") + num(e, "received"));
    if (perDay.size) {
      const [[day, n]] = top(perDay, 1);
      slides.push({ kind: "stat", label: "Your busiest Snapchat day", value: prettyDate(day), sub: `${nf.format(n)} snaps and chats` });
    }

    const months = new Array(12).fill(0) as number[];
    for (const e of all) months[e.ts.getUTCMonth()] += num(e, "sent") + num(e, "received");
    if (months.some(Boolean))
      slides.push({
        kind: "bars",
        label: `Snapchat by month · busiest was ${MONTHS[months.indexOf(Math.max(...months))]}`,
        items: months.map((value, i) => ({ name: MONTHS[i], value })),
      });

    const posts = by("story_post");
    if (posts.length)
      slides.push({
        kind: "stat",
        label: "Views on your stories",
        value: nf.format(total(posts, "views")),
        sub: `across ${nf.format(posts.length)} stories · ${nf.format(total(posts, "replies"))} replies`,
      });

    const watched = total(by("storyview_day"), "n");
    if (watched) slides.push({ kind: "stat", label: "Stories you watched", value: nf.format(watched) });

    const calls = by("call");
    if (calls.length)
      slides.push({
        kind: "stat",
        label: "Time on Snapchat calls",
        value: duration(total(calls, "sec") * 1000),
        sub: `${nf.format(calls.length)} ${calls.length === 1 ? "call" : "calls"}`,
      });

    const profile = by("profile")[0];
    if (profile)
      slides.push({
        kind: "stat",
        label: "Your Snapscore",
        value: nf.format(num(profile, "snapscore")),
        sub: num(profile, "friends") ? `${nf.format(num(profile, "friends"))} friends` : undefined,
      });

    return slides.length ? { platform: "snapchat", title: "Snapchat", accent: "from-yellow-400 to-orange-600", slides } : null;
  },
};
