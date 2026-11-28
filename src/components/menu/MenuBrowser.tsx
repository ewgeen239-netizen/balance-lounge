"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { useLang } from "@/components/LangProvider";
import { parseJSON, formatPrice, cn } from "@/lib/utils";
import { ItemModal } from "./ItemModal";
import { buildGroups } from "@/lib/menuGroups";
import { ShishaFlavors } from "./ShishaFlavors";
import { MenuReels, type ReelEntry } from "./MenuReels";
import { FEATURES } from "@/lib/features";

export type MenuItemDTO = {
  id: number;
  name: string;
  description: string;
  price: number;
  photo: string;
  video: string; // optional Reels clip
  available: boolean;
  alwaysOpen: boolean;
  badges: string;
  options: string; // JSON option groups
};
export type CategoryDTO = {
  id: number;
  slug: string;
  name: string;
  closed: boolean;
  items: MenuItemDTO[];
};

const BADGE_STYLE: Record<string, string> = {
  nowosc: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  popularne: "bg-ember/15 text-ember border-ember/30",
  "18+": "bg-neon/15 text-neon border-neon/30",
  dodatek: "bg-sky-500/15 text-sky-200 border-sky-300/30",
};

// Info sections are fixed official/legal notices — rendered separately, not as
// menu cards. Any legacy DB categories with these slugs are hidden from the grid.
const INFO_SLUGS = new Set(["informacje", "odpowiedzialnosc"]);

// Which items stay on sale while their category is closed is set per item in
// the admin panel ("Zawsze dostępne").

