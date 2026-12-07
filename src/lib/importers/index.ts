import type { Importer } from "@/lib/types";
import { github } from "./github";
import { lastfm } from "./lastfm";

// Register new platforms here. Display order = array order.
export const importers: Importer[] = [lastfm, github];

export function getImporter(platform: string) {
  return importers.find((i) => i.platform === platform);
}
