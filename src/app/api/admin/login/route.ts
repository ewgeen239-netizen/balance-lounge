import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword, createAdminSession, burnPasswordCheck, needsRehash, hashPassword } from "@/lib/auth";
import { clientIp, hit } from "@/lib/rateLimit";
import { verifyTotp } from "@/lib/totp";

const schema = z.object({
  username: z.string().min(1).max(80),
  password: z.string().min(1).max(200),
  code: z.string().max(10).optional(),
});

const tooMany = () => NextResponse.json({ error: "too_many_requests" }, { status: 429, headers: { "Retry-After": "900" } });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "validation" }, { status: 400 });
  const { username, password, code } = parsed.data;

  // 10 tries per 15 min from one address, 20 per hour on one account.
  const [ipOk, userOk] = await Promise.all([
    hit("admin-login-ip", clientIp(req), 10, 900),
    hit("admin-login-user", username.toLowerCase(), 20, 3600),
  ]);
  if (!ipOk || !userOk) return tooMany();

  const admin = await prisma.adminUser.findUnique({ where: { username } });
  if (!admin) {
    await burnPasswordCheck(password);
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }
  if (!(await verifyPassword(password, admin.passwordHash))) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }

  // Two-factor sign-in: the password was right, now the authenticator code.
  if (admin.totpSecret) {
    if (!code) return NextResponse.json({ error: "totp_required" }, { status: 401 });
    if (!verifyTotp(admin.totpSecret, code)) return NextResponse.json({ error: "totp_invalid" }, { status: 401 });
  }

  // Old cost-10 hashes are upgraded while the plain password is at hand.
  const current = needsRehash(admin.passwordHash)
    ? await prisma.adminUser.update({ where: { id: admin.id }, data: { passwordHash: await hashPassword(password) } })
    : admin;

  await createAdminSession(current);
  return NextResponse.json({ ok: true, role: current.role });
}
