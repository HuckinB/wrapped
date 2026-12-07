import { NextResponse } from "next/server";
import { runImport } from "@/lib/run-import";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ platform: string }> }) {
  if (req.headers.get("x-import-secret") !== process.env.IMPORT_SECRET || !process.env.IMPORT_SECRET)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { platform } = await params;
  const year = Number(new URL(req.url).searchParams.get("year") ?? new Date().getFullYear());

  try {
    return NextResponse.json(await runImport(platform, "me", year));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
