"use client";

import { useCallback, useEffect, useState } from "react";

type P = { id: string; label: string; configured: boolean; clientHint: string | null; connected: { account: string; scope: string | null; updatedAt: string } | null };

export function Connections({ secret }: { secret: string }) {
  const [list, setList] = useState<P[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!secret) return setList(null);
    const res = await fetch("/api/oauth/connections", { headers: { "x-import-secret": secret } });
    if (!res.ok) return setMsg({ ok: false, text: res.status === 401 ? "Wrong import secret" : "Could not load connections" });
    setList(((await res.json()) as { providers: P[] }).providers);
  }, [secret]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("connected")) setMsg({ ok: true, text: `Connected ${q.get("connected")}` });
    if (q.get("error")) setMsg({ ok: false, text: q.get("error")! });
    if (q.size) window.history.replaceState(null, "", "/admin");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function connect(id: string) {
    setBusy(id);
    const res = await fetch(`/api/oauth/${id}/start`, { method: "POST", headers: { "x-import-secret": secret } });
    const data = (await res.json()) as { url?: string; error?: string };
    if (data.url) window.location.href = data.url;
    else {
      setMsg({ ok: false, text: data.error ?? "Could not start" });
      setBusy(null);
    }
  }

  async function disconnect(id: string) {
    setBusy(id);
    await fetch(`/api/oauth/${id}/disconnect`, { method: "POST", headers: { "x-import-secret": secret } });
    setBusy(null);
    load();
  }

  return (
    <section className="mt-8">
      <h2 className="text-lg font-black tracking-tight">Connections</h2>
      <p className="text-xs text-zinc-400">Sign in once; tokens are stored encrypted and refreshed automatically.</p>
      {msg && (
        <p className={`mt-3 rounded-xl p-3 text-sm ${msg.ok ? "bg-emerald-500/15 text-emerald-200" : "bg-red-500/15 text-red-200"}`}>{msg.text}</p>
      )}
      <ul className="mt-3 space-y-2">
        {list?.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold">{p.label}</p>
              <p className="truncate text-xs text-zinc-400">
                {p.connected ? `Connected as ${p.connected.account}` : p.configured ? `Not connected · app ${p.clientHint}` : `Set WRAPPED_${p.id.toUpperCase()}_CLIENT_ID in .env`}
              </p>
            </div>
            {p.connected ? (
              <button onClick={() => disconnect(p.id)} disabled={busy === p.id} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold active:scale-95 disabled:opacity-40">
                Disconnect
              </button>
            ) : (
              <button onClick={() => connect(p.id)} disabled={!p.configured || busy === p.id} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-black active:scale-95 disabled:opacity-40">
                Connect
              </button>
            )}
          </li>
        ))}
        {!list && <li className="text-sm text-zinc-500">Enter the import secret to load connections.</li>}
      </ul>
    </section>
  );
}
