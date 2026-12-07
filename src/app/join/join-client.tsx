"use client";

import { useEffect, useState } from "react";

const input = "mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-white/40";

export function JoinClient() {
  const [mode, setMode] = useState<"join" | "login">("join");
  const [code, setCode] = useState("");
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ key: string; handle: string } | null>(null);

  useEffect(() => setCode(new URLSearchParams(window.location.search).get("code") ?? ""), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await fetch(mode === "join" ? "/api/join" : "/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(mode === "join" ? { code, handle, name } : { key }),
    });
    const data = (await res.json()) as { error?: string; key?: string; handle: string };
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? "Failed");
    if (mode === "join") setMade({ key: data.key!, handle: data.handle });
    else window.location.href = "/admin";
  }

  if (made)
    return (
      <div className="mt-6 space-y-4">
        <p className="text-sm text-zinc-300">You&apos;re in. This is your personal key. It is shown once, so save it somewhere safe. You need it to log in on another device.</p>
        <code className="block break-all rounded-xl bg-white/10 p-3 text-sm">{made.key}</code>
        <button onClick={() => navigator.clipboard.writeText(made.key)} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold">
          Copy key
        </button>
        <p className="text-sm text-zinc-400">
          Your public link: <span className="text-white">/u/{made.handle}/{new Date().getFullYear()}</span>
        </p>
        <a href="/admin" className="block rounded-full bg-white px-4 py-3 text-center font-bold text-black">
          Add your data
        </a>
      </div>
    );

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <div className="flex gap-2 text-sm font-semibold">
        {(["join", "login"] as const).map((m) => (
          <button type="button" key={m} onClick={() => setMode(m)} className={`rounded-full px-4 py-2 ${mode === m ? "bg-white text-black" : "bg-white/10"}`}>
            {m === "join" ? "I have an invite" : "Log in with key"}
          </button>
        ))}
      </div>
      {mode === "join" ? (
        <>
          <label className="block text-sm font-semibold">
            Invite code
            <input value={code} onChange={(e) => setCode(e.target.value)} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Name shown on your Wrapped
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Handle (your link)
            <input value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase())} placeholder="e.g. alex" className={input} />
          </label>
        </>
      ) : (
        <label className="block text-sm font-semibold">
          Personal key
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} className={input} />
        </label>
      )}
      {err && <p className="rounded-xl bg-red-500/15 p-3 text-sm text-red-200">{err}</p>}
      <button disabled={busy} className="w-full rounded-full bg-white px-4 py-3 font-bold text-black disabled:opacity-50">
        {busy ? "…" : mode === "join" ? "Create my Wrapped" : "Log in"}
      </button>
      <p className="text-xs text-zinc-500">Imports are parsed in memory, only aggregates are kept, and you can delete everything from your admin page at any time.</p>
    </form>
  );
}
