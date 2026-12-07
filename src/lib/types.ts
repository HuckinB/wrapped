export type Slide =
  | { kind: "stat"; label: string; value: string; sub?: string }
  | { kind: "list"; label: string; items: { name: string; value: string }[] }
  | { kind: "bars"; label: string; items: { name: string; value: number }[] }
  // Interactive slides (wait for the viewer, then reveal)
  | { kind: "quiz"; label: string; question: string; options: { label: string; sub?: string }[]; answer: number; reveal: string }
  | { kind: "guess"; label: string; question: string; min: number; max: number; answer: number; unit: string; reveal: string }
  | { kind: "reveal"; label: string; prompt: string; emoji: string; title: string; text: string };

export type Section = {
  platform: string;
  title: string;
  accent: string;
  slides: Slide[];
};

export type NormalisedEvent = {
  type: string;
  key: string;
  ts: Date;
  payload: Record<string, unknown>;
};

export type StoredEvent = NormalisedEvent;

export type ImportContext = { userId: string; year: number };

export interface Importer {
  platform: string;
  // Also hand aggregate() events from this many days before Jan 1 (e.g. a year-end baseline snapshot).
  lookbackDays?: number;
  // Omit for upload-only platforms (data arrives via /admin).
  run?(ctx: ImportContext): Promise<NormalisedEvent[]>;
  aggregate(events: StoredEvent[], year: number): Section | null;
}