// Intro shown under a category heading. Hand-written translations for the main
// languages (switch instantly, no auto-translation); any other language falls
// back to auto-translating the Polish source. Each piece is translated on its
// own, so the layout survives in every language.
export type T = { pl: string; ru?: string; en?: string; de?: string; ua?: string };
type Intro = {
  text: T;
  rule?: T; // headline rule
  condition?: T; // when the price tiers apply
  tiers?: { who: T; price: string }[];
  notes?: T[];
  sign?: T;
};
export const CATEGORY_INTRO: Record<string, Intro> = {
  shisha: {
    text: {
      pl: "Shisha w Balance to chwila relaksu przygotowana przez doświadczonych Shisha Masterów, którzy dbają o idealny balans smaku i temperatury. Optymalny czas sesji to około 50–70 minut. Aby każda sesja zachowała swój najlepszy charakter, obowiązują u nas następujące zasady:",
      ru: "Кальян в Balance — это момент отдыха, который готовят опытные кальянные мастера, следящие за идеальным балансом вкуса и температуры. Оптимальное время сессии — около 50–70 минут. Чтобы каждая сессия сохраняла свой лучший характер, у нас действуют следующие правила:",
      en: "Shisha at Balance is a moment of relaxation prepared by experienced Shisha Masters who take care of the perfect balance of flavour and temperature. The optimal session lasts about 50–70 minutes. To keep every session at its best, the following rules apply:",
      de: "Shisha im Balance ist ein Moment der Entspannung, zubereitet von erfahrenen Shisha-Mastern, die auf die perfekte Balance von Geschmack und Temperatur achten. Die optimale Sessiondauer beträgt etwa 50–70 Minuten. Damit jede Session ihren besten Charakter behält, gelten bei uns folgende Regeln:",
      ua: "Кальян у Balance — це мить відпочинку, яку готують досвідчені кальянні майстри, що дбають про ідеальний баланс смаку й температури. Оптимальний час сесії — близько 50–70 хвилин. Щоб кожна сесія зберігала свій найкращий характер, у нас діють такі правила:",
    },
    rule: {
      pl: "1 szisza — maksymalnie 3 osoby.",
      ru: "1 кальян — максимум 3 человека.",
      en: "1 shisha — maximum 3 people.",
      de: "1 Shisha — maximal 3 Personen.",
      ua: "1 кальян — максимум 3 особи.",
    },
    condition: {
      pl: "Jeżeli grupa chce korzystać z jednej sziszy w większym składzie niż 3 osoby, obowiązuje minimalna wartość zamówienia:",
      ru: "Если группа хочет пользоваться одним кальяном в составе больше 3 человек, действует минимальная сумма заказа:",
      en: "If a group of more than 3 people wants to share one shisha, a minimum order value applies:",
      de: "Möchte eine Gruppe von mehr als 3 Personen eine Shisha teilen, gilt ein Mindestbestellwert:",
      ua: "Якщо група хоче користуватися одним кальяном у складі понад 3 особи, діє мінімальна сума замовлення:",
    },
    tiers: [
      { who: { pl: "4 osoby", ru: "4 человека", en: "4 people", de: "4 Personen", ua: "4 особи" }, price: "250 zł" },
      { who: { pl: "5–6 osób", ru: "5–6 человек", en: "5–6 people", de: "5–6 Personen", ua: "5–6 осіб" }, price: "300 zł" },
      { who: { pl: "7–9 osób", ru: "7–9 человек", en: "7–9 people", de: "7–9 Personen", ua: "7–9 осіб" }, price: "450 zł" },
      { who: { pl: "10+ osób", ru: "10+ человек", en: "10+ people", de: "10+ Personen", ua: "10+ осіб" }, price: "550 zł" },
    ],
    notes: [
      {
        pl: "Minimalna wartość zamówienia dotyczy całej grupy, a nie pojedynczej osoby.",
        ru: "Минимальная сумма заказа относится ко всей группе, а не к каждому человеку отдельно.",
        en: "The minimum order value applies to the whole group, not to each person.",
        de: "Der Mindestbestellwert gilt für die gesamte Gruppe, nicht pro Person.",
        ua: "Мінімальна сума замовлення стосується всієї групи, а не кожної особи окремо.",
      },
      {
        pl: "Jeżeli wartość zamówienia jest niższa od wymaganego minimum, należy uzupełnić zamówienie do wymaganej kwoty.",
        ru: "Если сумма заказа ниже требуемого минимума, заказ нужно дополнить до необходимой суммы.",
        en: "If the order value is below the required minimum, the order must be topped up to that amount.",
        de: "Liegt der Bestellwert unter dem Mindestbetrag, muss die Bestellung bis zu diesem Betrag ergänzt werden.",
        ua: "Якщо сума замовлення нижча за потрібний мінімум, замовлення слід доповнити до необхідної суми.",
      },
      {
        pl: "Zasady obowiązują wszystkich gości.",
        ru: "Правила действуют для всех гостей.",
        en: "These rules apply to all guests.",
        de: "Die Regeln gelten für alle Gäste.",
        ua: "Правила діють для всіх гостей.",
      },
    ],
    sign: { pl: "Zespół Balance", ru: "Команда Balance", en: "The Balance Team", de: "Das Balance-Team", ua: "Команда Balance" },
  },
};

// A big divider rendered ABOVE the category whose slug is the key — separates
// sections of the menu (e.g. drinks → food). Empty for now.
const SUPER_SECTIONS: Record<string, { title: { pl: string }; desc: { pl: string } }> = {};

// Polish source; rendered via tr() so it auto-translates into the active language.
const DAMAGES = {
  title: { pl: "ODPOWIEDZIALNOŚĆ ZA USZKODZENIA" },
  note: { pl: "Gość ponosi odpowiedzialność finansową za powyższe uszkodzenia zgodnie z wyceną lokalu." },
  groups: [
    { area: { pl: "BAR" }, items: [{ pl: "Uszkodzenia szkła (kieliszki, szklanki)" }, { pl: "Uszkodzenia sprzętu barowego" }, { pl: "Uszkodzenia mebli barowych" }] },
    { area: { pl: "SHISHA" }, items: [{ pl: "Uszkodzenia fajki wodnej (kolba, cybuch, wąż)" }, { pl: "Przewrócenie shishy" }] },
    { area: { pl: "WYPOSAŻENIE LOKALU" }, items: [{ pl: "Uszkodzenie stołów, krzeseł i sof" }, { pl: "Uszkodzenie elementów oświetlenia" }, { pl: "Zabrudzenie wymagające specjalistycznego czyszczenia" }] },
  ],
};

