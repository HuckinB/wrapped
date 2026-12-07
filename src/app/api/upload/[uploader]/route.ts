import { NextResponse } from "next/server";
import { requestUserId } from "@/lib/session";
import { OWNER } from "@/lib/users";
import { runUpload } from "@/lib/run-import";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: Promise<{ uploader: string }> }) {
  const uid = await requestUserId(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { uploader } = await params;
  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "no file" }, { status: 400 });
    const cap = Number(process.env.WRAPPED_FRIEND_UPLOAD_MB ?? 500) * 1024 * 1024;
    if (uid !== OWNER && file.size > cap) return NextResponse.json({ error: `File too large (max ${Math.round(cap / 1048576)} MB)` }, { status: 413 });
    // Held in memory only, never written to disk.
    return NextResponse.json(await runUpload(uploader, uid, new Uint8Array(await file.arrayBuffer())));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
