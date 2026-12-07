import type { NormalisedEvent } from "@/lib/types";
import { chatgptUploader } from "./chatgpt";
import { claudeUploader } from "./claude";
import { discordUploader } from "./discord";
import { googleUploader } from "./google";
import { snapchatUploader } from "./snapchat";
import { spotifyUploader } from "./spotify";
import { tiktokUploader } from "./tiktok";

// Export-file importers. Register new ones here (one file each).
// parse() gets the raw upload in memory; it must return aggregates-safe events only
// (no message contents, no IPs). The raw file is never written to disk.
export type Uploader = {
  id: string;
  label: string;
  hint: string;
  accept: string;
  platform: string;
  parse(file: Uint8Array): NormalisedEvent[];
};

export const uploaders: Uploader[] = [spotifyUploader, tiktokUploader, snapchatUploader, discordUploader, googleUploader, claudeUploader, chatgptUploader];

export const getUploader = (id: string) => uploaders.find((u) => u.id === id);
