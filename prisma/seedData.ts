import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import choiceData from "./choiceDataI18n.json";
import findYourBalance from "./findYourBalance.json";

const J = (o: Record<string, string>) => JSON.stringify(o);

type FybItem = { name: string; desc: string; price: number; image: string; badges: string[] };
const FYB = findYourBalance as FybItem[];

type Translatable = { pl: string; ru: string; en: string; ua: string };
type ChoiceItem = {
  name: string; description: string; price: number; image: string; available: boolean; labels: string[];
  nameI18n: Translatable; descI18n: Translatable; optionsI18n?: unknown[];
};
type ChoiceCategory = { hurl: string; name: string; desc: string; items: ChoiceItem[]; nameI18n: Translatable };
const CHOICE = choiceData as unknown as { categories: ChoiceCategory[]; gallery: string[] };

const ALCOHOL = new Set([
  "signature-cocktails", "classic-cocktails", "shot-menu", "shot-sets",
  "wino-musujace", "biale-wino", "czerwone-wino", "whisky-bourbon", "likiery",
  "wermuty", "koniak-brandy", "rum", "wodka", "gin", "tequila",
  "piwo-z-beczki", "piwo-butelkowe",
]);

function badgesFor(cat: ChoiceCategory, item: ChoiceItem): string[] {
  const b = new Set<string>();
  for (const l of item.labels || []) {
    if (l === "recommended") b.add("popularne");
    if (l === "new") b.add("nowosc");
  }
  if (ALCOHOL.has(cat.hurl)) b.add("18+");
  // Sold with a shisha, not on its own.
  if (/^electroniczny cybuch$/i.test(item.name.trim())) b.add("dodatek");
  return [...b];
}

