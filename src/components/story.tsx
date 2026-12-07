"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Section, Slide } from "@/lib/types";
import { Burst, d } from "./fx";
import { Guess, Quiz, Reveal } from "./interactive";

type Frame =
  | { type: "intro" }
  | { type: "chapter"; section: Section; idx: number }
  | { type: "slide"; section: Section; slide: Slide; idx: number; n: number }
  | { type: "outro" };

type Palette = [string, string, string];

const PALETTES: Record<string, Palette> = {
  intro: ["#6366f1", "#a855f7", "#ec4899"],
  music: ["#d946ef", "#7c3aed", "#1db954"],
  github: ["#10b981", "#0891b2", "#84cc16"],
  steam: ["#0ea5e9", "#4f46e5", "#22d3ee"],
  tiktok: ["#ff0050", "#00f2ea", "#8b5cf6"],
  snapchat: ["#eab308", "#f97316", "#a855f7"],
  discord: ["#5865f2", "#7c3aed", "#ec4899"],
  google: ["#ef4444", "#f59e0b", "#3b82f6"],
  claude: ["#d97757", "#c2410c", "#f59e0b"],
  chatgpt: ["#10a37f", "#0d9488", "#6366f1"],
};
const FALLBACK: Palette[] = [
  ["#f97316", "#ef4444", "#eab308"],
  ["#3b82f6", "#06b6d4", "#8b5cf6"],
  ["#ec4899", "#f43f5e", "#f59e0b"],
];
const EMOJI: Record<string, string> = { music: "🎧", github: "💻", steam: "🎮", tiktok: "📱", snapchat: "👻", discord: "🎙️", google: "🔎", claude: "🧠", chatgpt: "💬" };

const DURATION = { intro: 4500, chapter: 2800, slide: 6500 } as const;
const nf = new Intl.NumberFormat("en-GB");

const paletteFor = (s: Section, idx: number) => PALETTES[s.platform] ?? FALLBACK[idx % FALLBACK.length];
const emojiFor = (s: Section) => EMOJI[s.platform] ?? "✨";

