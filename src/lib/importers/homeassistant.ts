import type { Importer, NormalisedEvent, Section, Slide } from "@/lib/types";
import { MONTHS_FULL, nf, prettyDate, top } from "@/lib/stats";
import { dayTs, local } from "@/lib/time";
import { makeGuess, makeQuiz } from "@/lib/quiz";
import { dateOf, monthBars } from "./shared";

// HA_ENTITIES="sensor.steps:Steps:max:steps;binary_sensor.front_door:Door opens:opens;sensor.lounge_temp:Lounge temp:mean:°C"
// Format per entity: entity_id:Label:aggregation[:unit]
// max = daily max (counters that reset daily) · delta = daily growth of a total_increasing meter
// mean = daily average · hours_on = hours spent "on" · opens = times it switched to "on"
const AGGS = ["max", "delta", "mean", "hours_on", "opens"] as const;
type Agg = (typeof AGGS)[number];
type Spec = { entity: string; label: string; agg: Agg; unit: string };

function specs(): Spec[] {
  return (process.env.HA_ENTITIES ?? "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [entity, label, agg, unit = ""] = s.split(":").map((x) => x.trim());
      if (!entity || !label || !AGGS.includes(agg as Agg)) throw new Error(`Bad HA_ENTITIES entry "${s}". Use entity_id:Label:${AGGS.join("|")}[:unit]`);
      return { entity, label, agg: agg as Agg, unit };
    });
}

type Sample = { state: string; t: Date };

async function history(base: string, token: string, entity: string, from: Date, to: Date): Promise<Sample[]> {
  const url = `${base}/api/history/period/${from.toISOString()}?end_time=${encodeURIComponent(to.toISOString())}&filter_entity_id=${encodeURIComponent(entity)}&minimal_response&no_attributes`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new Error("Home Assistant rejected HA_TOKEN (401)");
  if (!res.ok) throw new Error(`Home Assistant ${res.status} for ${entity}`);
  const data = (await res.json()) as { state: string; last_changed?: string; last_updated?: string }[][];
  return (data[0] ?? []).map((x) => ({ state: x.state, t: new Date((x.last_changed ?? x.last_updated) as string) })).filter((x) => !Number.isNaN(x.t.getTime()));
}

// Spread an "on" interval over local days, hour by hour.
function addOn(map: Map<string, number>, start: number, end: number) {
  let cur = start;
  while (cur < end) {
    const next = Math.min(end, (Math.floor(cur / 3_600_000) + 1) * 3_600_000);
    const date = local(new Date(cur)).date;
    map.set(date, (map.get(date) ?? 0) + (next - cur) / 3_600_000);
    cur = next;
  }
}

function daily(spec: Spec, samples: Sample[], now: number): Map<string, number> {
  const out = new Map<string, number>();
  if (spec.agg === "hours_on") {
    for (let i = 0; i < samples.length; i++)
      if (samples[i].state === "on") addOn(out, samples[i].t.getTime(), Math.min(now, samples[i + 1]?.t.getTime() ?? now));
    return out;
  }
  if (spec.agg === "opens") {
    for (const s of samples) if (s.state === "on") out.set(local(s.t).date, (out.get(local(s.t).date) ?? 0) + 1);
    return out;
  }
  const byDay = new Map<string, number[]>();
  for (const s of samples) {
    const v = Number.parseFloat(s.state);
    if (!Number.isFinite(v)) continue;
    const d = local(s.t).date;
    byDay.set(d, [...(byDay.get(d) ?? []), v]);
  }
  const dates = [...byDay.keys()].sort();
  dates.forEach((d, i) => {
    const vs = byDay.get(d)!;
    if (spec.agg === "max") out.set(d, Math.max(...vs));
    else if (spec.agg === "mean") out.set(d, vs.reduce((a, b) => a + b, 0) / vs.length);
    else {
      const prev = dates[i - 1] && Date.parse(d) - Date.parse(dates[i - 1]) === 86_400_000 ? byDay.get(dates[i - 1])! : null;
      const base = prev ? prev[prev.length - 1] : vs[0];
      out.set(d, Math.max(0, vs[vs.length - 1] - base));
    }
  });
  return out;
}

