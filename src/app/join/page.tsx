import type { Metadata } from "next";
import { JoinClient } from "./join-client";

export const metadata: Metadata = { title: "Join · Wrapped", robots: { index: false, follow: false } };

export default function JoinPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-md p-6 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <h1 className="text-3xl font-black tracking-tight">Your own Wrapped</h1>
      <JoinClient />
    </main>
  );
}
