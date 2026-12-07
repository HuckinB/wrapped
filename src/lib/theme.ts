import type { Section } from "./types";

export type Palette = [string, string, string];

export const PALETTES: Record<string, Palette> = {
  intro: ["#6366f1", "#a855f7", "#ec4899"],
  music: ["#d946ef", "#7c3aed", "#1db954"],
  github: ["#10b981", "#0891b2", "#84cc16"],
  steam: ["#0ea5e9", "#4f46e5", "#22d3ee"],
  tiktok: ["#ff0050", "#00f2ea", "#8b5cf6"],
  snapchat: ["#eab308", "#f97316", "#a855f7"],
  discord: ["#5865f2", "#7c3aed", "#ec4899"],
  google: ["#ef4444", "#f59e0b", "#3b82f6"],
  claude: ["#d97757", "#c2410c", "#f59e0b"],
  chatgpt: ["#10a37f", "#0d9488", "#6366f1"],
};

export const FALLBACK: Palette[] = [
  ["#f97316", "#ef4444", "#eab308"],
  ["#3b82f6", "#06b6d4", "#8b5cf6"],
  ["#ec4899", "#f43f5e", "#f59e0b"],
];

export const EMOJI: Record<string, string> = {
  music: "🎧",
  github: "💻",
  steam: "🎮",
  tiktok: "📱",
  snapchat: "👻",
  discord: "🎙️",
  google: "🔎",
  claude: "🧠",
  chatgpt: "💬",
};

export const paletteFor = (s: Section, idx: number): Palette => PALETTES[s.platform] ?? FALLBACK[idx % FALLBACK.length];
export const emojiFor = (s: Section) => EMOJI[s.platform] ?? "✨";
