export type Slide =
  | { kind: "stat"; label: string; value: string; sub?: string }
  | { kind: "list"; label: string; items: { name: string; value: string }[] }
  | { kind: "bars"; label: string; items: { name: string; value: number }[] };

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
  // Omit for upload-only platforms (data arrives via /admin).
  run?(ctx: ImportContext): Promise<NormalisedEvent[]>;
  aggregate(events: StoredEvent[], year: number): Section | null;
}
