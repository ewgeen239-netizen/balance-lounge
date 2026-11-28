import type { Metadata } from "next";
import { getMenu } from "@/lib/data";
import { parseJSON } from "@/lib/utils";
import { STRENGTHS, type StrengthId } from "@/content/shishaFlavors";
import { BalansSmaku } from "@/components/mixer/BalansSmaku";
import { getMixerSettings } from "@/lib/mixerConfig";
import { notFound } from "next/navigation";
import { FEATURES } from "@/lib/features";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Balans smaku — dobierz mix shishy · BALANCE",
  description: "Opisz wieczór albo wskaż smak na kompasie — dobierzemy trzy miksy z ponad 200 smaków tytoniu w BALANCE Cocktails & Shisha w Szczecinie.",
};

export default async function MixFinderPage() {
  // Hidden from the site for now (see src/lib/features.ts).
  if (!FEATURES.mixer) notFound();
  // Prices of the shisha strengths, matched by the item names in the admin menu.
  const [categories, cfg] = await Promise.all([getMenu(), getMixerSettings()]);
  const shisha = categories.find((c) => c.slug === "shisha");
  const prices: Partial<Record<StrengthId, number>> = {};
  for (const item of shisha?.items ?? []) {
    const name = (parseJSON<{ pl?: string }>(item.name, {}).pl ?? item.name).trim().toLowerCase();
    const s = STRENGTHS.find((x) => x.menuNames.includes(name));
    if (s && item.price > 0 && item.available) prices[s.id] = item.price;
  }
  return (
    <div className="pt-12">
      <BalansSmaku prices={prices} cfg={cfg} />
    </div>
  );
}
