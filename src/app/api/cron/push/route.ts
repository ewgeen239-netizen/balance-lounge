import { NextResponse } from "next/server";
import { isCronCall } from "@/lib/cronAuth";
import { runDailyPush } from "@/lib/push";

export const dynamic = "force-dynamic";

// Daily at 15:00 UTC (17:00 summer / 16:00 winter in Szczecin), see vercel.json:
// sends anything left in the change queue, the automatic invitation on the
// chosen weekdays, and removes subscriptions that have been dead for a year.
// Same auth as the other cron: CRON_SECRET only (src/lib/cronAuth.ts).
export async function GET(req: Request) {
  if (!isCronCall(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, ...(await runDailyPush()) });
}
