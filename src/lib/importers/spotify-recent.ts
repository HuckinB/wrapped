import type { NormalisedEvent } from "@/lib/types";
import { getConnection } from "@/lib/oauth/connections";

type Recent = {
  items: {
    played_at: string;
    track: { uri: string; name: string; duration_ms: number; artists: { name: string }[]; album?: { name: string } } | null;
  }[];
};

// Spotify only exposes your last 50 plays, so run this often (every ~30 min). Returns [] if not connected.
export async function fetchRecentPlays(userId: string): Promise<NormalisedEvent[]> {
  const conn = await getConnection(userId, "spotify");
  if (!conn) return [];

  const res = await fetch("https://api.spotify.com/v1/me/player/recently-played?limit=50", {
    headers: { Authorization: `Bearer ${conn.token}` },
  });
  if (res.status === 401 || res.status === 403) throw new Error("Spotify rejected the token. Reconnect Spotify on /admin.");
  if (!res.ok) throw new Error(`Spotify ${res.status}`);

  const data = (await res.json()) as Recent;
  return data.items
    .filter((i) => i.track)
    .map((i) => ({
      type: "play",
      key: `${i.played_at}|${i.track!.uri}`,
      ts: new Date(i.played_at),
      payload: {
        artist: i.track!.artists[0]?.name ?? "",
        track: i.track!.name,
        album: i.track!.album?.name ?? "",
        ms: i.track!.duration_ms,
      },
    }));
}
