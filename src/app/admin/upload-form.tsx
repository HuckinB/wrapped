"use client";

import { useRef, useState } from "react";
import { hdr } from "./hdr";
import type { Guide } from "@/lib/uploaders/guides";

type U = { id: string; label: string; hint: string; accept: string };
type Result = { ok: boolean; text: string; years?: number[] };

export function UploadForm({ uploaders, secret, guides }: { uploaders: U[]; secret: string; guides: Record<string, Guide> }) {
  const [id, setId] = useState(uploaders[0].id);
  const [file, setFile] = useState<File | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const u = uploaders.find((x) => x.id === id)!;
  const g = guides[id];

  function send() {
    if (!file) return;
    setResult(null);
    setPct(0);

    const body = new FormData();
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/upload/${id}`);
    for (const [k, v] of Object.entries(hdr(secret))) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setPct(null);
      let data: { error?: string; events?: number; years?: number[] } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200) {
        setResult({ ok: true, text: `Imported ${data.events?.toLocaleString("en-GB")} events`, years: data.years });
        setFile(null);
      } else setResult({ ok: false, text: data.error ?? `Failed (${xhr.status})` });
    };
    xhr.onerror = () => {
      setPct(null);
      setResult({ ok: false, text: "Network error" });
    };
    xhr.send(body);
  }

  const busy = pct !== null;

  return (
    <div className="mt-4 space-y-5">
      <label className="block text-sm font-semibold">
        Source
        <select
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-900 px-4 py-3"
        >
          {uploaders.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </select>
        {!g && <span className="mt-1 block text-xs font-normal text-zinc-400">{u.hint}</span>}
      </label>

      {g && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
          <p className="font-bold">How to get it</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-zinc-300">
            {g.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-zinc-400">
            <span className="font-semibold text-zinc-300">Wait:</span> {g.wait}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            <span className="font-semibold text-zinc-300">Stored:</span> {g.keeps}
          </p>
        </div>
      )}

      <div
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          setFile(e.dataTransfer.files[0] ?? null);
        }}
        className={`grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
          over ? "border-fuchsia-400 bg-fuchsia-500/10" : "border-white/20 hover:border-white/40"
        }`}
      >
        <input ref={input} type="file" accept={u.accept} hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        {file ? (
          <p className="font-semibold">
            {file.name} <span className="text-zinc-400">· {(file.size / 1_048_576).toFixed(1)} MB</span>
          </p>
        ) : (
          <p className="text-zinc-400">Drop the ZIP here or tap to choose</p>
        )}
      </div>

      {busy && (
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-fuchsia-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}

      <button
        onClick={send}
        disabled={!file || busy}
        className="w-full rounded-full bg-white px-6 py-3 font-bold text-black transition active:scale-95 disabled:opacity-40"
      >
        {busy ? (pct === 100 ? "Processing…" : `Uploading ${pct}%`) : "Import"}
      </button>

      {result && (
        <div className={`rounded-xl p-4 text-sm ${result.ok ? "bg-emerald-500/15 text-emerald-200" : "bg-red-500/15 text-red-200"}`}>
          <p className="font-semibold">{result.text}</p>
          {result.years && (
            <p className="mt-2 flex flex-wrap gap-2">
              {result.years.map((y) => (
                <a key={y} href={`/${y}`} className="rounded-full bg-white/15 px-3 py-1 font-semibold">
                  {y}
                </a>
              ))}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
