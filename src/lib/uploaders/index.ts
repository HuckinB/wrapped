import type { NormalisedEvent } from "@/lib/types";
import { spotifyUploader } from "./spotify";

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

export const uploaders: Uploader[] = [spotifyUploader];

export const getUploader = (id: string) => uploaders.find((u) => u.id === id);