export function Story({ year, sections }: { year: number; sections: Section[] }) {
  const frames = useMemo<Frame[]>(
    () => [
      { type: "intro" },
      ...sections.flatMap((section, idx) => [
        { type: "chapter" as const, section, idx },
        ...section.slides.map((slide, n) => ({ type: "slide" as const, section, slide, idx, n })),
      ]),
      { type: "outro" },
    ],
    [sections],
  );

  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false); // holding a finger down
  const [manual, setManual] = useState(false); // pause button
  const [toast, setToast] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [doneIdx, setDoneIdx] = useState<number | null>(null);
  const [results, setResults] = useState<Record<number, boolean>>({});

  const buzz = () => navigator.vibrate?.(6);
  const next = useCallback(() => setI((n) => Math.min(n + 1, frames.length - 1)), [frames.length]);
  const prev = useCallback(() => setI((n) => Math.max(n - 1, 0)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") next();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "p" || e.key === "P") setManual((m) => !m);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const start = useRef<{ x: number; y: number } | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);

  const release = () => {
    clearTimeout(holdTimer.current);
    setPaused(false);
  };

  useEffect(() => setDoneIdx(null), [i]);

  const frame = frames[i];
  const interactive = frame.type === "slide" && ["quiz", "guess", "reveal"].includes(frame.slide.kind);
  const done = doneIdx === i;
  const score = { right: Object.values(results).filter(Boolean).length, total: Object.keys(results).length };
  const isLast = i === frames.length - 1;
  const dur = frame.type === "intro" ? DURATION.intro : frame.type === "chapter" ? DURATION.chapter : DURATION.slide;
  const palette: Palette = frame.type === "intro" || frame.type === "outro" ? PALETTES.intro : paletteFor(frame.section, frame.idx);
  const hue = frame.type === "slide" ? (frame.n * 34) % 360 : 0;
  const emoji = frame.type === "intro" || frame.type === "outro" ? "✨" : emojiFor(frame.section);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: `Brandon's ${year} Wrapped`, url });
      else {
        await navigator.clipboard.writeText(url);
        setToast("Link copied");
        setTimeout(() => setToast(null), 1800);
      }
    } catch {}
  };

  return (
    <main ref={mainRef} className="relative h-dvh select-none overflow-hidden bg-zinc-950 text-white">
      <Backdrop palette={palette} hue={hue} emoji={emoji} />
      {(frame.type === "intro" || frame.type === "outro") && <Sparkles />}

      {/* progress */}
      <div className="absolute inset-x-0 top-[max(env(safe-area-inset-top),0.75rem)] z-30 flex gap-1 px-3">
        {frames.map((_, n) => (
          <button key={n} aria-label={`Go to ${n + 1}`} onClick={() => setI(n)} className="group flex-1 py-2">
            <div className="h-[3px] overflow-hidden rounded-full bg-white/25 transition-all group-hover:h-1">
              {n < i && <div className="h-full w-full bg-white" />}
              {n === i &&
                (isLast ? (
                  <div className="h-full w-full bg-white" />
                ) : interactive && !done ? (
                  <div className="h-full w-1/3 animate-pulse bg-white/70" />
                ) : (
                  <div
                    key={`${i}-${done}`}
                    className="seg-fill h-full bg-white"
                    style={{ animationDuration: `${done ? 6000 : dur}ms`, animationPlayState: paused || manual ? "paused" : "running" }}
                    onAnimationEnd={next}
                  />
                ))}
            </div>
          </button>
        ))}
      </div>

      {/* pause + share */}
      <div className="absolute right-3 top-[calc(max(env(safe-area-inset-top),0.75rem)+1.5rem)] z-30 flex gap-2">
        <button
          onClick={() => setManual((m) => !m)}
          aria-pressed={manual}
          aria-label={manual ? "Resume" : "Pause"}
          className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur transition active:scale-95"
        >
          <svg viewBox="0 0 16 16" className="size-3 fill-current" aria-hidden>
            {manual ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M3.5 2h3.2v12H3.5zM9.3 2h3.2v12H9.3z" />}
          </svg>
          {manual ? "Play" : "Pause"}
        </button>
        <button
          onClick={share}
          className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur transition active:scale-95"
        >
          Share
        </button>
      </div>
      {toast && (
        <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-40 mx-auto w-fit rounded-full bg-white px-4 py-2 text-sm font-semibold text-black anim-pop">
          {toast}
        </div>
      )}

      {/* gesture layer: tap left/right, hold to pause, swipe */}
      <div
        className="absolute inset-0 z-20"
        style={{ touchAction: "none" }}
        onPointerMove={(e) => {
          const m = mainRef.current;
          if (!m) return;
          m.style.setProperty("--px", String((e.clientX / window.innerWidth - 0.5) * 2));
          m.style.setProperty("--py", String((e.clientY / window.innerHeight - 0.5) * 2));
        }}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY };
          held.current = false;
          holdTimer.current = setTimeout(() => {
            held.current = true;
            setPaused(true);
          }, 200);
        }}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          release();
          if (!s) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
            buzz();
            return dx < 0 ? next() : prev();
          }
          if (held.current || Math.abs(dx) > 10 || Math.abs(dy) > 10) return;
          buzz();
          return e.clientX < window.innerWidth / 3 ? prev() : next();
        }}
        onPointerCancel={() => {
          start.current = null;
          release();
        }}
      />

      {/* content */}
      <div
        key={i}
        className="pointer-events-none relative flex h-full flex-col items-center justify-center px-7 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center"
      >
        <div className={`relative z-30 w-full ${interactive ? "max-w-lg" : "max-w-md"} ${frame.type === "outro" || interactive ? "" : "origin-center md:scale-125 xl:scale-150"}`}>
          <FrameView
            frame={frame}
            year={year}
            sections={sections}
            score={score}
            next={next}
            onDone={(ok) => {
              setDoneIdx(i);
              if (ok !== undefined) setResults((r) => ({ ...r, [i]: ok }));
            }}
          />
        </div>
      </div>

      {isLast && (
        <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] z-30 flex justify-center gap-3 px-6">
          <button onClick={() => setI(0)} className="rounded-full bg-white/15 px-5 py-3 text-sm font-bold backdrop-blur active:scale-95">
            Replay
          </button>
          <button onClick={share} className="rounded-full bg-white px-6 py-3 text-sm font-bold text-black active:scale-95">
            Share my {year}
          </button>
        </div>
      )}
    </main>
  );
}

