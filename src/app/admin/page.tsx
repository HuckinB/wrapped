import type { Metadata } from "next";
import { uploaders } from "@/lib/uploaders";
import { AdminClient } from "./admin-client";

export const metadata: Metadata = { title: "Admin · Wrapped", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-xl p-6 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <h1 className="text-3xl font-black tracking-tight">Import data</h1>
      <p className="mt-1 text-sm text-zinc-400">Files are parsed in memory. Only aggregates-safe events are stored; the raw file is discarded.</p>
      <AdminClient uploaders={uploaders.map(({ id, label, hint, accept }) => ({ id, label, hint, accept }))} />
    </main>
  );
}
