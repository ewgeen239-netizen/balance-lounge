import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createAdminSession, getAdminSession, verifyPassword } from "@/lib/auth";
import { hit } from "@/lib/rateLimit";
import { newTotpSecret, totpUri, verifyTotp } from "@/lib/totp";

export const dynamic = "force-dynamic";

// Two-factor sign-in for the signed-in admin:
//   GET                                   → { enabled }
//   POST { action: "start" }              → new secret to add to the authenticator app
//   POST { action: "confirm", code }      → first code from the app switches it on
//   POST { action: "disable", password, code } → switches it off
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("confirm"), code: z.string().max(10) }),
  z.object({ action: z.literal("disable"), password: z.string().min(1).max(200), code: z.string().max(10) }),
]);

async function currentAdmin() {
  const s = await getAdminSession();
  return s ? prisma.adminUser.findUnique({ where: { id: Number(s.sub) } }) : null;
}

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ enabled: !!admin.totpSecret });
}

export async function POST(req: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!(await hit("admin-2fa", String(admin.id), 15, 900))) return NextResponse.json({ error: "too_many_requests" }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "validation" }, { status: 400 });
  const b = parsed.data;

  if (b.action === "start") {
    if (admin.totpSecret) return NextResponse.json({ error: "already_enabled" }, { status: 409 });
    const secret = newTotpSecret();
    await prisma.adminUser.update({ where: { id: admin.id }, data: { totpPending: secret } });
    return NextResponse.json({ secret, uri: totpUri(secret, admin.username) });
  }

  if (b.action === "confirm") {
    if (!admin.totpPending || !verifyTotp(admin.totpPending, b.code)) return NextResponse.json({ error: "totp_invalid" }, { status: 400 });
    const updated = await prisma.adminUser.update({ where: { id: admin.id }, data: { totpSecret: admin.totpPending, totpPending: "" } });
    await createAdminSession(updated); // other devices now have to sign in with a code
    return NextResponse.json({ ok: true, enabled: true });
  }

  if (!admin.totpSecret) return NextResponse.json({ ok: true, enabled: false });
  if (!(await verifyPassword(b.password, admin.passwordHash)) || !verifyTotp(admin.totpSecret, b.code)) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }
  const updated = await prisma.adminUser.update({ where: { id: admin.id }, data: { totpSecret: "", totpPending: "" } });
  await createAdminSession(updated);
  return NextResponse.json({ ok: true, enabled: false });
}
