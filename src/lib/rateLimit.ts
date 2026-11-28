import "server-only";
import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Fixed-window limits for sign-in, sign-up and public forms, kept in the
// database so they hold across serverless instances. Keys contain a salted
// hash of the client IP, never the address itself.

export function clientIp(req: Request): string {
  // On Vercel these headers are set by the platform from the real connection.
  const h = req.headers;
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

const hashed = (v: string) =>
  createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}|${v}`).digest("base64url").slice(0, 24);

/**
 * Counts one hit for `bucket` + `subject` and says whether it is still within
 * `limit` hits per `windowSec`. Fails open if the database can't be reached, so
 * an outage of the counter never locks staff out.
 */
export async function hit(bucket: string, subject: string, limit: number, windowSec: number): Promise<boolean> {
  const key = `${bucket}:${hashed(subject)}`;
  const resetAt = new Date(Date.now() + windowSec * 1000);
  try {
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."resetAt" < NOW() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < NOW() THEN ${resetAt} ELSE "RateLimit"."resetAt" END
      RETURNING "count"`;
    // Now and then, drop windows that ended long ago.
    if (Math.random() < 0.02) await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 86_400_000) } } });
    return Number(rows[0]?.count ?? 0) <= limit;
  } catch (err) {
    console.error("[rateLimit] counter unavailable:", (err as Error).message);
    return true;
  }
}

/** Per-IP limit for a route: null when allowed, else a ready 429 response. */
export async function limitByIp(req: Request, bucket: string, limit: number, windowSec: number): Promise<NextResponse | null> {
  if (await hit(bucket, clientIp(req), limit, windowSec)) return null;
  return NextResponse.json({ error: "too_many_requests" }, { status: 429, headers: { "Retry-After": String(windowSec) } });
}
