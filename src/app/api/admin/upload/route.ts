import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/adminGuard";
import { MAX_IMAGE_BYTES, sniff, storeMedia } from "@/lib/storage";

// Local dev has no Blob store, so videos come through here too (no size limit
// worth worrying about there); on Vercel they go straight to Blob (./video).
const MAX_LOCAL_VIDEO_BYTES = 200 * 1024 * 1024;

export async function POST(req: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
  if (file.size > MAX_LOCAL_VIDEO_BYTES) return NextResponse.json({ error: "too_large" }, { status: 400 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) return NextResponse.json({ error: "unsupported_type" }, { status: 415 });
  if (type.kind === "image" && bytes.length > MAX_IMAGE_BYTES) return NextResponse.json({ error: "too_large" }, { status: 400 });
  if (type.kind === "video" && process.env.VERCEL) return NextResponse.json({ error: "video_needs_blob" }, { status: 400 });

  return NextResponse.json({ ok: true, url: await storeMedia(bytes, type) });
}
