import { unzipSync } from "fflate";
import type { NormalisedEvent } from "@/lib/types";
import { countByDay, dayTs, local, parseExportDate } from "@/lib/time";
import type { Uploader } from "./index";

type J = Record<string, unknown>;
const at = (o: unknown, ...path: string[]): unknown => path.reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as J)[k] : undefined), o);
const arr = (v: unknown): J[] => (Array.isArray(v) ? (v as J[]) : []);

const FILE = /(^|\/)user_data[^/]*\.json$/i;
const SESSION_GAP = 5 * 60_000;
const LAST_VIDEO_MS = 12_000;

// Only dates/counts are kept. IPs, device IDs, payment, address, profile details,
// comment/DM/search text are never read into events.
export function parseTikTok(buf: Uint8Array): NormalisedEvent[] {
  let raw = buf;
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    const files = unzipSync(buf, { filter: (f) => FILE.test(f.name) });
    const names = Object.keys(files);
    if (!names.length) throw new Error("No user_data_tiktok.json in ZIP. Request your TikTok data as JSON.");
    raw = files[names[0]];
  }
  const d = JSON.parse(new TextDecoder().decode(raw)) as J;
  const events: NormalisedEvent[] = [];

  // Watch history -> per-day aggregates with estimated time (the export has no durations).
  const times = arr(at(d, "Your Activity", "Watch History", "VideoList"))
    .map((x) => parseExportDate(x.Date)?.getTime())
    .filter((t): t is number => t !== undefined)
    .sort((a, b) => a - b);

  type Day = { videos: number; ms: number; sessions: number; longestMs: number; hours: number[] };
  const days = new Map<string, Day>();
  let sessMs = 0;
  let sessDay: Day | null = null;
  const flush = () => {
    if (sessDay) {
      sessDay.sessions++;
      sessDay.longestMs = Math.max(sessDay.longestMs, sessMs);
    }
    sessMs = 0;
    sessDay = null;
  };
  for (let i = 0; i < times.length; i++) {
    const l = local(new Date(times[i]));
    let day = days.get(l.date);
    if (!day) days.set(l.date, (day = { videos: 0, ms: 0, sessions: 0, longestMs: 0, hours: new Array(24).fill(0) }));
    sessDay ??= day;
    day.videos++;
    day.hours[l.hour]++;
    const gap = i + 1 < times.length ? times[i + 1] - times[i] : Infinity;
    const ms = gap <= SESSION_GAP ? gap : LAST_VIDEO_MS;
    day.ms += ms;
    sessMs += ms;
    if (gap > SESSION_GAP) flush();
  }
  flush();
  for (const [date, p] of days) events.push({ type: "watch_day", key: date, ts: dayTs(date), payload: p });

  const dates = (list: unknown, field: string) => arr(list).map((x) => parseExportDate(x[field]));
  events.push(
    ...countByDay("like_day", dates(at(d, "Likes and Favorites", "Like List", "ItemFavoriteList"), "date")),
    ...countByDay("search_day", dates(at(d, "Your Activity", "Searches", "SearchList"), "Date")),
    ...countByDay("share_day", dates(at(d, "Your Activity", "Share History", "ShareHistoryList"), "Date")),
    ...countByDay("comment_day", dates(at(d, "Comment", "Comments", "CommentsList"), "date")),
    ...countByDay("login_day", dates(at(d, "Your Activity", "Login History", "LoginHistoryList"), "Date")),
    ...countByDay("follower_day", dates(at(d, "Profile And Settings", "Follower", "FansList"), "Date")),
    ...countByDay("following_day", dates(at(d, "Profile And Settings", "Following", "Following"), "Date")),
    ...countByDay(
      "live_day",
      Object.values((at(d, "TikTok Live", "Watch Live History", "WatchLiveMap") as J) ?? {}).map((x) => parseExportDate((x as J).WatchTime)),
    ),
  );

  // DMs: per day + chat counts only (sent/received). Message text is never read.
  const me = at(d, "Profile And Settings", "Profile Info", "ProfileMap", "userName");
  const chats = (at(d, "Direct Message", "Direct Messages", "ChatHistory") as Record<string, J[]>) ?? {};
  const dm = new Map<string, { contact: string; sent: number; received: number; date: string }>();
  for (const [title, msgs] of Object.entries(chats)) {
    const partner = title.replace(/^Chat History with /, "").replace(/:$/, "") || "deleted account";
    for (const m of msgs) {
      const t = parseExportDate(m.Date);
      if (!t) continue;
      const date = local(t).date;
      const k = `${date}|${partner}`;
      const e = dm.get(k) ?? { contact: partner, sent: 0, received: 0, date };
      const sent = typeof me === "string" && me ? m.From === me : m.From !== partner;
      if (sent) e.sent++;
      else e.received++;
      dm.set(k, e);
    }
  }
  for (const [k, p] of dm) events.push({ type: "chat_day", key: k, ts: dayTs(p.date), payload: p });

  return events;
}

export const tiktokUploader: Uploader = {
  id: "tiktok",
  label: "TikTok data (JSON)",
  hint: "TikTok → Settings → Account → Download your data → JSON. Upload the ZIP (or the .json).",
  accept: ".zip,.json",
  platform: "tiktok",
  parse: parseTikTok,
};
