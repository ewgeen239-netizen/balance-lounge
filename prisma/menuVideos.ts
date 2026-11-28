import type { PrismaClient } from "@prisma/client";

// Reels clips for menu items that have an exact stock match on Pexels (free
// Pexels licence, no attribution required — source ids kept for reference).
// Files live in public/menu-video, re-encoded to 720p, muted, ≤12 s. Items not
// listed keep their animated 3D photo. Applied on every build, but only to
// items whose video is still empty, so a clip set in the admin panel wins.
const VIDEOS: { slug: string; name: string; file: string; pexels: number }[] = [
  { slug: "find-your-balance", name: "MOJITO", file: "mojito-fyb", pexels: 5230365 },
  { slug: "classic-cocktails", name: "Whiskey Sour", file: "whiskey-sour", pexels: 7593133 },
  { slug: "classic-cocktails", name: "Aperol Spritz", file: "aperol-spritz", pexels: 8944442 },
  { slug: "classic-cocktails", name: "Mojito", file: "mojito", pexels: 5501747 },
  { slug: "classic-cocktails", name: "Piña Colada", file: "pina-colada", pexels: 8945254 },
  { slug: "balance-zero----bezalkoholowe", name: "Piña Colada Zero", file: "pina-colada", pexels: 8945254 },
  { slug: "balance-zero----bezalkoholowe", name: "Mojito Zero", file: "mojito-zero", pexels: 5501754 },
  { slug: "likiery", name: "Absinth", file: "absinth", pexels: 7628879 },
  { slug: "piwo-butelkowe", name: "Heineken 0,0%", file: "heineken-0", pexels: 3504468 },
  { slug: "napoje-zimne", name: "Coca-Cola", file: "coca-cola", pexels: 4114185 },
  { slug: "napoje-zimne", name: "Woda gazowana/niegazowana", file: "woda", pexels: 7251794 },
  { slug: "napoje-zimne", name: "Sok", file: "sok", pexels: 8676941 },
  { slug: "kawa", name: "Espresso", file: "espresso", pexels: 32054118 },
  { slug: "kawa", name: "Cappuccino", file: "cappuccino", pexels: 40341958 },
  { slug: "kawa", name: "Latte", file: "latte", pexels: 38694343 },
  { slug: "kawa", name: "Flat White", file: "flat-white", pexels: 40341922 },
  { slug: "herbata-klasyczna", name: "Czarna", file: "czarna", pexels: 27517087 },
  { slug: "herbata-klasyczna", name: "Zielona", file: "zielona", pexels: 7362015 },
  { slug: "herbata-klasyczna", name: "Herbata owocowa", file: "herbata-owocowa", pexels: 5742225 },
];

const plName = (json: string) => {
  try {
    return String(JSON.parse(json).pl ?? "").trim();
  } catch {
    return json.trim();
  }
};

export async function applyMenuVideos(prisma: PrismaClient): Promise<void> {
  const cats = await prisma.category.findMany({
    where: { slug: { in: [...new Set(VIDEOS.map((v) => v.slug))] } },
    include: { items: { select: { id: true, name: true, video: true } } },
  });
  let set = 0;
  for (const v of VIDEOS) {
    const item = cats.find((c) => c.slug === v.slug)?.items.find((i) => plName(i.name).toLowerCase() === v.name.toLowerCase());
    if (!item || item.video) continue;
    await prisma.menuItem.update({ where: { id: item.id }, data: { video: `/menu-video/${v.file}.mp4` } });
    set++;
  }
  if (set) console.log(`↳ applyMenuVideos: ${set} Reels clip(s) set.`);
}
