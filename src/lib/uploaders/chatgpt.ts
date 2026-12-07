import { unzipSync } from "fflate";
import type { NormalisedEvent } from "@/lib/types";
import { ChatAcc, countWords } from "./ai-days";
import type { Uploader } from "./index";

type J = Record<string, unknown>;
const obj = (v: unknown): J => (v && typeof v === "object" ? (v as J) : {});

export function parseChatGPT(buf: Uint8Array): NormalisedEvent[] {
  const files = unzipSync(buf, { filter: (f) => /(^|\/)conversations(-\d+)?\.json$/i.test(f.name) });
  const keys = Object.keys(files);
  if (!keys.length) throw new Error("No conversations.json found in ZIP.");
  const dec = new TextDecoder();
  const acc = new ChatAcc();
  for (const k of keys) {
    const list = JSON.parse(dec.decode(files[k])) as J[];
    for (const c of list) {
      const id = String(c.conversation_id ?? c.id ?? c.title ?? Math.random());
      for (const node of Object.values(obj(c.mapping))) {
        const m = obj(obj(node).message);
        const role = obj(m.author).role;
        if (role !== "user" && role !== "assistant") continue;
        const meta = obj(m.metadata);
        const content = obj(m.content);
        if (meta.is_visually_hidden_from_conversation) continue;
        if (content.content_type !== "text" && content.content_type !== "multimodal_text") continue;
        const secs = Number(m.create_time);
        if (!secs) continue;
        const words =
          role === "user" && Array.isArray(content.parts) ? content.parts.reduce((s: number, p) => s + (typeof p === "string" ? countWords(p) : 0), 0) : 0;
        acc.add(id, new Date(secs * 1000), role, words, typeof meta.model_slug === "string" ? meta.model_slug : undefined);
      }
    }
  }
  return acc.events();
}

export const chatgptUploader: Uploader = {
  id: "chatgpt",
  label: "ChatGPT data export",
  hint: "ChatGPT → Settings → Data controls → Export data. Upload the ZIP. Only counts are kept, never your messages.",
  accept: ".zip",
  platform: "chatgpt",
  parse: parseChatGPT,
};
