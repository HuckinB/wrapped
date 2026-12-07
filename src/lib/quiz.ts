import type { Slide } from "./types";

type Opt = { label: string; sub?: string };

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// Deterministic, so a section re-aggregated for the same year gives the same quiz.
export function shuffle<T>(arr: T[], seed: string): T[] {
  const r = rng(seed);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeQuiz(o: {
  question: string;
  correct: Opt;
  others: Opt[];
  count?: number;
  reveal: string;
  seed: string;
  label?: string;
}): Slide | null {
  const picks = shuffle(o.others, o.seed + ":o").slice(0, (o.count ?? 4) - 1);
  if (!picks.length) return null;
  const options = shuffle([o.correct, ...picks], o.seed + ":s");
  return { kind: "quiz", label: o.label ?? "Quick quiz", question: o.question, options, answer: options.indexOf(o.correct), reveal: o.reveal };
}

export function makeGuess(o: { question: string; answer: number; unit: string; reveal: string; label?: string }): Slide {
  const mag = 10 ** Math.floor(Math.log10(Math.max(o.answer, 1)));
  const max = Math.max(10, Math.ceil((o.answer * 2.2) / mag) * mag);
  return { kind: "guess", label: o.label ?? "Take a guess", question: o.question, min: 0, max, answer: o.answer, unit: o.unit, reveal: o.reveal };
}

export function makeReveal(o: { prompt: string; emoji: string; title: string; text: string; label?: string }): Slide {
  return { kind: "reveal", label: o.label ?? "Your type", prompt: o.prompt, emoji: o.emoji, title: o.title, text: o.text };
}

// part: 0 night, 1 morning, 2 afternoon, 3 evening
export function partPersona(part: number, noun: string) {
  return [
    { emoji: "🦉", title: "The Night Owl", text: `Most of your ${noun} happens between midnight and 6am. Sleep is optional.` },
    { emoji: "🐦", title: "The Early Bird", text: `You're up before everyone. Most of your ${noun} lands between 6am and noon.` },
    { emoji: "☀️", title: "The Afternoon Cruiser", text: `Peak ${noun} hours are noon to 6pm. Lunch breaks and long afternoons.` },
    { emoji: "🌙", title: "The Prime-Time Player", text: `Your ${noun} comes alive after 6pm. Evenings are yours.` },
  ][part];
}
