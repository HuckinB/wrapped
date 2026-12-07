import { unzipSync } from "fflate";
import type { NormalisedEvent } from "@/lib/types";
import { dayTs, local, parseExportDate } from "@/lib/time";
import type { Uploader } from "./index";

type J = Record<string, unknown>;
const obj = (v: unknown): J => (v && typeof v === "object" ? (v as J) : {});

// Only message timestamps and word counts are read. Message text is never stored.
const FILES = /(^|\/)messages\/(index\.json|c?\d+\/(channel\.json|messages\.(csv|json)))$/i;

// Minimal CSV reader: yields [id, timestamp, contents] per record (handles quoted multi-line fields).
function* csvRecords(text: string): Generator<[string, string, string]> {
  let i = 0;
  const n = text.length;
  while (i < n) {
    const f: string[] = [];
    for (let c = 0; c < 3; c++) {
      let v = "";
      if (text[i] === '"') {
        i++;
        while (i < n) {
          if (text[i] === '"') {
            if (text[i + 1] === '"') {
              v += '"';
              i += 2;
            } else {
              i++;
              break;
            }
          } else v += text[i++];
        }
      } else while (i < n && text[i] !== "," && text[i] !== "\n" && text[i] !== "\r") v += text[i++];
      f.push(v);
      if (text[i] === ",") i++;
      else break;
    }
    while (i < n && text[i] !== "\n") i++;
    i++;
    yield [f[0] ?? "", f[1] ?? "", f[2] ?? ""];
  }
}

const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export function parseDiscord(buf: Uint8Array): NormalisedEvent[] {
  const files = unzipSync(buf, { filter: (f) => FILES.test(f.name) });
  const names = Object.keys(files);
  if (!names.length) throw new Error("No messages folder found in ZIP. Upload the Discord data package.");
  const dec = new TextDecoder();
  const lower = new Map(names.map((k) => [k.toLowerCase(), k]));
  const readJson = (k?: string): J => (k ? (JSON.parse(dec.decode(files[k])) as J) : {});

  const index = readJson(names.find((k) => /messages\/index\.json$/i.test(k)));
  const acc = new Map<string, { date: string; ch: string; kind: string; server: string; name: string; n: number; words: number; hours: number[] }>();

  for (const k of names.filter((x) => /messages\.(csv|json)$/i.test(x))) {
    const dir = k.slice(0, k.lastIndexOf("/") + 1);
    const ch = dir.replace(/\/$/, "").split("/").pop()!.replace(/^c/i, "");
    const meta = readJson(lower.get(`${dir}channel.json`.toLowerCase()));
    const type = meta.type;
    const kind = type === 1 || type === "DM" ? "dm" : type === 3 || type === "GROUP_DM" ? "group" : "guild";
    const idxName = String(index[ch] ?? "");
    const server = String(obj(meta.guild).name ?? (/ in (.+)$/.exec(idxName)?.[1] ?? "Unknown server"));
    const name = kind === "dm" ? idxName.replace(/^Direct Message with /i, "") : String(meta.name ?? idxName.replace(/ in .+$/, "") ?? ch);

    const add = (ts: unknown, content: string) => {
      const t = parseExportDate(ts);
      if (!t) return;
      const l = local(t);
      const key = `${l.date}|${ch}`;
      const e = acc.get(key) ?? { date: l.date, ch, kind, server, name, n: 0, words: 0, hours: new Array(24).fill(0) };
      e.n++;
      e.words += words(content);
      e.hours[l.hour]++;
      acc.set(key, e);
    };

    const text = dec.decode(files[k]);
    if (/\.csv$/i.test(k)) {
      for (const [id, ts, content] of csvRecords(text)) if (id !== "ID" && ts) add(ts, content);
    } else for (const m of JSON.parse(text) as J[]) add(m.Timestamp, String(m.Contents ?? ""));
  }

  return [...acc].map(([key, p]) => ({ type: "msg_day", key, ts: dayTs(p.date), payload: p }));
}

export const discordUploader: Uploader = {
  id: "discord",
  label: "Discord data package",
  hint: "Discord → Settings → Privacy & Safety → Request all my data. Upload the ZIP. Only counts are kept, never message text.",
  accept: ".zip",
  platform: "discord",
  parse: parseDiscord,
};
