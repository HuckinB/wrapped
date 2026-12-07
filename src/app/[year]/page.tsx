import { notFound } from "next/navigation";
import { loadSections } from "@/lib/run-import";
import { Story } from "@/components/story";

export const dynamic = "force-dynamic";

export default async function YearPage({ params }: { params: Promise<{ year: string }> }) {
  const { year: raw } = await params;
  const year = Number(raw);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) notFound();

  const sections = await loadSections("me", year);

  if (!sections.length)
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <h1 className="text-3xl font-bold">{year}</h1>
          <p className="mt-2 text-zinc-400">No wrapped for this year yet.</p>
        </div>
      </main>
    );

  return <Story year={year} sections={sections} />;
}
