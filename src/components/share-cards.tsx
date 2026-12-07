"use client";

import { useState } from "react";

export function ShareCards({ year, handle, items }: { year: number; handle?: string; items: { id: string; title: string }[] }) {
  const q = handle ? `?u=${encodeURIComponent(handle)}` : "";
  const [busy, setBusy] = useState<string | null>(null);

  async function share(id: string) {
    setBusy(id);
    try {
      const blob = await (await fetch(`/api/card/${year}/${id}${q}`)).blob();
      const file = new File([blob], `wrapped-${year}-${id}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `My ${year} Wrapped` });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    } catch {
      // share sheet dismissed
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="pointer-events-auto -mx-7 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-7 pb-3 text-left [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ touchAction: "pan-x" }}>
      {items.map((it, n) => (
        <figure key={it.id} className="anim-rise w-40 shrink-0 snap-center" style={{ "--d": `${300 + n * 120}ms` } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/card/${year}/${it.id}${q}`}
            alt={`${it.title} share card`}
            loading="lazy"
            className="aspect-[9/16] w-full rounded-2xl bg-white/10 object-cover shadow-[0_10px_40px_rgb(0_0_0/0.45)] ring-1 ring-white/25"
          />
          <button
            onClick={() => share(it.id)}
            disabled={busy === it.id}
            className="mt-2 w-full rounded-full bg-white px-3 py-2 text-xs font-bold text-black transition active:scale-95 disabled:opacity-50"
          >
            {busy === it.id ? "…" : `Share ${it.title}`}
          </button>
        </figure>
      ))}
    </div>
  );
}
