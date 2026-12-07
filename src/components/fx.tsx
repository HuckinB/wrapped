"use client";

import { useMemo, type CSSProperties } from "react";

export const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function Burst() {
  const bits = useMemo(
    () =>
      Array.from({ length: 24 }, (_, n) => {
        const r = (k: number) => {
          const x = Math.sin(n * 53.1 + k * 7.7) * 43758.5453;
          return x - Math.floor(x);
        };
        const a = (n / 24) * Math.PI * 2 + r(1) * 0.3;
        const dist = 120 + r(2) * 160;
        return {
          dx: Math.round(Math.cos(a) * dist),
          dy: Math.round(Math.sin(a) * dist),
          size: Math.round(6 + r(3) * 9),
          hue: Math.round(r(4) * 360),
          rot: Math.round(r(5) * 540),
        };
      }),
    [],
  );
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-0">
      {bits.map((b, n) => (
        <span
          key={n}
          className="anim-burst absolute rounded-[3px]"
          style={{ width: b.size, height: b.size * 1.6, background: `hsl(${b.hue} 95% 65%)`, "--dx": `${b.dx}px`, "--dy": `${b.dy}px`, "--r": `${b.rot}deg`, "--d": "350ms" } as CSSProperties}
        />
      ))}
    </div>
  );
}
