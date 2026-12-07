import { createHash } from "node:crypto";
import type { NormalisedEvent } from "@/lib/types";
import { dayTs, local } from "@/lib/time";

export const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

type Day = { date: string; sent: number; received: number; words: number; convs: Set<string>; hours: number[]; models: Record<string, number> };
type Convo = { first: Date; last: Date; msgs: number; words: number };

// Collects only counts. Message text is never kept; callers pass in a word count.
export class ChatAcc {
  private days = new Map<string, Day>();
  private convos = new Map<string, Convo>();

  add(conv: string, t: Date, role: "user" | "assistant", words: number, model?: string) {
    const l = local(t);
    const d: Day = this.days.get(l.date) ?? { date: l.date, sent: 0, received: 0, words: 0, convs: new Set(), hours: new Array(24).fill(0), models: {} };
    d.convs.add(conv);
    if (role === "user") {
      d.sent++;
      d.words += words;
      d.hours[l.hour]++;
      if (model) d.models[model] = (d.models[model] ?? 0) + 1;
    } else d.received++;
    this.days.set(l.date, d);

    const c = this.convos.get(conv) ?? { first: t, last: t, msgs: 0, words: 0 };
    c.msgs++;
    c.words += role === "user" ? words : 0;
    if (t < c.first) c.first = t;
    if (t > c.last) c.last = t;
    this.convos.set(conv, c);
  }

  events(): NormalisedEvent[] {
    const out: NormalisedEvent[] = [];
    for (const d of this.days.values())
      out.push({
        type: "chat_day",
        key: d.date,
        ts: dayTs(d.date),
        payload: { sent: d.sent, received: d.received, words: d.words, convs: d.convs.size, hours: d.hours, models: d.models },
      });
    for (const [id, c] of this.convos)
      out.push({
        type: "convo",
        key: createHash("sha1").update(id).digest("hex"),
        ts: c.first,
        payload: { msgs: c.msgs, words: c.words, spanDays: Math.max(1, Math.round((c.last.getTime() - c.first.getTime()) / 86_400_000)) },
      });
    return out;
  }
}