function Backdrop({ palette, hue, emoji }: { palette: Palette; hue: number; emoji: string }) {
  const blob = "absolute rounded-full blur-3xl transition-colors duration-1000 will-change-transform";
  const bubbles = useMemo(
    () =>
      Array.from({ length: 9 }, (_, n) => {
        const r = (k: number) => {
          const x = Math.sin(n * 91.7 + k * 17.3) * 43758.5453;
          return x - Math.floor(x);
        };
        return { left: Math.round(r(1) * 100), size: Math.round(14 + r(2) * 46), t: Math.round(9 + r(3) * 9), delay: Math.round(r(4) * 9000) };
      }),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute -inset-[8%] transition-[filter] duration-1000"
        style={{
          filter: `hue-rotate(${hue}deg) saturate(1.4)`,
          transform: "translate3d(calc(var(--px,0) * -22px), calc(var(--py,0) * -22px), 0)",
        }}
      >
        <div className={`${blob} anim-drift-a -left-1/3 -top-1/4 h-[75vmax] w-[75vmax] opacity-80`} style={{ backgroundColor: palette[0] }} />
        <div className={`${blob} anim-drift-b -bottom-1/3 -right-1/3 h-[80vmax] w-[80vmax] opacity-75`} style={{ backgroundColor: palette[1] }} />
        <div className={`${blob} anim-drift-c left-1/4 top-1/3 h-[50vmax] w-[50vmax] opacity-60`} style={{ backgroundColor: palette[2] }} />
      </div>

      <div className="absolute inset-0 grid place-items-center">
        <span className="anim-spin-slow select-none text-[60vmax] leading-none opacity-[0.07]">{emoji}</span>
      </div>
      <div className="absolute inset-0 grid place-items-center">
        {[0, 1200, 2400].map((delay) => (
          <span key={delay} className="anim-ring absolute h-[42vmin] w-[42vmin] rounded-full border-2 border-white/40" style={d(delay)} />
        ))}
      </div>
      {bubbles.map((b, n) => (
        <span
          key={n}
          className="anim-float absolute -bottom-20 rounded-full bg-white/20 backdrop-blur-sm"
          style={{ left: `${b.left}%`, width: b.size, height: b.size, "--t": `${b.t}s`, "--d": `${b.delay}ms` } as CSSProperties}
        />
      ))}

      <div className="absolute inset-0 bg-black/10" />
      <div className="grain absolute inset-0" />
    </div>
  );
}

