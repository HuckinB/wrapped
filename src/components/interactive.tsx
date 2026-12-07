"use client";

import { useEffect, useState } from "react";
import type { Slide } from "@/lib/types";
import { Burst, d } from "./fx";

const nf = new Intl.NumberFormat("en-GB");
const LETTERS = ["A", "B", "C", "D", "E", "F"];
const buzz = (p: number | number[]) => navigator.vibrate?.(p);

type Props<K extends Slide["kind"]> = {
  slide: Extract<Slide, { kind: K }>;
  onDone: (ok?: boolean) => void;
  next: () => void;
};

function NextButton({ next }: { next: () => void }) {
  return (
    <button
      onClick={next}
      className="anim-pop pointer-events-auto mt-6 rounded-full bg-white px-7 py-3 text-sm font-black text-black shadow-lg transition active:scale-95"
      style={d(500)}
    >
      Next →
    </button>
  );
}

export function Quiz({ slide, onDone, next }: Props<"quiz">) {
  const [picked, setPicked] = useState<number | null>(null);
  const right = picked === slide.answer;

  const pick = (n: number) => {
    if (picked !== null) return;
    const ok = n === slide.answer;
    setPicked(n);
    buzz(ok ? [10, 40, 10] : 40);
    onDone(ok);
  };

  const tone = (n: number) =>
    picked === null
      ? "border-white/30 bg-white/10 hover:bg-white/20"
      : n === slide.answer
        ? "border-emerald-300 bg-emerald-400/35 scale-[1.04]"
        : n === picked
          ? "border-red-300 bg-red-500/35 anim-shake"
          : "border-white/10 bg-white/5 opacity-40";

  return (
    <div className="pointer-events-auto relative">
      <h3 className="anim-rise mb-5 text-2xl font-black leading-tight tracking-tight">{slide.question}</h3>
      <div className="space-y-2.5 text-left">
        {slide.options.map((o, n) => (
          <button
            key={n}
            disabled={picked !== null}
            onClick={() => pick(n)}
            style={d(250 + n * 110)}
            className={`anim-slide flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left backdrop-blur transition active:scale-[0.97] ${tone(n)}`}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/25 text-sm font-black">{LETTERS[n]}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-bold">{o.label}</span>
              {picked !== null && o.sub && <span className="anim-rise block text-xs text-white/80">{o.sub}</span>}
            </span>
            {picked !== null && n === slide.answer && <span className="anim-pop text-2xl">✅</span>}
            {picked === n && n !== slide.answer && <span className="anim-pop text-2xl">❌</span>}
          </button>
        ))}
      </div>

      {picked !== null && (
        <div className="anim-pop mt-6" style={d(150)}>
          <p className="text-2xl font-black">{right ? "Nailed it 🎯" : "Not quite…"}</p>
          <p className="mt-1 text-white/85">{slide.reveal}</p>
          <NextButton next={next} />
        </div>
      )}
      {right && <Burst />}
    </div>
  );
}

function useTween(from: number, to: number, run: boolean, ms = 1500) {
  const [v, setV] = useState(from);
  useEffect(() => {
    if (!run) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - t0) / ms, 1);
      setV(from + (to - from) * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, run, ms]);
  return v;
}

export function Guess({ slide, onDone, next }: Props<"guess">) {
  const [v, setV] = useState(Math.round((slide.min + slide.max) / 2));
  const [locked, setLocked] = useState(false);
  const off = Math.abs(v - slide.answer) / Math.max(slide.answer, 1);
  const verdict = off <= 0.05 ? "Spot on! 🎯" : off <= 0.15 ? "So close 🔥" : off <= 0.4 ? "Not bad 👀" : "Way off 😅";
  const shown = useTween(v, slide.answer, locked);
  const step = Math.max(1, Math.round((slide.max - slide.min) / 200));

  const lock = () => {
    setLocked(true);
    buzz(off <= 0.15 ? [10, 40, 10] : 30);
    onDone(off <= 0.15);
  };

  return (
    <div className="pointer-events-auto relative">
      <h3 className="anim-rise mb-6 text-2xl font-black leading-tight tracking-tight">{slide.question}</h3>

      {!locked ? (
        <div className="anim-rise" style={d(200)}>
          <p className="shine-text text-7xl font-black tabular-nums leading-none tracking-tighter">{nf.format(v)}</p>
          <p className="mt-1 text-sm font-bold uppercase tracking-[0.25em] text-white/70">{slide.unit}</p>
          <div className="mt-8 px-1">
            <input
              type="range"
              className="wrapped-range"
              min={slide.min}
              max={slide.max}
              step={step}
              value={v}
              onChange={(e) => setV(Number(e.target.value))}
              aria-label={slide.question}
            />
            <div className="mt-2 flex justify-between text-xs text-white/60">
              <span>{nf.format(slide.min)}</span>
              <span>{nf.format(slide.max)}</span>
            </div>
          </div>
          <button
            onClick={lock}
            className="mt-8 rounded-full bg-white px-8 py-3.5 text-base font-black text-black shadow-lg transition active:scale-95"
          >
            Lock it in 🔒
          </button>
        </div>
      ) : (
        <div className="anim-pop">
          <p className="text-sm text-white/70">
            You said <span className="font-black text-white">{nf.format(v)}</span> {slide.unit}
          </p>
          <p className="mt-3 text-sm font-bold uppercase tracking-[0.25em] text-white/70">Actually</p>
          <p className="shine-text text-7xl font-black tabular-nums leading-none tracking-tighter">{nf.format(Math.round(shown))}</p>
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-white/70">{slide.unit}</p>
          <p className="anim-rise mt-5 text-2xl font-black" style={d(1500)}>
            {verdict}
          </p>
          <p className="anim-rise mt-1 text-white/85" style={d(1700)}>
            {slide.reveal}
          </p>
          <div className="anim-rise" style={d(1700)}>
            <NextButton next={next} />
          </div>
        </div>
      )}
      {locked && off <= 0.15 && <Burst />}
    </div>
  );
}

export function Reveal({ slide, onDone, next }: Props<"reveal">) {
  const [flipped, setFlipped] = useState(false);

  const flip = () => {
    if (flipped) return;
    setFlipped(true);
    buzz(14);
    onDone();
  };

  return (
    <div className="pointer-events-auto relative">
      <button onClick={flip} aria-label={slide.prompt} className="mx-auto block h-[22rem] w-72 [perspective:1100px]">
        <div
          className="relative h-full w-full transition-transform duration-700 ease-out [transform-style:preserve-3d]"
          style={{ transform: flipped ? "rotateY(180deg)" : "none" }}
        >
          <div className="anim-pop absolute inset-0 grid place-items-center rounded-3xl border border-white/40 bg-gradient-to-br from-white/35 to-white/5 p-6 backdrop-blur [backface-visibility:hidden]">
            <div>
              <p className="anim-glow text-8xl font-black">?</p>
              <p className="mt-4 text-lg font-bold">{slide.prompt}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.25em] text-white/70">Tap to flip</p>
            </div>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-white p-6 text-zinc-900 shadow-2xl [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <p className="text-8xl">{slide.emoji}</p>
            <p className="mt-4 text-3xl font-black leading-tight tracking-tight">{slide.title}</p>
            <p className="mt-3 text-base leading-snug text-zinc-600">{slide.text}</p>
          </div>
        </div>
      </button>
      {flipped && <Burst />}
      {flipped && (
        <div className="anim-rise" style={d(600)}>
          <NextButton next={next} />
        </div>
      )}
    </div>
  );
}