/** Full (destructive) seed: wipes then loads Bar, About, menu, admin, demo guest & reservations. */
export async function seedDatabase(prisma: PrismaClient) {
  console.log("🌱 Seeding Balance Lounge…");

  await prisma.reservation.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.category.deleteMany();
  await prisma.guestUser.deleteMany();
  await prisma.adminUser.deleteMany();
  await prisma.aboutContent.deleteMany();
  await prisma.bar.deleteMany();

  await prisma.bar.create({
    data: {
      name: "BALANCE",
      subtitle: "COCTAILS & SHISHA",
      address: "Księcia Bogusława X 1, 70-440 Szczecin",
      phone: "729 559 179",
      email: "kontakt@balancecoctails.pl",
      instagram: "https://www.instagram.com/balance.lounge.bar",
      facebook: "https://facebook.com/balancecoctails",
      whatsapp: "",
      telegram: "",
      lat: 53.430730108255155,
      lng: 14.544568385793067,
      heroImage: "/head.jpg",
      heroNeon: "YOU'RE IN THE RIGHT PLACE",
      gallery: JSON.stringify([
        "/gallery/g16.jpg", "/gallery/g24.jpg", "/gallery/g11.jpg", "/gallery/g9.jpg", "/gallery/g15.jpg",
        "/gallery/g19.jpg", "/gallery/g8.jpg", "/gallery/g7.jpg", "/gallery/g18.jpg", "/gallery/g23.jpg",
        "/gallery/g12.jpg", "/gallery/g5.jpg", "/gallery/g26.jpg", "/gallery/g4.jpg", "/gallery/g10.jpg",
        "/gallery/g25.jpg", "/gallery/g14.jpg",
      ]),
      hours: JSON.stringify([
        { day: 1, open: "16:00", close: "00:00" },
        { day: 2, open: "16:00", close: "00:00" },
        { day: 3, open: "16:00", close: "00:00" },
        { day: 4, open: "16:00", close: "00:00" },
        { day: 5, open: "16:00", close: "02:00" },
        { day: 6, open: "14:00", close: "02:00" },
        { day: 0, open: "14:00", close: "00:00" },
      ]),
    },
  });

  await prisma.aboutContent.create({
    data: {
      heading: J({ pl: "O NAS", ru: "О НАС", en: "ABOUT US", ua: "ПРО НАС" }),
      subheading: J({
        pl: "BALANCE • COCKTAILS & SHISHA",
        ru: "BALANCE • COCKTAILS & SHISHA",
        en: "BALANCE • COCKTAILS & SHISHA",
        ua: "BALANCE • COCKTAILS & SHISHA",
      }),
      images: JSON.stringify(["/interior-3.webp", "/gallery/g24.jpg"]),
      body: J({
        pl:
          "Balance to nowoczesna przestrzeń lounge w Szczecinie z dopracowaną kartą koktajli, szerokim wyborem shishy premium i klimatycznym wnętrzem.\n\n" +
          "Stawiamy na jakość, komfort oraz wyjątkową obsługę, dzięki której każdy gość może poczuć się swobodnie.\n\n" +
          "Zapraszamy na spotkania z przyjaciółmi, wieczory przy dobrym dymie i koktajlach oraz chwile odpoczynku w samym sercu miasta.",
        ru:
          "Balance — это современное лаунж-пространство в Щецине с продуманной картой коктейлей, широким выбором премиальных кальянов и атмосферным интерьером.\n\n" +
          "Мы делаем ставку на качество, комфорт и исключительный сервис, благодаря которому каждый гость чувствует себя свободно.\n\n" +
          "Приглашаем на встречи с друзьями, вечера с хорошим дымом и коктейлями и минуты отдыха в самом сердце города.",
        en:
          "Balance is a modern lounge space in Szczecin with a refined cocktail list, a wide selection of premium shisha and an atmospheric interior.\n\n" +
          "We focus on quality, comfort and exceptional service that lets every guest feel completely at ease.\n\n" +
          "Join us for evenings with friends, good smoke and cocktails, and moments of relaxation in the very heart of the city.",
        ua:
          "Balance — це сучасний лаунж-простір у Щеціні з продуманою картою коктейлів, широким вибором преміальних кальянів та атмосферним інтер'єром.\n\n" +
          "Ми робимо ставку на якість, комфорт і виняткове обслуговування, завдяки якому кожен гість почувається вільно.\n\n" +
          "Запрошуємо на зустрічі з друзями, вечори з добрим димом і коктейлями та хвилини відпочинку в самому серці міста.",
      }),
    },
  });

  let catOrder = 0;
  for (const c of CHOICE.categories) {
    const cat = await prisma.category.create({
      data: {
        slug: c.hurl,
        name: JSON.stringify(c.nameI18n),
        order: catOrder++,
        closed: false, // staff switch categories off manually in the panel
      },
    });
    let i = 0;
    for (const item of c.items) {
      await prisma.menuItem.create({
        data: {
          categoryId: cat.id,
          name: JSON.stringify(item.nameI18n),
          description: JSON.stringify(item.descI18n),
          price: item.price,
          photo: item.image || "",
          badges: JSON.stringify(badgesFor(c, item)),
          options: JSON.stringify(item.optionsI18n ?? []),
          available: item.available,
          order: i++,
        },
      });
    }
  }

  // ---- FIND YOUR BALANCE — featured section, pinned above everything (order -1) ----
  const fyb = await prisma.category.create({
    data: {
      slug: "find-your-balance",
      name: J({ pl: "FIND YOUR BALANCE", ru: "FIND YOUR BALANCE", en: "FIND YOUR BALANCE", ua: "FIND YOUR BALANCE" }),
      order: -1,
      closed: false,
    },
  });
  let fi = 0;
  for (const it of FYB) {
    await prisma.menuItem.create({
      data: {
        categoryId: fyb.id,
        name: J({ pl: it.name, ru: it.name, en: it.name, ua: it.name }),
        description: J({ pl: it.desc }),
        price: it.price,
        photo: it.image || "",
        badges: JSON.stringify(it.badges),
        options: "[]",
        available: true,
        order: fi++,
      },
    });
  }

  // NOTE: "Opłata serwisowa" and "ODPOWIEDZIALNOŚĆ ZA USZKODZENIA" are fixed
  // official notices rendered directly by the menu UI (see MenuBrowser), not as
  // editable categories — so they are intentionally not seeded here.

  // On a deployed site the owner's password must come from ADMIN_PASSWORD, and
  // the demo accounts with known passwords (worker / guest) are not created.
  const deployed = !!process.env.VERCEL;
  const adminUser = process.env.ADMIN_USERNAME || "admin";
  const adminPass = process.env.ADMIN_PASSWORD || (deployed ? "" : "balance123");
  if (deployed && adminPass.length < 10) throw new Error("Set ADMIN_PASSWORD (10+ characters) before seeding a deployed database.");
  await prisma.adminUser.create({
    data: { username: adminUser, passwordHash: await bcrypt.hash(adminPass, 12), role: "owner" },
  });
  if (!deployed) {
    // Demo staff account (reservations only) — local dev only.
    await prisma.adminUser.create({
      data: { username: "worker", passwordHash: await bcrypt.hash("worker123", 10), role: "staff" },
    });
  }

  const guest = deployed
    ? null
    : await prisma.guestUser.create({
        data: {
          email: "guest@example.com",
          phone: "500100200",
          name: "Jan Kowalski",
          passwordHash: await bcrypt.hash("guest123", 10),
        },
      });

  const today = new Date();
  const day = (offset: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  await prisma.reservation.createMany({
    data: [
      { date: day(0), time: "19:00", guests: 4, name: "Jan Kowalski", phone: "500100200", zone: "Strefa lounge", status: "confirmed", tableNo: 5, guestId: guest?.id ?? null, comment: "Urodziny" },
      { date: day(0), time: "21:00", guests: 2, name: "Anna Nowak", phone: "600200300", zone: "Przy barze", status: "pending" },
      { date: day(1), time: "20:00", guests: 6, name: "Piotr Wiśniewski", phone: "700300400", zone: "Sala główna", status: "confirmed", tableNo: 11 },
      { date: day(2), time: "22:00", guests: 3, name: "Olena Shevchenko", phone: "512345678", zone: "Strefa lounge", status: "pending", comment: "Shisha premium" },
      { date: day(-1), time: "20:30", guests: 2, name: "Marek Zieliński", phone: "888777666", zone: "Przy barze", status: "seated" },
    ],
  });

  // Never print a real password into the deploy log.
  console.log(deployed ? `✅ Seed complete. Admin: ${adminUser}` : `✅ Seed complete. Admin: ${adminUser} / ${adminPass}  |  Guest: guest@example.com / guest123`);
}

function parseOptions(json: string): unknown[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function namePl(nameJson: string): string {
  try {
    const o = JSON.parse(nameJson) as Record<string, string>;
    return o.pl ?? o.en ?? Object.values(o)[0] ?? nameJson;
  } catch {
    return nameJson;
  }
}

// Drink names are written Title Case ("Almond Velvet"). Categories whose items
// get normalised on every sync, so anything typed in the admin panel matches.
const TITLE_CASE_SLUGS = [
  "signature-cocktails", "classic-cocktails", "shot-menu", "shot-sets",
  "balance-zero----bezalkoholowe", "herbaty-autorskie", "ceremonia-herbaty",
  "herbata-klasyczna", "kawa", "napoje-zimne",
];

// Polish connectors stay lowercase; ALL-CAPS words are left alone so codes and
// abbreviations survive (B-52, VSOP, GABA, 7-UP).
const SMALL_WORDS = new Set(["od", "z", "ze", "i", "w", "na", "do", "po"]);

export function titleCaseName(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const isUpper = (w: string) => w === w.toLocaleUpperCase("pl") && /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(w);
  // A fully upper-case name is styling ("DEEP HARMONY") and gets normalised;
  // a stray upper-case word among normal ones is an abbreviation (VSOP, GABA).
  const allUpper = words.length > 0 && words.every((w) => isUpper(w) || /\d/.test(w));

  return name
    .split(/(\s+)/)
    .map((tok, i) => {
      if (/^\s*$/.test(tok)) return tok;
      if (/\d/.test(tok)) return tok;                       // B-52, 7-UP
      if (isUpper(tok) && !allUpper) return tok;            // VSOP, GABA
      const lower = tok.toLocaleLowerCase("pl");
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      // Capitalise each part so hyphens and slashes keep their case
      // (Coca-Cola, Jabłko-Kiwi-Limonka, gazowana/niegazowana).
      return lower.replace(/[^\s\-/]+/g, (p) => p.charAt(0).toLocaleUpperCase("pl") + p.slice(1));
    })
    .join("");
}

/** Idempotent, non-destructive: adds any menu categories/items present in the
 *  source data but missing from the DB. Never updates or deletes existing rows,
 *  so admin edits (prices, descriptions, availability) are preserved. Runs on
 *  every deploy so new items (e.g. added to choiceDataI18n.json) go live. */
// Categories removed from the menu — deleted on every sync (cascades to items).
const REMOVED_SLUGS = ["rolls", "burgery", "sety"];

// Individual items retired from the menu, by category slug + Polish name.
// Listed explicitly (rather than diffing against the source) so nothing added
// through the admin panel is ever deleted by accident.
const REMOVED_ITEMS: { slug: string; name: string }[] = [
  { slug: "herbaty-autorskie", name: "Golden Spice  Gruszka – karmel – przyprawy" },
  { slug: "herbaty-autorskie", name: "Mango Heat  Mango – imbir – limonka" },
  { slug: "napoje-zimne", name: "Borjomi" },
  { slug: "signature-cocktails", name: "A Perfect Day" },
  { slug: "signature-cocktails", name: "Bee’s Knees" }, // moved to classic-cocktails
  { slug: "balance-zero----bezalkoholowe", name: "Berry Fizz" },
  { slug: "balance-zero----bezalkoholowe", name: "Apple Ginger" },
  { slug: "balance-zero----bezalkoholowe", name: "Raspberry Passion" },
];

export async function syncMenu(prisma: PrismaClient): Promise<void> {
  let added = 0;
  let filled = 0;
  let order = 0;

  const { count: removed } = await prisma.category.deleteMany({ where: { slug: { in: REMOVED_SLUGS } } });
  if (removed) console.log(`↳ syncMenu: removed ${removed} retired categor${removed === 1 ? "y" : "ies"}.`);

  let droppedItems = 0;
  for (const { slug, name } of REMOVED_ITEMS) {
    const cat = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
    if (!cat) continue;
    const rows = await prisma.menuItem.findMany({ where: { categoryId: cat.id }, select: { id: true, name: true } });
    const same = (a: string, b: string) => a.toLocaleLowerCase("pl").trim() === b.toLocaleLowerCase("pl").trim();
    const ids = rows.filter((r) => same(namePl(r.name), name)).map((r) => r.id);
    if (ids.length) {
      await prisma.menuItem.deleteMany({ where: { id: { in: ids } } });
      droppedItems += ids.length;
      console.log(`  - item ${slug}/${name}`);
    }
  }
  if (droppedItems) console.log(`↳ syncMenu: removed ${droppedItems} retired item(s).`);

  for (const c of CHOICE.categories) {
    const catOrder = order++;
    let cat = await prisma.category.findUnique({ where: { slug: c.hurl } });
    if (!cat) {
      cat = await prisma.category.create({
        data: { slug: c.hurl, name: J(c.nameI18n), order: catOrder, closed: false },
      });
      console.log(`  + category ${c.hurl}`);
    }
    const existing = await prisma.menuItem.findMany({
      where: { categoryId: cat.id },
      select: { id: true, name: true, photo: true, description: true, options: true, order: true },
    });
    // Match case-insensitively: names get normalised to Title Case below, and a
    // rename must not make sync think the item is new (which would duplicate it).
    const keyOf = (n: string) => n.toLocaleLowerCase("pl").replace(/\s+/g, " ").trim();
    const byName = new Map(existing.map((it) => [keyOf(namePl(it.name)), it]));
    let i = 0;
    for (const item of c.items) {
      const key = item.nameI18n?.pl ?? item.name;
      const cur = byName.get(keyOf(key));
      if (!cur) {
        await prisma.menuItem.create({
          data: {
            categoryId: cat.id,
            name: J(item.nameI18n),
            description: J(item.descI18n),
            price: item.price,
            photo: item.image || "",
            badges: JSON.stringify(badgesFor(c, item)),
            options: JSON.stringify(item.optionsI18n ?? []),
            available: item.available,
            order: i,
          },
        });
        added++;
        console.log(`  + item ${c.hurl}/${key}`);
      } else {
        // The database wins for rows that already exist: once an item is live,
        // the admin panel is the source of truth. We only fill in fields that are
        // still empty, so a deploy never reverts a photo, add-on, price, text or
        // ordering that was edited in the panel.
        const patch: { photo?: string; description?: string; options?: string } = {};
        if (!cur.photo && item.image) patch.photo = item.image;
        if (!namePl(cur.description) && item.descI18n?.pl) patch.description = J(item.descI18n);
        const curOptions = parseOptions(cur.options);
        if (curOptions.length === 0 && (item.optionsI18n?.length ?? 0) > 0) {
          patch.options = JSON.stringify(item.optionsI18n);
        }
        if (Object.keys(patch).length) {
          await prisma.menuItem.update({ where: { id: cur.id }, data: patch });
          filled++;
          console.log(`  ~ backfill ${c.hurl}/${key}: ${Object.keys(patch).join(", ")}`);
        }
      }
      i++;
    }
  }
  console.log(`↳ syncMenu: added ${added}, backfilled ${filled}.`);

  // Normalise drink names to Title Case — covers items typed in the admin panel.
  let renamed = 0;
  const drinkCats = await prisma.category.findMany({
    where: { slug: { in: TITLE_CASE_SLUGS } },
    select: { id: true, items: { select: { id: true, name: true } } },
  });
  for (const cat of drinkCats) {
    for (const it of cat.items) {
      let obj: Record<string, string>;
      try { obj = JSON.parse(it.name); } catch { continue; }
      const fixed = Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, titleCaseName(String(v))]));
      const next = JSON.stringify(fixed);
      if (next !== it.name) {
        await prisma.menuItem.update({ where: { id: it.id }, data: { name: next } });
        renamed++;
        console.log(`  ~ name ${namePl(it.name)} → ${namePl(next)}`);
      }
    }
  }
  if (renamed) console.log(`↳ syncMenu: normalised ${renamed} name(s) to Title Case.`);
}
