"use client";

import { useEffect, useState } from "react";
import { Connections } from "./connections";
import { UploadForm } from "./upload-form";
import { automatic, guides } from "@/lib/uploaders/guides";

type U = { id: string; label: string; hint: string; accept: string };

export function AdminClient({ uploaders }: { uploaders: U[] }) {
  const [secret, setSecret] = useState("");
  useEffect(() => setSecret(sessionStorage.getItem("wrapped-secret") ?? ""), []);

  return (
    <>
      <label className="mt-8 block text-sm font-semibold">
        Import secret
        <input
          type="password"
          value={secret}
          onChange={(e) => {
            setSecret(e.target.value);
            sessionStorage.setItem("wrapped-secret", e.target.value);
          }}
          className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-white/40"
        />
      </label>
      <Connections secret={secret} />
      <h2 className="mt-10 text-lg font-black tracking-tight">Upload an export</h2>
      <UploadForm uploaders={uploaders} secret={secret} guides={guides} />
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
  );
}
