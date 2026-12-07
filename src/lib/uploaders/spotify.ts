import { unzipSync } from "fflate";
import type { NormalisedEvent } from "@/lib/types";
import type { Uploader } from "./index";

type Row = {
  ts?: string;
  ms_played?: number;
  master_metadata_track_name?: string | null;
  master_metadata_album_artist_name?: string | null;
  master_metadata_album_album_name?: string | null;
  spotify_track_uri?: string | null;
  episode_name?: string | null;
  episode_show_name?: string | null;
  spotify_episode_uri?: string | null;
  reason_end?: string | null;
};

// Only the audio history files are decompressed. Video history, search queries,
// library, payments etc. in the ZIP are never read. IPs/usernames are never stored.
const AUDIO_FILE = /(^|\/)(Streaming_History_Audio_[^/]*|endsong_\d+)\.json$/i;

export function parseSpotifyZip(buf: Uint8Array): NormalisedEvent[] {
  const files = unzipSync(buf, { filter: (f) => AUDIO_FILE.test(f.name) });
  const names = Object.keys(files);
  if (!names.length)
    throw new Error("No Streaming_History_Audio_*.json found in ZIP. Use the Extended streaming history export.");

  const dec = new TextDecoder();
  const events: NormalisedEvent[] = [];

  for (const name of names) {
    const rows = JSON.parse(dec.decode(files[name])) as Row[];
    for (const r of rows) {
      if (!r.ts) continue;
      const ts = new Date(r.ts);
      if (Number.isNaN(ts.getTime())) continue;
      const ms = r.ms_played ?? 0;

      if (r.master_metadata_track_name && r.master_metadata_album_artist_name) {
        if (ms < 5000) continue;
        events.push({
          type: "stream",
          key: `${r.ts}|${r.spotify_track_uri ?? r.master_metadata_track_name}`,
          ts,
          payload: {
            artist: r.master_metadata_album_artist_name,
            track: r.master_metadata_track_name,
            album: r.master_metadata_album_album_name ?? "",
            ms,
            skipped: r.reason_end === "fwdbtn",
          },
        });
      } else if (r.episode_show_name) {
        if (ms < 60_000) continue;
        events.push({
          type: "episode",
          key: `${r.ts}|${r.spotify_episode_uri ?? r.episode_name ?? r.episode_show_name}`,
          ts,
          payload: { show: r.episode_show_name, ms },
        });
      }
    }
  }
  return events;
}

export const spotifyUploader: Uploader = {
  id: "spotify",
  label: "Spotify extended streaming history",
  hint: "Spotify → Account → Privacy → Download your data → Extended streaming history (ZIP).",
  accept: ".zip",
  platform: "music",
  parse: parseSpotifyZip,
};
