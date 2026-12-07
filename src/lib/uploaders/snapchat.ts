import { unzipSync } from "fflate";
import type { NormalisedEvent } from "@/lib/types";
import { countByDay, dayTs, local, parseExportDate } from "@/lib/time";
import type { Uploader } from "./index";

type J = Record<string, unknown>;
const arr = (v: unknown): J[] => (Array.isArray(v) ? (v as J[]) : []);

// Only these JSON files are decompressed. location_history, HTML and media are never read.
const FILES = /(^|\/)json\/(chat_history|snap_history|story_history|talk_history|ranking)\.json$/i;

export function parseSnapchat(buf: Uint8Array): NormalisedEvent[] {
  const files = unzipSync(buf, { filter: (f) => FILES.test(f.name) });
  const dec = new TextDecoder();
  const read = (name: string): J => {
    const k = Object.keys(files).find((f) => f.toLowerCase().endsWith(`json/${name}.json`));
    return k ? (JSON.parse(dec.decode(files[k])) as J) : {};
  };
  if (!Object.keys(files).length) throw new Error("No json/*.json found in ZIP. Request your Snapchat data as JSON.");

  const events: NormalisedEvent[] = [];

  // Chats + snaps: per day per friend counts. Message content is never read.
  const perFriend = (type: string, data: J, skip: (m: J) => boolean, extra: (m: J, e: Record<string, number>) => void) => {
    const acc = new Map<string, Record<string, number | string>>();
    for (const [contact, msgs] of Object.entries(data))
      for (const m of arr(msgs)) {
        const t = parseExportDate(m.Created);
        if (!t || skip(m)) continue;
        const date = local(t).date;
        const k = `${date}|${contact}`;
        const e = acc.get(k) ?? { contact, date, sent: 0, received: 0, sentVideo: 0, sentImage: 0 };
        e[m.IsSender ? "sent" : "received"] = (e[m.IsSender ? "sent" : "received"] as number) + 1;
        extra(m, e as Record<string, number>);
        acc.set(k, e);
      }
    for (const [k, p] of acc) events.push({ type, key: k, ts: dayTs(p.date as string), payload: p });
  };
  perFriend("chat_day", read("chat_history"), (m) => String(m["Media Type"]).startsWith("STATUS"), () => {});
  perFriend("snap_day", read("snap_history"), () => false, (m, e) => {
    if (!m.IsSender) return;
    if (m["Media Type"] === "VIDEO") e.sentVideo++;
    else if (m["Media Type"] === "IMAGE") e.sentImage++;
  });

  // Stories
  const story = read("story_history");
  for (const x of arr(story["Your Story Views"])) {
    const t = parseExportDate(x["Story Date"]);
    if (t) events.push({ type: "story_post", key: String(x["Story Date"]), ts: t, payload: { views: Number(x["Story Views"]) || 0, replies: Number(x["Story Replies"]) || 0 } });
  }
  events.push(...countByDay("storyview_day", arr(story["Friend and Public Story Views"]).map((x) => parseExportDate(x["View Date"]))));

  // Calls (completed only)
  for (const x of arr(read("talk_history")["Completed Calls"])) {
    const t = parseExportDate(x["Date & Time"]);
    if (t) events.push({ type: "call", key: String(x["Date & Time"]), ts: t, payload: { sec: Number(x["Length (sec)"]) || 0 } });
  }

  // Snapscore / friend count (current state, filed under the upload year)
  const stats = (read("ranking").Statistics ?? {}) as J;
  const year = new Date().getUTCFullYear();
  const score = Number(String(stats.Snapscore ?? "").replace(/\D/g, ""));
  if (score)
    events.push({
      type: "profile",
      key: `ranking:${year}`,
      ts: new Date(`${year}-12-31T12:00:00Z`),
      payload: { snapscore: score, friends: Number(String(stats["Your Total Friends"] ?? "").replace(/\D/g, "")) || 0 },
    });

  return events;
}

export const snapchatUploader: Uploader = {
  id: "snapchat",
  label: "Snapchat my data (JSON)",
  hint: "Snapchat → Settings → My Data → export as JSON. Upload the ZIP.",
  accept: ".zip",
  platform: "snapchat",
  parse: parseSnapchat,
};
