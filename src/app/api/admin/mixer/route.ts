import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/adminGuard";
import { getMixerSettings, sanitizeMixer } from "@/lib/mixerConfig";
import { DEFAULT_MIXER } from "@/content/shishaFlavors";

export const dynamic = "force-dynamic";

/** Settings for the admin "Smaki shishy" tab, plus the defaults for "restore". */
export async function GET() {
  const denied = await requireOwner();
  if (denied) return denied;
  return NextResponse.json({ settings: await getMixerSettings(), defaults: DEFAULT_MIXER });
}

/** Save the whole settings object; invalid parts fall back to the defaults. */
export async function PUT(req: Request) {
  const denied = await requireOwner();
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "validation" }, { status: 400 });
  const settings = sanitizeMixer(body);
  const data = JSON.stringify(settings);
  await prisma.mixerConfig.upsert({ where: { id: 1 }, create: { id: 1, data }, update: { data } });
  return NextResponse.json({ settings });
}
