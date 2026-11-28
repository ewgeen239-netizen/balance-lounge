import { NextResponse } from "next/server";
import { isCronCall } from "@/lib/cronAuth";
import { purgeOldReservations, KEEP_HOURS_AFTER_CLOSING } from "@/lib/reservationCleanup";

export const dynamic = "force-dynamic";

// Daily cleanup of finished bookings (see vercel.json → crons), called by
// Vercel with CRON_SECRET (see src/lib/cronAuth.ts).
export async function GET(req: Request) {
  if (!isCronCall(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const deleted = await purgeOldReservations();
  return NextResponse.json({ ok: true, deleted, keepHoursAfterClosing: KEEP_HOURS_AFTER_CLOSING });
}
