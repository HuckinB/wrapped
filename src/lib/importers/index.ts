import type { Importer } from "@/lib/types";
import { github } from "./github";
import { music } from "./music";
import { snapchat } from "./snapchat";
import { tiktok } from "./tiktok";

// Register new platforms here. Display order = array order.
export const importers: Importer[] = [music, tiktok, snapchat, github];

export function getImporter(platform: string) {
  return importers.find((i) => i.platform === platform);
}
