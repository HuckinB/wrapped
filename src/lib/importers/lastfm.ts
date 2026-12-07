import type { Importer, NormalisedEvent, Section } from "@/lib/types";
import { MONTHS, count, nf, top } from "@/lib/stats";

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

export const lastfm: Importer = {
  platform: "music",

  async run({ year }) {
    const user = process.env.LASTFM_USER;
    const apiKey = process.env.LASTFM_API_KEY;
    if (!user || !apiKey) throw new Error("LASTFM_USER / LASTFM_API_KEY not set");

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
  },

  aggregate(events): Section | null {
    const plays = events.filter((e) => e.type === "scrobble");
    if (!plays.length) return null;

    const artists = count(plays, (e) => e.payload.artist as string);
    const tracks = count(plays, (e) => `${e.payload.track} — ${e.payload.artist}`);
    const albums = count(plays, (e) => (e.payload.album ? `${e.payload.album} — ${e.payload.artist}` : null));
    const months = new Array(12).fill(0) as number[];
    for (const p of plays) months[p.ts.getUTCMonth()]++;
    const bestMonth = months.indexOf(Math.max(...months));

    const [topArtist] = top(artists, 1);

    return {
      platform: "music",
      title: "Music",
      accent: "from-fuchsia-500 to-purple-800",
      slides: [
        { kind: "stat", label: "Tracks played", value: nf.format(plays.length), sub: `from ${nf.format(artists.size)} different artists` },
        { kind: "stat", label: "Your top artist", value: topArtist[0], sub: `${nf.format(topArtist[1])} plays` },
        { kind: "list", label: "Top artists", items: top(artists, 5).map(([name, n]) => ({ name, value: `${nf.format(n)} plays` })) },
        { kind: "list", label: "Top tracks", items: top(tracks, 5).map(([name, n]) => ({ name, value: `${nf.format(n)} plays` })) },
        { kind: "list", label: "Top albums", items: top(albums, 5).map(([name, n]) => ({ name, value: `${nf.format(n)} plays` })) },
        {
          kind: "bars",
          label: `Listening by month · busiest was ${MONTHS[bestMonth]}`,
          items: months.map((value, i) => ({ name: MONTHS[i], value })),
        },
      ],
    };
  },
};
