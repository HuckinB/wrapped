import { notFound } from "next/navigation";
import { loadSections } from "@/lib/run-import";
import { sessionUserId } from "@/lib/session";
import type { User } from "@/lib/users";
import { Story } from "./story";

export async function WrappedView({ user, year: raw, friend }: { user: User; year: string; friend: boolean }) {
  const year = Number(raw);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) notFound();

  if (!user.isPublic && (await sessionUserId()) !== user.id)
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <p className="text-zinc-400">This wrapped is private.</p>
      </main>
    );

  const sections = await loadSections(user.id, year);
  if (!sections.length)
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <h1 className="text-3xl font-bold">{year}</h1>
          <p className="mt-2 text-zinc-400">No wrapped for this year yet.</p>
        </div>
      </main>
    );

  return <Story year={year} sections={sections} name={user.name} handle={friend ? user.handle : undefined} />;
}
