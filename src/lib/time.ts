import type { NormalisedEvent } from "./types";

export const TZ = "Europe/London";

const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

export function local(ts: Date) {
  const p: Record<string, string> = {};
  for (const x of fmt.formatToParts(ts)) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, month: Number(p.month) - 1, hour: Number(p.hour) };
}

// "2026-03-04 12:34:56", "2026-03-04 12:34:56 UTC", "... +0000 UTC" (all UTC) -> Date
export function parseExportDate(s: unknown): Date | null {
  if (typeof s !== "string") return null;
  const m = s.match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)/);
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}Z`);
  return Number.isNaN(d.getTime()) || d.getUTCFullYear() < 2000 ? null : d;
}

export const dayTs = (date: string) => new Date(`${date}T12:00:00Z`);

// Dates -> one { n } event per local day (no content is ever kept).
export function countByDay(type: string, dates: (Date | null)[]): NormalisedEvent[] {
  const m = new Map<string, number>();
  for (const d of dates) {
    if (!d) continue;
    const k = local(d).date;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m].map(([date, n]) => ({ type, key: date, ts: dayTs(date), payload: { n } }));
}
