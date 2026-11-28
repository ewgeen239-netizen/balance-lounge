import "server-only";
import { createHash } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

// Sessions are signed JWTs in HttpOnly cookies (Secure in production,
// SameSite=Lax; state-changing API calls are also origin-checked in
// src/middleware.ts). A missing AUTH_SECRET in production is a hard error:
// a guessable fallback would let anyone forge an admin session.
let warnedShort = false;
function authSecret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set.");
    return new TextEncoder().encode("dev-only-secret-not-for-production-use");
  }
  if (s.length < 32 && !warnedShort) {
    warnedShort = true;
    console.warn("[auth] AUTH_SECRET is shorter than 32 characters — replace it with a longer random value.");
  }
  return new TextEncoder().encode(s);
}

export const GUEST_COOKIE = "balance_guest";
export const ADMIN_COOKIE = "balance_admin";
const GUEST_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const ADMIN_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

// bcrypt cost for new hashes. Older hashes (cost 10) still verify and are
// upgraded on the next successful sign-in (see needsRehash).
const BCRYPT_COST = 12;

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, BCRYPT_COST);
}
export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}
export function needsRehash(hash: string): boolean {
  try {
    return bcrypt.getRounds(hash) < BCRYPT_COST;
  } catch {
    return false;
  }
}

// Compared against when the user doesn't exist, so a wrong username takes as
// long as a wrong password and can't be told apart by timing.
let dummyHash: Promise<string> | null = null;
export async function burnPasswordCheck(pw: string): Promise<void> {
  dummyHash ??= bcrypt.hash("no-such-user", BCRYPT_COST);
  await bcrypt.compare(pw, await dummyHash).catch(() => false);
}

type AdminRole = "owner" | "staff";
type SessionPayload = { sub: string; role: "guest" | "admin"; name?: string; adminRole?: AdminRole; pv?: string };

async function sign(payload: SessionPayload, maxAge: number): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(authSecret());
}

async function verify(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, authSecret(), { algorithms: ["HS256"] });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

function cookieOpts(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

// ---- Guest session ----
export async function createGuestSession(guestId: number, name: string) {
  const token = await sign({ sub: String(guestId), role: "guest", name }, GUEST_MAX_AGE);
  cookies().set(GUEST_COOKIE, token, cookieOpts(GUEST_MAX_AGE));
}
export async function getGuestSession(): Promise<SessionPayload | null> {
  const token = cookies().get(GUEST_COOKIE)?.value;
  if (!token) return null;
  const p = await verify(token);
  return p?.role === "guest" ? p : null;
}
export function clearGuestSession() {
  cookies().delete(GUEST_COOKIE);
}

// ---- Admin session ----

/**
 * Fingerprint of the admin's credentials carried in the session. Changing the
 * password or switching two-factor sign-in on/off changes it, which signs out
 * every other device at once.
 */
const credentialStamp = (a: { passwordHash: string; totpSecret: string }) =>
  createHash("sha256").update(`${a.passwordHash}|${a.totpSecret}`).digest("base64url").slice(0, 22);

export async function createAdminSession(admin: { id: number; username: string; role: string; passwordHash: string; totpSecret: string }) {
  const adminRole: AdminRole = admin.role === "staff" ? "staff" : "owner";
  const token = await sign({ sub: String(admin.id), role: "admin", name: admin.username, adminRole, pv: credentialStamp(admin) }, ADMIN_MAX_AGE);
  cookies().set(ADMIN_COOKIE, token, cookieOpts(ADMIN_MAX_AGE));
}

/**
 * The signed-in admin, re-checked against the database on every call: a deleted
 * account, a changed role or a changed password takes effect immediately
 * instead of when the cookie expires.
 */
export async function getAdminSession(): Promise<SessionPayload | null> {
  const token = cookies().get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const p = await verify(token);
  if (p?.role !== "admin" || !/^\d+$/.test(p.sub)) return null;
  const admin = await prisma.adminUser.findUnique({ where: { id: Number(p.sub) } });
  if (!admin || p.pv !== credentialStamp(admin)) return null;
  return { ...p, name: admin.username, adminRole: admin.role === "staff" ? "staff" : "owner" };
}
export function isOwner(session: SessionPayload | null): boolean {
  return session?.role === "admin" && (session.adminRole ?? "owner") === "owner";
}
export function clearAdminSession() {
  cookies().delete(ADMIN_COOKIE);
}
