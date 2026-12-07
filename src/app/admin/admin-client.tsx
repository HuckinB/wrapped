"use client";

import { useCallback, useEffect, useState } from "react";
import { Connections } from "./connections";
import { hdr } from "./hdr";
import { UploadForm } from "./upload-form";
import { automatic, guides } from "@/lib/uploaders/guides";

type U = { id: string; label: string; hint: string; accept: string };
type Me = { handle: string; name: string; isPublic: boolean; isOwner: boolean };

const box = "mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-white/40";

export function AdminClient({ uploaders }: { uploaders: U[] }) {
  const [secret, setSecret] = useState("");
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [invite, setInvite] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async (s: string) => {
    const res = await fetch("/api/me", { headers: hdr(s) });
    setMe(res.ok ? ((await res.json()) as Me) : null);
  }, []);

  useEffect(() => {
    const s = sessionStorage.getItem("wrapped-secret") ?? "";
    setSecret(s);
    load(s);
  }, [load]);

  const year = new Date().getFullYear();

  async function patch(body: object) {
    await fetch("/api/me", { method: "PATCH", headers: { ...hdr(secret), "content-type": "application/json" }, body: JSON.stringify(body) });
    load(secret);
  }

  async function wipe(scope: "data" | "account") {
    const ok = confirm(scope === "data" ? "Delete all your imported data and connections?" : "Delete your account and all your data? This cannot be undone.");
    if (!ok) return;
    await fetch(`/api/me?scope=${scope}`, { method: "DELETE", headers: hdr(secret) });
    if (scope === "account") window.location.href = "/join";
    else setNote("All your data was deleted.");
  }

  async function makeInvite() {
    const res = await fetch("/api/invites", { method: "POST", headers: hdr(secret) });
    const d = (await res.json()) as { url?: string };
    if (d.url) setInvite(d.url);
  }

  if (me === undefined) return null;

  if (!me)
    return (
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          sessionStorage.setItem("wrapped-secret", secret);
          load(secret);
        }}
      >
        <p className="text-sm text-zinc-300">
          Got an invite or a personal key? <a href="/join" className="font-bold underline">Join or log in</a>.
        </p>
        <label className="block text-sm font-semibold">
          Owner import secret
          <input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} className={box} />
        </label>
        <button className="rounded-full bg-white px-5 py-2 font-bold text-black">Unlock</button>
      </form>
    );

  const link = `${typeof window === "undefined" ? "" : window.location.origin}${me.isOwner ? "" : `/u/${me.handle}`}/${year}`;

  return (
    <>
      <section className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="font-bold">{me.name} <span className="text-sm font-normal text-zinc-400">@{me.handle}</span></p>
        <p className="mt-1 break-all text-xs text-zinc-400">Your link: {link}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
          <button onClick={() => navigator.clipboard.writeText(link)} className="rounded-full bg-white/10 px-4 py-2">Copy link</button>
          <button onClick={() => patch({ isPublic: !me.isPublic })} className="rounded-full bg-white/10 px-4 py-2">
            {me.isPublic ? "Public: anyone with the link" : "Private: only you"}
          </button>
          {!me.isOwner && (
            <button
              onClick={async () => {
                await fetch("/api/logout", { method: "POST" });
                window.location.href = "/join";
              }}
              className="rounded-full bg-white/10 px-4 py-2"
            >
              Log out
            </button>
          )}
        </div>
        {note && <p className="mt-3 text-sm text-emerald-200">{note}</p>}
      </section>

      {me.isOwner && (
        <section className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="font-bold">Invite a friend</p>
          <button onClick={makeInvite} className="mt-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-black">New invite link</button>
          {invite && <code className="mt-3 block break-all rounded-xl bg-white/10 p-3 text-xs">{invite}</code>}
        </section>
      )}

      <Connections secret={secret} isOwner={me.isOwner} />
      <h2 className="mt-10 text-lg font-black tracking-tight">Upload an export</h2>
      <UploadForm uploaders={uploaders} secret={secret} guides={guides} />

      {me.isOwner && (
        <>
          <h2 className="mt-10 text-lg font-black tracking-tight">Automatic sources</h2>
          <p className="text-xs text-zinc-400">These pull their own data. Run the command in the project folder, or on a schedule.</p>
          <ul className="mt-3 space-y-2">
            {automatic.map((a) => (
              <li key={a.name} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <p className="font-bold">{a.name}</p>
                <p className="text-xs text-zinc-400">{a.how}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-10 text-lg font-black tracking-tight">Your data</h2>
      <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
        <button onClick={() => wipe("data")} className="rounded-full bg-red-500/20 px-4 py-2 text-red-100">Delete my imported data</button>
        {!me.isOwner && <button onClick={() => wipe("account")} className="rounded-full bg-red-500/20 px-4 py-2 text-red-100">Delete my account</button>}
      </div>
    </>
  );
}
