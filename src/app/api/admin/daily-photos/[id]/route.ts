import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/adminGuard";
import { MAX_CAPTION, cleanCaption } from "@/lib/dailyPhoto";

const patch = z.object({
  hidden: z.boolean().optional(),
  caption: z.string().max(MAX_CAPTION).optional(),
});

const idOf = (raw: string) => (/^\d{1,10}$/.test(raw) ? Number(raw) : null);

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await requireOwner();
  if (denied) return denied;
  const id = idOf(params.id);
  const parsed = patch.safeParse(await req.json().catch(() => null));
  if (!id || !parsed.success) return NextResponse.json({ error: "validation" }, { status: 400 });
  const data = {
    ...(parsed.data.hidden !== undefined ? { hidden: parsed.data.hidden } : {}),
    ...(parsed.data.caption !== undefined ? { caption: cleanCaption(parsed.data.caption) } : {}),
  };
  const res = await prisma.dailyPhoto.updateMany({ where: { id }, data });
  if (!res.count) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const denied = await requireOwner();
  if (denied) return denied;
  const id = idOf(params.id);
  if (!id) return NextResponse.json({ error: "validation" }, { status: 400 });
  await prisma.dailyPhoto.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
