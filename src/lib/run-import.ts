import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "./db";
import { getImporter, importers } from "./importers";
import { getUploader } from "./uploaders";
import type { NormalisedEvent, Section } from "./types";

const json = <T>(v: unknown): T => (typeof v === "string" ? (JSON.parse(v) as T) : (v as T));

export async function aggregatePlatform(platform: string, userId: string, year: number) {
  const importer = getImporter(platform);
  if (!importer) throw new Error(`Unknown platform: ${platform}`);

  const [rows] = await db().query<(RowDataPacket & NormalisedEvent)[]>(
    "select type, `key`, ts, payload from events where user_id = ? and platform = ? and ts >= ? and ts < ?",
    [userId, platform, new Date(Date.UTC(year, 0, 1) - (importer.lookbackDays ?? 0) * 86_400_000), new Date(Date.UTC(year + 1, 0, 1))],
  );

  const events: NormalisedEvent[] = rows.map((r) => ({
    type: r.type,
    key: r.key,
    ts: new Date(r.ts),
    payload: json<Record<string, unknown>>(r.payload),
  }));

  const section = importer.aggregate(events, year);
  if (!section) {
    await db().query("delete from wrapped where user_id = ? and `year` = ? and platform = ?", [userId, year, platform]);
    return null;
  }

  await db().query(
    "insert into wrapped (user_id, `year`, platform, data) values (?, ?, ?, ?) on duplicate key update data = values(data)",
    [userId, year, platform, JSON.stringify(section)],
  );
  return section;
}

export async function storeEvents(platform: string, userId: string, events: NormalisedEvent[]) {
  for (let i = 0; i < events.length; i += 1000) {
    const batch = events
      .slice(i, i + 1000)
      .map((e) => [userId, platform, e.type, e.key, e.ts, JSON.stringify(e.payload)]);
    await db().query<ResultSetHeader>(
      "insert into events (user_id, platform, type, `key`, ts, payload) values ? on duplicate key update ts = values(ts), payload = values(payload)",
      [batch],
    );
  }
}

export async function runImport(platform: string, userId: string, year: number) {
  const importer = getImporter(platform);
  if (!importer) throw new Error(`Unknown platform: ${platform}`);

  // Upload-only platforms just re-aggregate what is already stored.
  const events = importer.run ? await importer.run({ userId, year }) : [];
  await storeEvents(platform, userId, events);

  const section = await aggregatePlatform(platform, userId, year);
  return { events: events.length, section: Boolean(section) };
}

// Export-file uploads (Spotify ZIP etc.): parse in memory, store events, re-aggregate every year touched.
export async function runUpload(uploaderId: string, userId: string, file: Uint8Array) {
  const uploader = getUploader(uploaderId);
  if (!uploader) throw new Error(`Unknown uploader: ${uploaderId}`);

  const events = uploader.parse(file);
  await storeEvents(uploader.platform, userId, events);

  const years = [...new Set(events.map((e) => e.ts.getUTCFullYear()))].sort();
  for (const y of years) await aggregatePlatform(uploader.platform, userId, y);
  return { events: events.length, years };
}

export async function loadSections(userId: string, year: number): Promise<Section[]> {
  const [rows] = await db().query<(RowDataPacket & { platform: string; data: unknown })[]>(
    "select platform, data from wrapped where user_id = ? and `year` = ?",
    [userId, year],
  );
  const order = importers.map((i) => i.platform);
  return rows
    .sort((a, b) => order.indexOf(a.platform) - order.indexOf(b.platform))
    .map((r) => json<Section>(r.data));
}
