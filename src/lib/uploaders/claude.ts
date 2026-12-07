import { unzipSync } from "fflate";
import type { NormalisedEvent } from "@/lib/types";
import { ChatAcc, countWords } from "./ai-days";
import type { Uploader } from "./index";

type J = Record<string, unknown>;
const arr = (v: unknown): J[] => (Array.isArray(v) ? (v as J[]) : []);

export function parseClaude(buf: Uint8Array): NormalisedEvent[] {
  const files = unzipSync(buf, { filter: (f) => /(^|\/)conversations\.json$/i.test(f.name) });
  const k = Object.keys(files)[0];
  if (!k) throw new Error("No conversations.json found in ZIP.");
  const acc = new ChatAcc();
  for (const c of arr(JSON.parse(new TextDecoder().decode(files[k])))) {
    const id = String(c.uuid ?? c.name ?? Math.random());
    for (const m of arr(c.chat_messages)) {
      const t = new Date(String(m.created_at));
      if (Number.isNaN(t.getTime())) continue;
      const role = m.sender === "human" ? "user" : "assistant";
      let words = 0;
      if (role === "user") {
        const text = typeof m.text === "string" && m.text ? m.text : arr(m.content).map((x) => (typeof x.text === "string" ? x.text : "")).join(" ");
        words = countWords(text);
      }
      acc.add(id, t, role, words);
    }
  }
  return acc.events();
}

export const claudeUploader: Uploader = {
  id: "claude",
  label: "Claude data export",
  hint: "Claude → Settings → Privacy → Export data. Upload the ZIP. Only counts are kept, never your messages.",
  accept: ".zip",
  platform: "claude",
  parse: parseClaude,
};
