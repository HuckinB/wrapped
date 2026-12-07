import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { runUpload } from "@/lib/run-import";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: Promise<{ uploader: string }> }) {
  if (!isAuthed(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { uploader } = await params;
  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "no file" }, { status: 400 });
    // Held in memory only, never written to disk.
    return NextResponse.json(await runUpload(uploader, "me", new Uint8Array(await file.arrayBuffer())));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