export const homeassistant: Importer = {
  platform: "home",

  async run({ year }) {
    const base = process.env.HA_URL?.replace(/\/$/, "");
    const token = process.env.HA_TOKEN;
    const list = specs();
    if (!base && !list.length) return []; // not configured: skip silently
    if (!base || !token || !list.length) throw new Error("Set HA_URL, HA_TOKEN and HA_ENTITIES to enable Home Assistant");

    const now = Date.now();
    const events: NormalisedEvent[] = [];
    for (const spec of list) {
      const samples: Sample[] = [];
      for (let m = 0; m < 12; m++) {
        const from = new Date(Date.UTC(year, m, 1));
        if (from.getTime() > now) break;
        const to = new Date(Math.min(Date.UTC(year, m + 1, 1), now));
        samples.push(...(await history(base, token, spec.entity, from, to)));
      }
      // Drop repeated identical states (chunk boundaries re-emit the starting state)
      const clean = samples.filter((s, i) => i === 0 || s.state !== samples[i - 1].state || spec.agg === "max" || spec.agg === "mean" || spec.agg === "delta");
      for (const [date, v] of daily(spec, clean, now))
        events.push({
          type: "day",
          key: `${spec.entity}|${date}`,
          ts: dayTs(date),
          payload: { entity: spec.entity, label: spec.label, agg: spec.agg, unit: spec.unit, v: Math.round(v * 1000) / 1000 },
        });
    }
    return events;
  },

  aggregate(events: NormalisedEvent[], year): Section | null {
    const days = events.filter((e) => e.type === "day");
    if (!days.length) return null;

    const order = specs().map((s) => s.entity);
    const entities = [...new Set(days.map((e) => e.payload.entity as string))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    const v = (e: NormalisedEvent) => e.payload.v as number;

    // One yearly figure per entity.
    const rows = entities.map((entity) => {
      const evs = days.filter((e) => e.payload.entity === entity);
      const { label, agg, unit } = evs[0].payload as { label: string; agg: Agg; unit: string };
      const sum = evs.reduce((s, e) => s + v(e), 0);
      const u = unit ? ` ${unit}` : "";
      const value =
        agg === "mean" ? `${(sum / evs.length).toFixed(1)}${u} avg` : agg === "hours_on" ? `${nf.format(Math.round(sum))} hours` : `${nf.format(Math.round(sum))}${u}`;
      return { entity, label, agg, unit, evs, sum, value };
    });

    const slides: Slide[] = [];

    // Hero: the first entity gets the interactive treatment and a bit of daily detail.
    const hero = rows.find((r) => r.agg !== "mean") ?? rows[0];
    if (hero && hero.agg !== "mean") {
      slides.push({ kind: "stat", label: `${hero.label} in ${year}`, value: hero.value, sub: `about ${nf.format(Math.round(hero.sum / hero.evs.length))} on the days it counted` });
      slides.push(
        makeGuess({
          question: `How much do you think your ${hero.label.toLowerCase()} came to in ${year}?`,
          answer: Math.round(hero.sum),
          unit: hero.agg === "hours_on" ? "hours" : hero.unit || "times",
          reveal: `${hero.value} across ${nf.format(hero.evs.length)} days.`,
        }),
      );
      const months = new Array(12).fill(0) as number[];
      for (const e of hero.evs) months[e.ts.getUTCMonth()] += v(e);
      const best = months.indexOf(Math.max(...months));
      const q = makeQuiz({
        question: `Which month was your biggest for ${hero.label.toLowerCase()}?`,
        correct: { label: MONTHS_FULL[best] },
        others: MONTHS_FULL.filter((_, i) => i !== best).map((label) => ({ label })),
        reveal: `${MONTHS_FULL[best]}, with ${nf.format(Math.round(months[best]))}${hero.unit ? ` ${hero.unit}` : ""}.`,
        seed: `home-month-${hero.entity}-${year}`,
        label: "Quick quiz",
      });
      if (q) slides.push(q);
      const top1 = top(new Map(hero.evs.map((e) => [dateOf(e), v(e)])), 1)[0];
      if (top1) slides.push({ kind: "stat", label: `Your biggest ${hero.label.toLowerCase()} day`, value: prettyDate(top1[0]), sub: `${nf.format(Math.round(top1[1]))}${hero.unit ? ` ${hero.unit}` : ""}` });
      const bars = monthBars(hero.label, hero.evs, v);
      if (bars) slides.push(bars);
    }

    // Everything else as compact yearly lists, four per slide.
    const rest = rows.filter((r) => r !== hero || hero.agg === "mean");
    for (let i = 0; i < rest.length; i += 4)
      slides.push({
        kind: "list",
        label: i === 0 ? `Your ${year} at home` : "More from home",
        items: rest.slice(i, i + 4).map((r) => ({ name: r.label, value: r.value })),
      });

    return slides.length ? { platform: "home", title: "At home", accent: "from-teal-400 to-cyan-700", slides } : null;
  },
};