const REELS_LABEL: T = { pl: "Wideo-menu", ru: "Видео-меню", en: "Video menu", ua: "Відео-меню", de: "Video-Menü" };

function Badge({ code }: { code: string }) {
  const { t } = useLang();
  const key = code === "18+" ? "badge.18" : `badge.${code}`;
  return (
    <span className={cn("rounded-full border bg-black/60 px-1.5 py-0.5 text-[8.5px] font-semibold uppercase leading-none tracking-wider backdrop-blur-sm sm:text-[10px]", BADGE_STYLE[code] ?? "border-white/20 text-neutral-300")}>
      {t(key)}
    </span>
  );
}

export function MenuBrowser({ categories, mixer }: { categories: CategoryDTO[]; mixer?: { show: boolean; total: number } }) {
  const { t, tr } = useLang();
  // Drop the fixed info notices from the browsable menu; they render as their own
  // plaque (top) and damages section (bottom).
  // Sections render group by group, so the page matches the two-level nav; the
  // order itself comes from the admin panel (Category.order).
  const menuCategories = useMemo(
    () => buildGroups(categories.filter((c) => !INFO_SLUGS.has(c.slug))).flatMap((g) => g.cats),
    [categories]
  );
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<MenuItemDTO | null>(null);
  // Index into `reelEntries` the Reels feed opened at; null = closed.
  const [reelAt, setReelAt] = useState<number | null>(null);
  const [activeSlug, setActiveSlug] = useState<string>(menuCategories[0]?.slug ?? "");

  const tabBarRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const isClickScrolling = useRef(false);

  const q = query.trim().toLowerCase();

  // Filter only when searching; otherwise keep every category so scroll-spy works.
  const visible = useMemo(() => {
    if (!q) return menuCategories;
    return menuCategories
      .map((c) => ({
        ...c,
        items: c.items.filter(
          (it) => tr(it.name).toLowerCase().includes(q) || tr(it.description).toLowerCase().includes(q)
        ),
      }))
      .filter((c) => c.items.length > 0);
  }, [menuCategories, q, tr]);

  // The Reels feed follows the page: same order, same search, and only what can
  // be ordered (items of a closed category stay out unless sold every day).
  const reelEntries = useMemo<ReelEntry[]>(
    () =>
      visible.flatMap((c) =>
        c.items
          .filter((it) => !c.closed || it.alwaysOpen)
          .map((item) => ({ item, catSlug: c.slug, catName: c.name })),
      ),
    [visible],
  );
  // A tile opens the Reels feed at that item; without the video menu, its card.
  const openReel = (id: number) => {
    if (!FEATURES.reels) {
      const item = menuCategories.flatMap((c) => c.items).find((it) => it.id === id);
      if (item) setSelected(item);
      return;
    }
    const i = reelEntries.findIndex((e) => e.item.id === id);
    if (i >= 0) setReelAt(i);
  };

  // Shared links (/menu?item=12) open straight at that item.
  useEffect(() => {
    const id = Number(new URLSearchParams(location.search).get("item"));
    if (id) openReel(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll-spy: highlight the category currently under the sticky bar.
  useEffect(() => {
    if (q) return; // no spy while searching
    let raf = 0;
    const onScroll = () => {
      if (isClickScrolling.current) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const offset = 190; // header + sticky controls
        let current = menuCategories[0]?.slug ?? "";
        for (const c of menuCategories) {
          const el = document.getElementById(c.slug);
          if (el && el.getBoundingClientRect().top - offset <= 0) current = c.slug;
        }
        setActiveSlug((prev) => (prev === current ? prev : current));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [menuCategories, q]);

  // Two-level navigation: groups on top, their categories underneath.
  const groups = useMemo(() => buildGroups(menuCategories), [menuCategories]);

  const activeGroupIdx = Math.max(0, groups.findIndex((g) => g.cats.some((c) => c.slug === activeSlug)));
  const activeGroup = groups[activeGroupIdx];

  // Keep the active tab visible in the horizontal tab bar.
  useEffect(() => {
    const el = tabRefs.current[activeSlug];
    if (el) el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeSlug]);

  function goTo(slug: string) {
    const el = document.getElementById(slug);
    if (!el) return;
    setActiveSlug(slug);
    isClickScrolling.current = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => { isClickScrolling.current = false; }, 700);
  }

  const isAlwaysOpen = (it: MenuItemDTO) => it.alwaysOpen;

  // Compact tile, Reels-grid style: three across on any phone, every tile the
  // same height (square photo, two-line name, price on one baseline). The full
  // description, options and notes live in the Reels slide and the item card.
  const renderCard = (it: MenuItemDTO, idx: number) => {
    const badges = parseJSON<string[]>(it.badges, []);
    const fromPrice = parseJSON<{ portion?: boolean }[]>(it.options, []).some((g) => g.portion);
    return (
      <motion.article
        key={it.id}
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -40px 0px" }}
        transition={{ duration: 0.35, delay: (idx % 6) * 0.03 }}
        onClick={() => openReel(it.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && openReel(it.id)}
        className={cn(
          "group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900/70 transition hover:border-ember/40",
          !it.available && "opacity-60",
        )}
      >
        <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-black">
          {it.photo ? (
            <Image src={it.photo} alt={tr(it.name)} fill className="object-cover transition duration-500 group-hover:scale-105" sizes="(max-width:640px) 34vw, (max-width:1024px) 25vw, 240px" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#3a1410,#0b0506_70%)] [font-family:var(--font-serif),Georgia,serif] text-4xl text-ember/40">
              {tr(it.name).slice(0, 1)}
            </span>
          )}
          {badges.length > 0 && (
            <span className="absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
              {badges.slice(0, 2).map((b) => <Badge key={b} code={b} />)}
            </span>
          )}
          {/* Opens as a reel */}
          {FEATURES.reels && <span aria-hidden className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-neutral-100 backdrop-blur-sm">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>
          </span>}
          {!it.available && (
            <span className="absolute inset-x-0 bottom-0 bg-black/70 py-1 text-center text-[9px] font-semibold uppercase tracking-wider text-neutral-200">
              {t("menu.soldout")}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col px-2 pb-2 pt-1.5 sm:px-3 sm:pb-3 sm:pt-2">
          <h3 className="line-clamp-2 min-h-[2.5em] text-[12px] font-medium leading-[1.25] text-neutral-50 sm:text-sm">{tr(it.name)}</h3>
          {it.price > 0 && (
            <span className="mt-1 whitespace-nowrap text-[12px] font-semibold tabular-nums text-ember sm:text-sm">
              {fromPrice && <span className="mr-0.5 text-[9px] font-normal uppercase tracking-wider text-neutral-500">{t("menu.from")} </span>}
              {formatPrice(it.price)}
            </span>
          )}
        </div>
      </motion.article>
    );
  };

  return (
    <div>
      {/* Sticky controls */}
      <div className="sticky top-[92px] z-30 -mx-5 mb-8 bg-ink-950/85 px-5 py-4 backdrop-blur-xl sm:-mx-8 sm:px-8 md:top-[60px]">
        <div className="container-x flex flex-col gap-3">
          {/* Row 1 — main groups */}
          <div className="flex items-center gap-3">
            <div className="flex flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
              {groups.map((g, i) => (
                <button
                  key={g.key}
                  onClick={() => goTo(g.cats[0].slug)}
                  className={cn(
                    "shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold uppercase tracking-wide transition",
                    !q && i === activeGroupIdx
                      ? "border-ember text-neutral-50"
                      : "border-transparent text-neutral-500 hover:text-neutral-300"
                  )}
                >
                  {typeof g.title === "string" ? tr(g.title) : tr(g.title)}
                </button>
              ))}
            </div>
            {FEATURES.reels && (
              <span className="hidden lg:block">
                <ReelsButton disabled={reelEntries.length === 0} onClick={() => setReelAt(0)} label={tr(REELS_LABEL)} />
              </span>
            )}
            <div className="input hidden items-center gap-2.5 lg:flex lg:w-64">
            <svg className="shrink-0 text-neutral-500" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("menu.search")}
              className="w-full min-w-0 border-0 bg-transparent p-0 text-neutral-100 outline-none placeholder:text-neutral-500"
            />
            </div>
          </div>

          {/* Row 2 — categories of the active group (hidden when it has only one) */}
          {activeGroup && activeGroup.cats.length > 1 && (
            <div ref={tabBarRef} className="flex gap-2 overflow-x-auto pb-1">
              {activeGroup.cats.map((c) => (
                <TabBtn
                  key={c.slug}
                  btnRef={(el) => { tabRefs.current[c.slug] = el; }}
                  active={!q && activeSlug === c.slug}
                  onClick={() => goTo(c.slug)}
                >
                  {tr(c.name)}
                </TabBtn>
              ))}
            </div>
          )}

          {/* Search — inline on mobile, where it doesn't fit next to the groups */}
          <div className="flex items-center gap-2 lg:hidden">
          {FEATURES.reels && <ReelsButton disabled={reelEntries.length === 0} onClick={() => setReelAt(0)} label={tr(REELS_LABEL)} />}
          <div className="input flex min-w-0 flex-1 items-center gap-2.5">
            <svg className="shrink-0 text-neutral-500" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("menu.search")}
              className="w-full min-w-0 border-0 bg-transparent p-0 text-neutral-100 outline-none placeholder:text-neutral-500"
            />
          </div>
          </div>
        </div>
      </div>

      <div className="container-x space-y-16 pb-10">
        {visible.length === 0 ? (
          <p className="py-20 text-center text-neutral-500">{t("menu.empty")}</p>
        ) : (
          visible.map((c) => {
            const closed = c.closed;
            // How many items are still sold today while the category is closed —
            // recomputed from the data, so the badge follows the actual list.
            const openToday = closed ? c.items.filter((it) => isAlwaysOpen(it) && it.available).length : 0;
            const superSection = SUPER_SECTIONS[c.slug];
            const intro = CATEGORY_INTRO[c.slug];
            return (
              <div key={c.id}>
                {superSection && (
                  <div className="mb-12 border-t border-white/10 pt-10">
                    <h2 className="page-title break-words text-3xl text-neutral-50 sm:text-4xl">{tr(superSection.title)}</h2>
                    <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-neutral-400">{tr(superSection.desc)}</p>
                  </div>
                )}
                <section id={c.slug} className="relative scroll-mt-[170px] md:scroll-mt-[130px]">
                  <div className="mb-6 flex flex-wrap items-center gap-3 sm:mb-8">
                    <h2 className="page-title break-words accent-underline text-2xl text-neutral-50 sm:text-3xl">{tr(c.name)}</h2>
                    {closed && (
                      openToday > 0 ? (
                        // Some items are sold every day — show how many, so guests
                        // aren't misled by a blanket "unavailable" badge.
                        <span className="rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
                          {t("menu.availableToday")}: {openToday}
                        </span>
                      ) : (
                        <span className="rounded-full border border-neon/40 bg-neon/10 px-3 py-1 text-xs text-neon">
                          {t("menu.closedToday")}
                        </span>
                      )
                    )}
                  </div>
                  {intro && (
                    <div className="-mt-2 mb-7 max-w-3xl text-sm leading-relaxed text-neutral-400">
                      <p>{tr(intro.text)}</p>
                      {intro.tiers && (
                        <div className="mt-3 rounded-2xl border border-white/10 bg-ink-800/40 p-3.5 sm:p-4">
                          {intro.rule && <p className="font-medium text-neutral-100">{tr(intro.rule)}</p>}
                          {intro.condition && <p className="mt-1">{tr(intro.condition)}</p>}
                          {/* Price tiers: one compact row on every screen size. */}
                          <div className="mt-2.5 grid grid-cols-4 gap-1.5 sm:gap-2">
                            {intro.tiers.map((tier) => (
                              <div key={tier.price} className="rounded-xl border border-white/10 bg-ink-900/60 px-1.5 py-1.5 text-center sm:px-3 sm:py-2">
                                <div className="whitespace-nowrap text-[11px] text-neutral-400 sm:text-xs">{tr(tier.who)}</div>
                                <div className="whitespace-nowrap text-sm font-semibold text-ember sm:text-base">{tier.price}</div>
                              </div>
                            ))}
                          </div>
                          {(intro.notes || intro.sign) && (
                            <p className="mt-2.5 text-xs leading-snug text-neutral-500">
                              {intro.notes?.map((n) => tr(n)).join(" ")}
                              {intro.sign && <span className="italic text-neutral-400"> — {tr(intro.sign)}</span>}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {FEATURES.mixer && mixer?.show && c.slug === "shisha" && !q && <ShishaFlavors total={mixer.total} />}

                {closed ? (
                  <>
                    {/* Items sold every day stay open even when the category is closed. */}
                    {c.items.some(isAlwaysOpen) && (
                      <div className="mb-6 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5 xl:grid-cols-6">
                        {c.items.filter(isAlwaysOpen).map((it, idx) => renderCard(it, idx))}
                      </div>
                    )}
                    <div className="relative select-none">
                      <div className="pointer-events-none grid grid-cols-3 gap-2 opacity-70 blur-[6px] saturate-50 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5 xl:grid-cols-6">
                        {c.items.filter((it) => !isAlwaysOpen(it)).map((it, idx) => renderCard(it, idx))}
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="rounded-2xl border border-white/15 bg-ink-950/70 px-5 py-3 text-sm text-neutral-200 backdrop-blur-sm">
                          {t("menu.closedTodayLong")}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5 xl:grid-cols-6">
                    {c.items.map((it, idx) => renderCard(it, idx))}
                  </div>
                )}
                </section>
              </div>
            );
          })
        )}
      </div>

      {/* Damages liability — fixed notice, grouped by area, no prices (wg wyceny lokalu). */}
      <section id="uszkodzenia" className="container-x scroll-mt-[170px] border-t border-white/10 pb-14 pt-12 md:scroll-mt-[130px]">
        <h2 className="page-title break-words accent-underline text-2xl text-neutral-50 sm:text-3xl">{tr(DAMAGES.title)}</h2>
        <p className="mt-3 max-w-2xl text-sm text-neutral-400">{tr(DAMAGES.note)}</p>
        <div className="mt-8 space-y-8">
          {DAMAGES.groups.map((g) => (
            <div key={g.area.pl}>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-ember">{tr(g.area)}</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                {g.items.map((it) => (
                  <div key={it.pl} className="glass flex items-center gap-3 rounded-2xl px-4 py-3.5">
                    <svg className="shrink-0 text-ember/70" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 3l9 16H3z" /><path d="M12 10v4M12 17h.01" />
                    </svg>
                    <span className="text-sm text-neutral-200">{tr(it)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {FEATURES.reels && reelAt !== null && (
        <MenuReels entries={reelEntries} start={reelAt} onClose={() => setReelAt(null)} onDetails={setSelected} />
      )}
      <ItemModal item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

const TabBtn = ({ active, onClick, children, btnRef }: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  btnRef?: (el: HTMLButtonElement | null) => void;
}) => (
  <button
    ref={btnRef}
    onClick={onClick}
    className={cn(
      "shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition",
      active ? "border-neon bg-neon/15 text-neon" : "border-white/10 text-neutral-300 hover:border-white/25"
    )}
  >
    {children}
  </button>
);

function ReelsButton({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex shrink-0 items-center gap-2 rounded-full border border-ember/40 bg-gradient-to-r from-ember/20 to-neon/10 px-3.5 py-2.5 text-sm font-medium text-neutral-50 transition hover:border-ember disabled:opacity-40"
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ember text-ink-950">
        <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15l13-7.5z" /></svg>
      </span>
      {label}
    </button>
  );
}
