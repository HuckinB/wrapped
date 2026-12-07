import { unzipSync } from "fflate";
import type { NormalisedEvent } from "@/lib/types";
import { dayTs, local } from "@/lib/time";
import type { Uploader } from "./index";

type J = Record<string, unknown>;
const arr = (v: unknown): J[] => (Array.isArray(v) ? (v as J[]) : []);

// Only these two files are decompressed. Search text, Maps and location data are never read.
const FILES = /(^|\/)(YouTube[^/]*\/history\/watch-history\.json|Chrome\/(History|BrowserHistory)\.json)$/i;

const hide = new Set((process.env.WRAPPED_HIDE_DOMAINS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));

function domain(url: unknown) {
  try {
    const u = new URL(String(url));
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.replace(/^www\./, "").toLowerCase();
    if (h === "localhost" || /^[\d.]+$/.test(h) || /\.(local|internal|lan)$/.test(h) || h.includes(":")) return null;
    if ([...hide].some((x) => h === x || h.endsWith(`.${x}`))) return null;
    // Group subdomains under the main site (map.example.com -> example.com, a.b.co.uk -> b.co.uk)
    const p = h.split(".");
    const twoPart = p.length >= 3 && p[p.length - 1].length === 2 && ["co", "com", "org", "net", "ac", "gov", "ltd", "plc", "me"].includes(p[p.length - 2]);
    return p.slice(twoPart ? -3 : -2).join(".");
  } catch {
    return null;
  }
}

export function parseGoogle(buf: Uint8Array): NormalisedEvent[] {
  const files = unzipSync(buf, { filter: (f) => FILES.test(f.name) });
  const names = Object.keys(files);
  if (!names.length)
    throw new Error("No YouTube watch-history.json or Chrome History.json in ZIP. In Takeout choose JSON format for YouTube history.");
  const dec = new TextDecoder();
  const events: NormalisedEvent[] = [];

  const yt = new Map<string, { date: string; channel: string; kind: string; n: number; hours: number[] }>();
  const web = new Map<string, { date: string; domain: string; n: number }>();

  for (const k of names) {
    const data = JSON.parse(dec.decode(files[k])) as unknown;
    if (/watch-history\.json$/i.test(k)) {
      for (const x of arr(data)) {
        const title = String(x.title ?? "");
        if (!/^(Watched|Listened to) /.test(title) || x.details) continue; // skip posts and ads
        const t = new Date(String(x.time));
        if (Number.isNaN(t.getTime())) continue;
        const music = x.header === "YouTube Music";
        const channel = String(arr(x.subtitles)[0]?.name ?? "Unknown").replace(/ - Topic$/, "");
        const l = local(t);
        const key = `${l.date}|${music ? "music" : "video"}|${channel}`;
        const e = yt.get(key) ?? { date: l.date, channel, kind: music ? "music" : "video", n: 0, hours: new Array(24).fill(0) };
        e.n++;
        e.hours[l.hour]++;
        yt.set(key, e);
      }
    } else {
      for (const x of arr(obj(data)["Browser History"])) {
        const d = domain(x.url);
        const us = Number(x.time_usec);
        if (!d || !us) continue;
        const date = local(new Date(us / 1000)).date;
        const key = `${date}|${d}`;
        const e = web.get(key) ?? { date, domain: d, n: 0 };
        e.n++;
        web.set(key, e);
      }
    }
  }
  for (const [key, p] of yt) events.push({ type: "yt_day", key, ts: dayTs(p.date), payload: p });
  for (const [key, p] of web) events.push({ type: "web_day", key, ts: dayTs(p.date), payload: p });
  return events;
}

const obj = (v: unknown): J => (v && typeof v === "object" ? (v as J) : {});

export const googleUploader: Uploader = {
  id: "google",
  label: "Google Takeout (YouTube + Chrome)",
  hint: "takeout.google.com → pick YouTube (history, JSON format) and Chrome. Upload the ZIP. Only channel and site counts are kept.",
  accept: ".zip",
  platform: "google",
  parse: parseGoogle,
};
