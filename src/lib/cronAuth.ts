import "server-only";
import { timingSafeEqual } from "crypto";

/**
 * Cron endpoints accept only `Authorization: Bearer <CRON_SECRET>`, which
 * Vercel sends on its scheduled calls when CRON_SECRET is set. The
 * x-vercel-cron header is not trusted: any client can send it.
 */
export function isCronCall(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron] CRON_SECRET is not set — scheduled jobs are refused until it is.");
    return false;
  }
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}
