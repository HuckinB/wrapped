import { OWNER } from "@/lib/users";
import type { Importer, NormalisedEvent, Section, Slide } from "@/lib/types";
import { MONTHS, count, nf, prettyDate, sumBy, top } from "@/lib/stats";
import { local } from "@/lib/time";
import { makeGuess, makeQuiz, makeReveal, partPersona } from "@/lib/quiz";
import { fetchScrobbles } from "./lastfm";
import { fetchRecentPlays } from "./spotify-recent";

type Play = { ts: Date; artist: string; track: string; album: string; ms: number | null; skipped: boolean };

const norm = (artist: string, track: string) => `${artist}|${track}`.toLowerCase();
const hours = (ms: number) => (ms / 3_600_000 >= 10 ? nf.format(Math.round(ms / 3_600_000)) : (ms / 3_600_000).toFixed(1));

export const music: Importer = {
  platform: "music",

  // Pull source (optional). Spotify history arrives via the upload page.
  run: async ({ year, userId }) => [...(userId === OWNER ? await fetchScrobbles(year) : []), ...(await fetchRecentPlays(userId))],

  aggregate(events: NormalisedEvent[], year: number): Section | null {
    const streams = events.filter((e) => e.type === "stream");
    const episodes = events.filter((e) => e.type === "episode");
    const scrobbles = events.filter((e) => e.type === "scrobble");

    // Spotify wins; Last.fm scrobbles only fill gaps (drop ones overlapping a stream of the same track).
    const spans = new Map<string, [number, number][]>();
    for (const s of streams) {
      const k = norm(s.payload.artist as string, s.payload.track as string);
      const end = s.ts.getTime();
      const arr = spans.get(k) ?? [];
      arr.push([end - (s.payload.ms as number) - 90_000, end + 90_000]);
      spans.set(k, arr);
    }

    // Spotify API plays (OAuth) fill the gap after the last export; drop any the export already has.
    let apiMs = 0;
    const apiPlays: Play[] = [];
    for (const s of events.filter((e) => e.type === "play")) {
      const k = norm(s.payload.artist as string, s.payload.track as string);
      const end = s.ts.getTime();
      const dur = s.payload.ms as number;
      if (spans.get(k)?.some(([a, b]) => end >= a && end <= b)) continue;
      const arr = spans.get(k) ?? [];
      arr.push([end - dur - 90_000, end + 90_000]);
      spans.set(k, arr);
      apiMs += dur;
      apiPlays.push({ ts: s.ts, artist: s.payload.artist as string, track: s.payload.track as string, album: s.payload.album as string, ms: dur, skipped: false });
    }

    const plays: Play[] = [...apiPlays];
    for (const s of streams) {
      const ms = s.payload.ms as number;
      if (ms < 30_000) continue; // Spotify's own "stream" threshold
      plays.push({
        ts: s.ts,
        artist: s.payload.artist as string,
        track: s.payload.track as string,
        album: s.payload.album as string,
        ms,
        skipped: Boolean(s.payload.skipped),
      });
    }
    for (const s of scrobbles) {
      const t = s.ts.getTime();
      const k = norm(s.payload.artist as string, s.payload.track as string);
      if (spans.get(k)?.some(([a, b]) => t >= a && t <= b)) continue;
      plays.push({
        ts: s.ts,
        artist: s.payload.artist as string,
        track: s.payload.track as string,
        album: s.payload.album as string,
        ms: null,
        skipped: false,
      });
    }
    if (!plays.length) return null;

    // How much of the year do we actually have? Say so instead of claiming "this year".
    const times = plays.map((p) => p.ts.getTime());
    const firstDay = local(new Date(Math.min(...times))).date;
    const lastDay = local(new Date(Math.max(...times))).date;
    const spanDays = Math.round((Date.parse(lastDay) - Date.parse(firstDay)) / 86_400_000) + 1;
    const partial = firstDay > `${year}-01-31` || lastDay < `${year}-11-30`;
    const period = !partial
      ? `in ${year}`
      : firstDay === lastDay
        ? `on ${prettyDate(firstDay)}`
        : `between ${prettyDate(firstDay)} and ${prettyDate(lastDay)}`;

    const artists = count(plays, (p) => p.artist);
    const tracks = count(plays, (p) => `${p.track} — ${p.artist}`);
    const albums = count(plays, (p) => (p.album ? `${p.album} — ${p.artist}` : null));
    const [topArtist] = top(artists, 1);

    const months = new Array(12).fill(0) as number[];
    const parts = [0, 0, 0, 0]; // night, morning, afternoon, evening
    for (const p of plays) {
      const l = local(p.ts);
      months[l.month]++;
      parts[Math.floor(l.hour / 6)]++;
    }
    const bestMonth = months.indexOf(Math.max(...months));

    const artistQuiz = makeQuiz({
      question: `Who was your #1 artist ${period}?`,
      correct: { label: topArtist[0], sub: `${nf.format(topArtist[1])} plays` },
      others: top(artists, 12).slice(1).map(([name, n]) => ({ label: name, sub: `${nf.format(n)} plays` })),
      reveal: `${topArtist[0]}, with ${nf.format(topArtist[1])} plays.`,
      seed: `music-artist-${year}`,
    });

    const slides: Slide[] = [];

    slides.push({
      kind: "stat",
      label: "Music data covers",
      value: firstDay === lastDay ? prettyDate(firstDay) : `${prettyDate(firstDay)} to ${prettyDate(lastDay)}`,
      sub: `${nf.format(plays.length)} plays over ${nf.format(spanDays)} ${spanDays === 1 ? "day" : "days"}${partial ? ". Not the whole year yet." : "."}`,
    });

    const totalMs = streams.reduce((s, e) => s + (e.payload.ms as number), 0) + apiMs;
    if (streams.length || apiMs) {
      slides.push(
        makeGuess({
          question: `How many minutes do you think you listened to music on Spotify ${period}?`,
          answer: Math.round(totalMs / 60_000),
          unit: "minutes",
          reveal: `That's ${(totalMs / 86_400_000).toFixed(1)} days of non-stop music.`,
        }),
      );
    }
    slides.push(
      { kind: "stat", label: "Tracks played", value: nf.format(plays.length), sub: `from ${nf.format(artists.size)} different artists` },
      ...(artistQuiz ? [artistQuiz] : [{ kind: "stat" as const, label: "Your top artist", value: topArtist[0], sub: `${nf.format(topArtist[1])} plays` }]),
      { kind: "list", label: "Top artists", items: top(artists, 5).map(([name, n]) => ({ name, value: `${nf.format(n)} plays` })) },
      { kind: "list", label: "Top tracks", items: top(tracks, 5).map(([name, n]) => ({ name, value: `${nf.format(n)} plays` })) },
    );
    if (albums.size)
      slides.push({ kind: "list", label: "Top albums", items: top(albums, 5).map(([name, n]) => ({ name, value: `${nf.format(n)} plays` })) });

    if (streams.length) {
      const byDay = sumBy(streams, (e) => local(e.ts).date, (e) => e.payload.ms as number);
      const [[day, ms]] = top(byDay, 1);
      slides.push({
        kind: "stat",
        label: "Your biggest listening day",
        value: new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }),
        sub: `${hours(ms)} hours of music`,
      });
    }

    slides.push({
      kind: "bars",
      label: "When you listen",
      items: [
        { name: "Night", value: parts[0] },
        { name: "Morning", value: parts[1] },
        { name: "Afternoon", value: parts[2] },
        { name: "Evening", value: parts[3] },
      ],
    });
    if (months.filter(Boolean).length >= 3)
      slides.push({
        kind: "bars",
        label: `Listening by month · busiest was ${MONTHS[bestMonth]}`,
        items: months.map((value, i) => ({ name: MONTHS[i], value })),
      });

    const skipPct = streams.length >= 100 ? Math.round((streams.filter((e) => e.payload.skipped).length / streams.length) * 100) : 0;
    if (skipPct >= 35) {
      slides.push(
        makeReveal({
          prompt: "Tap to reveal your listener type",
          emoji: "⏭️",
          title: "The Skipper",
          text: `You skipped ${skipPct}% of your tracks. Nothing gets past the first chorus without earning it.`,
        }),
      );
    } else {
      const p = partPersona(parts.indexOf(Math.max(...parts)), "listening");
      slides.push(makeReveal({ prompt: "Tap to reveal your listener type", emoji: p.emoji, title: p.title, text: p.text }));
    }

    if (streams.length >= 100) {
      const skipped = streams.filter((e) => e.payload.skipped).length;
      slides.push({
        kind: "stat",
        label: "Tracks you skipped",
        value: `${Math.round((skipped / streams.length) * 100)}%`,
        sub: `${nf.format(skipped)} skips`,
      });
    }

    if (episodes.length) {
      const shows = sumBy(episodes, (e) => e.payload.show as string, (e) => e.payload.ms as number);
      slides.push({
        kind: "list",
        label: "Top podcasts",
        items: top(shows, 5).map(([name, ms]) => ({ name, value: `${hours(ms)} hours` })),
      });
    }

    return { platform: "music", title: "Music", accent: "from-fuchsia-500 to-purple-800", slides };
  },
};
