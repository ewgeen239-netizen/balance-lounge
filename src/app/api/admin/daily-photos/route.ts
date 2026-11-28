import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/adminGuard";
import { MAX_CAPTION, cleanCaption, isOwnMediaUrl } from "@/lib/dailyPhoto";

export const dynamic = "force-dynamic";

// «Zdjęcie dnia» in the admin panel: the latest photos (from Telegram or added
// here) and publishing one by hand.
export async function GET() {
  const denied = await requireOwner();
  if (denied) return denied;
  const photos = await prisma.dailyPhoto.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
  return NextResponse.json(photos);
}

const body = z.object({
  url: z.string().min(1).max(500).refine(isOwnMediaUrl, "own_upload_only"),
  caption: z.string().max(MAX_CAPTION).optional().default(""),
});

export async function POST(req: Request) {
  const denied = await requireOwner();
  if (denied) return denied;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "validation" }, { status: 400 });
  const photo = await prisma.dailyPhoto.create({ data: { url: parsed.data.url, caption: cleanCaption(parsed.data.caption) } });
  return NextResponse.json(photo, { status: 201 });
}
