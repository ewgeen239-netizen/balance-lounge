import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword, createGuestSession, burnPasswordCheck, needsRehash, hashPassword } from "@/lib/auth";
import { clientIp, hit } from "@/lib/rateLimit";

const schema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "validation" }, { status: 400 });
  const { email, password } = parsed.data;

  // 10 tries per 15 min from one address, 20 per hour on one account.
  const [ipOk, userOk] = await Promise.all([hit("guest-login-ip", clientIp(req), 10, 900), hit("guest-login-user", email.toLowerCase(), 20, 3600)]);
  if (!ipOk || !userOk) return NextResponse.json({ error: "too_many_requests" }, { status: 429, headers: { "Retry-After": "900" } });

  const guest = await prisma.guestUser.findUnique({ where: { email } });
  if (!guest) {
    await burnPasswordCheck(password);
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }
  if (!(await verifyPassword(password, guest.passwordHash))) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }
  if (needsRehash(guest.passwordHash)) {
    await prisma.guestUser.update({ where: { id: guest.id }, data: { passwordHash: await hashPassword(password) } });
  }

  await createGuestSession(guest.id, guest.name || guest.email || "");
  return NextResponse.json({ ok: true, name: guest.name, email: guest.email });
}
