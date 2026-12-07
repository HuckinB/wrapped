import type { NormalisedEvent } from "@/lib/types";

type Track = {
  name: string;
  artist: { "#text": string };
  album: { "#text": string };
  date?: { uts: string };
  "@attr"?: { nowplaying?: string };
};

type Page = {
  recenttracks: { track: Track | Track[]; "@attr": { totalPages: string } };
};

async function fetchPage(user: string, apiKey: string, from: number, to: number, page: number): Promise<Page> {
  const url = new URL("https://ws.audioscrobbler.com/2.0/");
  url.search = new URLSearchParams({
    method: "user.getrecenttracks",
    user,
    api_key: apiKey,
    format: "json",
    limit: "200",
    from: String(from),
    to: String(to),
    page: String(page),
  }).toString();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Last.fm ${res.status}`);
  return (await res.json()) as Page;
}

// Optional source: returns [] when LASTFM_USER / LASTFM_API_KEY are not set.
export async function fetchScrobbles(year: number): Promise<NormalisedEvent[]> {
  const user = process.env.LASTFM_USER;
  const apiKey = process.env.LASTFM_API_KEY;
  if (!user || !apiKey) return [];

  const from = Math.floor(Date.UTC(year, 0, 1) / 1000);
  const to = Math.floor(Date.UTC(year + 1, 0, 1) / 1000) - 1;

  const events: NormalisedEvent[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const data = await fetchPage(user, apiKey, from, to, page);
    totalPages = Number(data.recenttracks["@attr"].totalPages);
    const tracks = Array.isArray(data.recenttracks.track) ? data.recenttracks.track : [data.recenttracks.track];
    for (const t of tracks) {
      if (!t || t["@attr"]?.nowplaying || !t.date) continue;
      const uts = Number(t.date.uts);
      events.push({
        type: "scrobble",
        key: `${uts}:${t.artist["#text"]}:${t.name}`,
        ts: new Date(uts * 1000),
        payload: { artist: t.artist["#text"], track: t.name, album: t.album["#text"] },
      });
    }
    page++;
  } while (page <= totalPages);

  return events;
}
