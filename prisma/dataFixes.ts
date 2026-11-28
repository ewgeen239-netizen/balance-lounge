import type { PrismaClient } from "@prisma/client";

// One-time changes to live data, applied during the build (prisma/ensureSeed.ts).
// Each runs once per database, recorded in AppMigration, so later edits in the
// admin panel are never overwritten by a redeploy.
const FIXES: { key: string; run: (prisma: PrismaClient) => Promise<void> }[] = [
  {
    // Owner, 2026-11-28: new Instagram, the bar's address as on Google Maps,
    // and no WhatsApp / Telegram links on the site.
    key: "2026-11-28-contacts",
    run: async (prisma) => {
      await prisma.bar.updateMany({
        data: {
          instagram: "https://www.instagram.com/balance.lounge.bar",
          address: "Księcia Bogusława X 1, 70-440 Szczecin",
          // The Google Maps pin of "BALANCE Coctails & Shisha".
          lat: 53.4307271,
          lng: 14.5445459,
          whatsapp: "",
          telegram: "",
        },
      });
    },
  },
];

export async function applyDataFixes(prisma: PrismaClient): Promise<void> {
  const done = new Set((await prisma.appMigration.findMany({ select: { key: true } })).map((m) => m.key));
  for (const fix of FIXES) {
    if (done.has(fix.key)) continue;
    await fix.run(prisma);
    await prisma.appMigration.create({ data: { key: fix.key } });
    console.log(`↳ data fix applied: ${fix.key}`);
  }
}