function Sparkles() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  const items = useMemo(
    () =>
      Array.from({ length: 24 }, (_, n) => {
        const r = (k: number) => {
          const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
          return x - Math.floor(x);
        };
        return { left: r(1) * 100, top: r(2) * 100, size: 5 + r(3) * 11, delay: r(4) * 3000, dur: 2 + r(5) * 2.5 };
      }),
    [],
  );
  if (!on) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      {items.map((s, n) => (
        <span
          key={n}
          className="anim-twinkle absolute bg-white"
          style={
            {
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              "--d": `${s.delay}ms`,
              "--t": `${s.dur}s`,
              clipPath: "polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%)",
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function FrameView({
  frame,
  year,
  sections,
  score,
  next,
  onDone,
}: {
  frame: Frame;
  year: number;
  sections: Section[];
  score: { right: number; total: number };
  next: () => void;
  onDone: (ok?: boolean) => void;
}) {
  if (frame.type === "intro")
    return (
      <>
        <p className="anim-rise text-lg font-semibold text-white/80">Brandon&apos;s</p>
        <h1 className="shine-text anim-pop text-[7rem] font-black leading-none tracking-tighter" style={d(150)}>
          {year}
        </h1>
        <p className="anim-rise text-4xl font-black tracking-tight" style={d(500)}>
          Wrapped
        </p>
        <p className="anim-rise mt-12 text-sm text-white/60" style={d(1100)}>
          Tap to continue · hold or press P to pause · swipe
        </p>
      </>
    );

  if (frame.type === "chapter")
    return (
      <>
        <Burst />
        <div className="anim-pop text-8xl" style={d(100)}>
          {emojiFor(frame.section)}
        </div>
        <p className="anim-rise mt-6 text-xs font-bold uppercase tracking-[0.3em] text-white/70" style={d(300)}>
          Chapter {String(frame.idx + 1).padStart(2, "0")}
        </p>
        <h2 className="anim-rise mt-2 text-6xl font-black tracking-tighter" style={d(450)}>
          {frame.section.title}
        </h2>
      </>
    );

  if (frame.type === "outro") return <Recap year={year} sections={sections} score={score} />;

  const { section, slide } = frame;
  return (
    <>
      <p className="anim-rise mb-5 inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] backdrop-blur">
        {emojiFor(section)} {section.title}
      </p>
      {slide.kind === "quiz" || slide.kind === "guess" || slide.kind === "reveal" ? (
        <p className="anim-rise mb-3 text-sm font-black uppercase tracking-[0.3em] text-white/80" style={d(100)}>
          🎮 {slide.label}
        </p>
      ) : (
        <p className="anim-rise mb-4 text-xl font-semibold text-white/85" style={d(100)}>
          {slide.label}
        </p>
      )}

      {slide.kind === "stat" && (
        <>
          <Burst />
          <Stat value={slide.value} sub={slide.sub} />
        </>
      )}
      {slide.kind === "list" && <Ranking items={slide.items} />}
      {slide.kind === "bars" && <Bars items={slide.items} />}
      {slide.kind === "quiz" && <Quiz slide={slide} onDone={onDone} next={next} />}
      {slide.kind === "guess" && <Guess slide={slide} onDone={onDone} next={next} />}
      {slide.kind === "reveal" && <Reveal slide={slide} onDone={onDone} next={next} />}
    </>
  );
}

function useCountUp(target: number, ms = 1500) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - t0) / ms, 1);
      setV(Math.round(target * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function CountUp({ num, suffix }: { num: number; suffix: string }) {
  const v = useCountUp(num);
  return (
    <>
      {nf.format(v)}
      {suffix}
    </>
  );
}

function Stat({ value, sub }: { value: string; sub?: string }) {
  const m = value.match(/^(\d[\d,]*)(.*)$/);
  const size = value.length > 18 ? "text-4xl" : value.length > 11 ? "text-5xl" : value.length > 7 ? "text-6xl" : "text-8xl";
  return (
    <>
      <p className={`anim-pop shine-text break-words font-black leading-[1.05] tracking-tighter drop-shadow-[0_0_28px_rgba(255,255,255,0.45)] ${size}`} style={d(250)}>
        {m ? <CountUp num={Number(m[1].replace(/,/g, ""))} suffix={m[2]} /> : value}
      </p>
      {sub && (
        <p className="anim-rise mt-4 text-lg text-white/75" style={d(900)}>
          {sub}
        </p>
      )}
    </>
  );
}

function Ranking({ items }: { items: { name: string; value: string }[] }) {
  return (
    <ol className="mt-2 space-y-3 text-left">
      {items.map((item, n) => (
        <li key={item.name} className="anim-slide flex items-center gap-4" style={d(300 + n * 160)}>
          <span
            className={`w-10 shrink-0 text-center font-black leading-none ${n === 0 ? "text-6xl text-white" : "text-4xl text-white/40"}`}
          >
            {n + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block truncate font-black tracking-tight ${n === 0 ? "text-3xl" : "text-xl"}`}>{item.name}</span>
            <span className="block text-sm text-white/65">{item.value}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Bars({ items }: { items: { name: string; value: number }[] }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  const peak = items.findIndex((i) => i.value === max);

  if (items.length > 6)
    return (
      <div className="mt-6 flex h-64 items-end gap-1.5">
        {items.map((item, n) => (
          <div key={item.name} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            {n === peak && (
              <span className="anim-pop text-[11px] font-black" style={d(900 + n * 60)}>
                {nf.format(item.value)}
              </span>
            )}
            <div
              className={`anim-grow-y w-full rounded-t-md ${n === peak ? "bg-white shadow-[0_0_30px_rgb(255_255_255/0.6)]" : "bg-white/45"}`}
              style={{ ...d(250 + n * 70), height: `${Math.max((item.value / max) * 85, 2)}%` }}
            />
            <span className={`text-[10px] ${n === peak ? "font-black text-white" : "text-white/65"}`}>{item.name}</span>
          </div>
        ))}
      </div>
    );

  return (
    <div className="mt-4 space-y-4 text-left">
      {items.map((item, n) => (
        <div key={item.name} className="anim-rise" style={d(250 + n * 120)}>
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="font-bold">{item.name}</span>
            <span className="text-white/70">{nf.format(item.value)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/20">
            <div
              className="anim-grow-x h-full rounded-full bg-white"
              style={{ ...d(400 + n * 120), width: `${(item.value / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function Recap({ year, sections, score }: { year: number; sections: Section[]; score: { right: number; total: number } }) {
  const cards = sections.flatMap((s) => {
    const stat = s.slides.find((x): x is Extract<Slide, { kind: "stat" }> => x.kind === "stat");
    return stat ? [{ s, stat }] : [];
  });
  return (
    <>
      <h2 className="anim-pop shine-text text-5xl font-black leading-none tracking-tighter">That&apos;s a wrap</h2>
      <p className="anim-rise mt-2 text-white/75" style={d(200)}>
        Your {year} at a glance
      </p>
      {score.total > 0 && (
        <p className="anim-pop mx-auto mt-3 w-fit rounded-full bg-white px-4 py-1.5 text-sm font-black text-black" style={d(300)}>
          🏆 {score.right}/{score.total} guesses right
        </p>
      )}
      <div className="mt-6 grid grid-cols-2 gap-3 pb-24 text-left">
        {cards.map(({ s, stat }, n) => (
          <div key={s.platform} className="anim-rise rounded-2xl bg-white/15 p-4 backdrop-blur" style={d(400 + n * 150)}>
            <p className="text-[11px] font-bold uppercase tracking-widest text-white/70">
              {emojiFor(s)} {s.title}
            </p>
            <p className="mt-2 truncate text-2xl font-black tracking-tight">{stat.value}</p>
            <p className="truncate text-xs text-white/65">{stat.label}</p>
          </div>
        ))}
      </div>
    </>
  );
}
