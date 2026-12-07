"use client";

import { useCallback, useEffect, useState } from "react";
import { hdr } from "./hdr";
import { connectionInfo } from "@/lib/uploaders/guides";

type P = { id: string; label: string; startUrl: string; setup: string; configured: boolean; clientHint: string | null; connected: { account: string; scope: string | null; updatedAt: string } | null };

export function Connections({ secret, isOwner }: { secret: string; isOwner: boolean }) {
  const [list, setList] = useState<P[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/oauth/connections", { headers: hdr(secret) });
    if (!res.ok) return setMsg({ ok: false, text: res.status === 401 ? "Not signed in" : "Could not load connections" });
    setList(((await res.json()) as { providers: P[] }).providers);
  }, [secret]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const done = q.get("connected");
    if (done) {
      setMsg({ ok: true, text: `Connected ${done}. Importing your data now…` });
      const target = connectionInfo[done]?.import ?? done;
      fetch(`/api/import/${target}`, { method: "POST", headers: hdr(secret) })
        .then(async (r) => ({ ok: r.ok, d: (await r.json()) as { events?: number; section?: boolean; error?: string } }))
        .then(({ ok, d }) =>
          setMsg(
            ok
              ? { ok: true, text: d.section ? `Connected ${done}. Imported ${d.events} events and built your ${done} section.` : `Connected ${done}. Imported ${d.events} events, but there is not enough data for a section yet.` }
              : { ok: false, text: `Connected ${done}, but the import failed: ${d.error ?? "unknown error"}` },
          ),
        );
    }
    if (q.get("error")) setMsg({ ok: false, text: q.get("error")! });
    if (q.size) window.history.replaceState(null, "", "/admin");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function connect(p: P) {
    const id = p.id;
    setBusy(id);
    const res = await fetch(p.startUrl, { method: "POST", headers: hdr(secret) });
    const data = (await res.json()) as { url?: string; error?: string };
    if (data.url) window.location.href = data.url;
    else {
      setMsg({ ok: false, text: data.error ?? "Could not start" });
      setBusy(null);
    }
  }

  async function disconnect(id: string) {
    setBusy(id);
    await fetch(`/api/oauth/${id}/disconnect`, { method: "POST", headers: hdr(secret) });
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
          <li key={p.id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
           <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold">{p.label}</p>
              <p className="truncate text-xs text-zinc-400">
                {p.connected ? `Connected as ${p.connected.account}` : p.configured ? `Not connected${p.clientHint ? ` · app ${p.clientHint}` : ""}` : isOwner ? p.setup : "Not available on this server yet"}
              </p>
            </div>
            {p.connected ? (
              <button onClick={() => disconnect(p.id)} disabled={busy === p.id} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold active:scale-95 disabled:opacity-40">
                Disconnect
              </button>
            ) : (
              <button onClick={() => connect(p)} disabled={!p.configured || busy === p.id} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-black active:scale-95 disabled:opacity-40">
                Connect
              </button>
            )}
           </div>
           {connectionInfo[p.id] && (
             <details className="mt-3 text-xs text-zinc-300">
               <summary className="cursor-pointer font-semibold text-zinc-200">What this does</summary>
               <p className="mt-2"><b>Reads:</b> {connectionInfo[p.id].reads}</p>
               <p className="mt-2"><b>Keeps:</b> {connectionInfo[p.id].keeps}</p>
               <ul className="mt-2 list-disc space-y-1 pl-4">
                 {connectionInfo[p.id].limits.map((l) => (
                   <li key={l}>{l}</li>
                 ))}
               </ul>
             </details>
           )}
          </li>
        ))}
        {!list && <li className="text-sm text-zinc-500">Loading…</li>}
      </ul>
    </section>
  );
}
