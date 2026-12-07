import type { Importer } from "@/lib/types";
import { chatgpt } from "./chatgpt";
import { claude } from "./claude";
import { discord } from "./discord";
import { github } from "./github";
import { google } from "./google";
import { homeassistant } from "./homeassistant";
import { music } from "./music";
import { snapchat } from "./snapchat";
import { steam } from "./steam";
import { tiktok } from "./tiktok";

// Register new platforms here. Display order = array order.
export const importers: Importer[] = [music, steam, tiktok, snapchat, discord, google, claude, chatgpt, homeassistant, github];

export function getImporter(platform: string) {
  return importers.find((i) => i.platform === platform);
}
