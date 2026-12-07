import type { NormalisedEvent, Slide } from "@/lib/types";
import { MONTHS, nf, prettyDate, sumBy, top } from "@/lib/stats";
import { makeQuiz, makeReveal, partPersona } from "@/lib/quiz";

export const PART_LABELS = ["Night", "Morning", "Afternoon", "Evening"];
export const PART_SUB = ["12 to 6 AM", "6 AM to 12 PM", "12 to 6 PM", "6 PM to 12 AM"];

export const num = (e: NormalisedEvent, k: string) => (e.payload[k] as number) ?? 0;
export const total = (evs: NormalisedEvent[], k: string) => evs.reduce((s, e) => s + num(e, k), 0);
export const dateOf = (e: NormalisedEvent) => e.ts.toISOString().slice(0, 10);

export function sumHours(events: NormalisedEvent[]) {
  const h = new Array<number>(24).fill(0);
  for (const e of events) {
    const x = e.payload.hours;
    if (Array.isArray(x)) x.forEach((v, i) => i < 24 && (h[i] += Number(v) || 0));
  }
  return h;
}

export const partsOf = (hours: number[]) => [0, 1, 2, 3].map((p) => hours.slice(p * 6, p * 6 + 6).reduce((a, b) => a + b, 0));

// "When do you X most?" quiz + persona reveal.
export function partSlides(hours: number[], o: { what: string; noun: string; seed: string; label: string }): Slide[] {
  const parts = partsOf(hours);
  if (!parts.some(Boolean)) return [];
  const best = parts.indexOf(Math.max(...parts));
  const opt = (p: number) => ({ label: PART_LABELS[p], sub: PART_SUB[p] });
  const out: Slide[] = [];
  const q = makeQuiz({
    question: `When do you ${o.what} the most?`,
    correct: opt(best),
    others: [0, 1, 2, 3].filter((p) => p !== best).map(opt),
    reveal: `${PART_LABELS[best]}, with ${Math.round((parts[best] / parts.reduce((a, b) => a + b, 0)) * 100)}% of it.`,
    seed: o.seed,
    label: o.label,
  });
  if (q) out.push(q);
  const p = partPersona(best, o.noun);
  out.push(makeReveal({ prompt: "Tap to reveal your type", emoji: p.emoji, title: p.title, text: p.text }));
  return out;
}

export function busiestDay(events: NormalisedEvent[], val: (e: NormalisedEvent) => number): [string, number] | null {
  const [best] = top(sumBy(events, dateOf, val), 1);
  return best ?? null;
}

export function dayStat(label: string, events: NormalisedEvent[], val: (e: NormalisedEvent) => number, unit: string): Slide | null {
  const b = busiestDay(events, val);
  return b ? { kind: "stat", label, value: prettyDate(b[0]), sub: `${nf.format(Math.round(b[1]))} ${unit}` } : null;
}

export function monthBars(label: string, events: NormalisedEvent[], val: (e: NormalisedEvent) => number): Slide | null {
  const months = new Array(12).fill(0) as number[];
  for (const e of events) months[e.ts.getUTCMonth()] += val(e);
  if (!months.some(Boolean)) return null;
  return {
    kind: "bars",
    label: `${label} · busiest was ${MONTHS[months.indexOf(Math.max(...months))]}`,
    items: months.map((value, m) => ({ name: MONTHS[m], value: Math.round(value) })),
  };
}
