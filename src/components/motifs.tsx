"use client";

import { useMemo, type CSSProperties } from "react";

const rnd = (n: number, k: number) => {
  const x = Math.sin(n * 91.7 + k * 17.3) * 43758.5453;
  return x - Math.floor(x);
};
const v = (o: Record<string, string | number>) => o as CSSProperties;

// Giant outlined ticker text scrolling behind everything.
export function Marquee({ text }: { text: string }) {
  const line = Array(6).fill(text.toUpperCase()).join("   ✦   ");
  const row = (cls: string, top: string, opacity: number) => (
    <div className={`absolute left-0 flex w-max whitespace-nowrap ${cls}`} style={{ top, opacity }}>
      {[0, 1].map((n) => (
        <span key={n} className="outline-text px-8 text-[17vmin] font-black leading-none">
          {line}
        </span>
      ))}
    </div>
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {row("anim-marquee", "6%", 0.5)}
      {row("anim-marquee-rev", "74%", 0.35)}
    </div>
  );
}

// Circular text sticker around an emoji.
export function Sticker({ emoji, text }: { emoji: string; text: string }) {
  return (
    <div className="relative mx-auto size-44">
      <svg viewBox="0 0 200 200" className="anim-spin-12 absolute inset-0 size-full" aria-hidden>
        <defs>
          <path id="ring" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" />
        </defs>
        <text fontSize="17" fontWeight="900" fill="white" opacity="0.9">
          <textPath href="#ring" textLength="498" lengthAdjust="spacing">
            {text.toUpperCase()}
          </textPath>
        </text>
      </svg>
      <span className="anim-pop absolute inset-0 grid place-items-center text-7xl" style={v({ "--d": "150ms" })}>
        {emoji}
      </span>
    </div>
  );
}

// One signature background effect per platform.
export function Motif({ platform }: { platform: string }) {
  const items = useMemo(() => Array.from({ length: 32 }, (_, n) => ({ a: rnd(n, 1), b: rnd(n, 2), c: rnd(n, 3) })), []);

  switch (platform) {
    case "music":
      return (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-[36vh] items-end gap-[1.1%] px-[2%] opacity-45">
          {items.map((x, n) => (
            <span
              key={n}
              className="anim-eq h-full flex-1 origin-bottom rounded-t-md bg-gradient-to-t from-white/70 to-white/5"
              style={v({ "--t": `${0.6 + x.a * 0.9}s`, "--d": `${Math.round(x.b * 800)}ms` })}
            />
          ))}
        </div>
      );
    case "github":
      return (
        <div className="pointer-events-none absolute -bottom-8 -left-8 grid -rotate-6 grid-cols-[repeat(16,1.3rem)] gap-1.5 opacity-70">
          {Array.from({ length: 16 * 7 }, (_, n) => (
            <span key={n} className="anim-cell size-5 rounded-[5px] bg-white" style={v({ "--t": `${2 + rnd(n, 4) * 3}s`, "--d": `${Math.round(rnd(n, 5) * 3000)}ms` })} />
          ))}
        </div>
      );
    case "steam":
      return (
        <>
          <div className="pointer-events-none absolute inset-0 opacity-50" style={{ backgroundImage: "repeating-linear-gradient(to bottom, rgb(0 0 0 / .4) 0 2px, transparent 2px 5px)" }} />
          <div className="anim-scanbar pointer-events-none absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-white/15 to-transparent" />
          {["left-4 top-16 border-l-4 border-t-4", "right-4 top-16 border-r-4 border-t-4", "bottom-4 left-4 border-b-4 border-l-4", "bottom-4 right-4 border-b-4 border-r-4"].map((c) => (
            <span key={c} className={`anim-flash pointer-events-none absolute size-12 border-white/70 ${c}`} />
          ))}
        </>
      );
    case "tiktok":
      return (
        <>
          <span className="anim-sweep pointer-events-none absolute inset-y-0 w-2 bg-[#00f2ea] mix-blend-screen" />
          <span className="anim-sweep pointer-events-none absolute inset-y-0 w-2 bg-[#ff0050] mix-blend-screen" style={v({ "--d": "-1.1s", "--t": "5.2s" })} />
          {items.slice(0, 6).map((x, n) => (
            <span key={n} className="anim-glitch-bar pointer-events-none absolute left-0 h-3 w-full bg-white/10 mix-blend-screen" style={v({ top: `${Math.round(x.a * 100)}%`, "--d": `${Math.round(x.b * 4000)}ms` })} />
          ))}
        </>
      );
    case "snapchat":
      return (
        <>
          {["left-5 top-20 border-l-4 border-t-4", "right-5 top-20 border-r-4 border-t-4", "bottom-8 left-5 border-b-4 border-l-4", "bottom-8 right-5 border-b-4 border-r-4"].map((c) => (
            <span key={c} className={`anim-flash pointer-events-none absolute size-14 rounded-sm border-white ${c}`} />
          ))}
          <span className="anim-focus pointer-events-none absolute left-1/2 top-1/2 size-28 -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 border-white/80" />
        </>
      );
    case "discord":
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {items.slice(0, 9).map((x, n) => (
            <span
              key={n}
              className={`anim-float absolute -bottom-24 h-9 rounded-2xl bg-white/20 ${n % 2 ? "rounded-bl-sm" : "rounded-br-sm"}`}
              style={v({ left: `${Math.round(x.a * 85)}%`, width: 70 + Math.round(x.b * 130), "--t": `${9 + x.c * 8}s`, "--d": `${Math.round(x.b * 9000)}ms` })}
            />
          ))}
        </div>
      );
    case "google":
      return (
        <div className="pointer-events-none absolute left-1/2 top-1/2 size-0">
          {["#4285f4", "#ea4335", "#fbbc05", "#34a853"].map((c, n) => (
            <div key={c} className="anim-orbit absolute" style={v({ "--r": `${20 + n * 8}vmin`, "--t": `${9 + n * 3}s`, "--d": `-${n * 2300}ms` })}>
              <span className="block size-6 rounded-full opacity-90 shadow-[0_0_30px_currentColor]" style={{ background: c, color: c }} />
            </div>
          ))}
        </div>
      );
    case "claude":
    case "chatgpt":
      return (
        <div className="pointer-events-none absolute bottom-10 left-6 flex w-[70%] flex-col gap-3 opacity-60">
          {[80, 100, 62, 90, 48, 74].map((w, n) => (
            <span key={n} className="anim-type h-3 origin-left rounded-full bg-white/50" style={v({ width: `${w}%`, "--d": `${n * 450}ms` })} />
          ))}
          <span className="anim-caret h-6 w-3 bg-white" />
        </div>
      );
    default:
      return null;
  }
}
