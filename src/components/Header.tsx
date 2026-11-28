"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLang } from "./LangProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useReservation } from "./booking/ReservationModal";
import { Wordmark } from "./Wordmark";
import { cn } from "@/lib/utils";
import { openQuickLinks } from "./links/linksNav";

const QUICK = { pl: "Szybki wybór", ru: "Быстрый выбор", en: "Quick links", ua: "Швидкий вибір", de: "Schnellauswahl" };

const NAV = [
  { href: "/", key: "nav.home" },
  { href: "/wydarzenia", key: "nav.events" },
  { href: "/menu", key: "nav.menu" },
  { href: "/about", key: "nav.about" },
  { href: "/account", key: "nav.account" },
];

export function Header() {
  const pathname = usePathname();
  const { t, tr } = useLang();
  const router = useRouter();
  const { open: openReservation } = useReservation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (pathname.startsWith("/admin")) return null; // admin has its own chrome

  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-all duration-500",
        scrolled ? "bg-ink-950/80 backdrop-blur-xl" : "bg-gradient-to-b from-ink-950/80 via-ink-950/30 to-transparent"
      )}
    >
      <div className="container-x py-3.5 sm:py-4">
        {/* Top row */}
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand lockup — premium serif logotype */}
          <Link href="/" aria-label="BALANCE — Coctails & Shisha" className="group flex shrink-0 flex-col items-center justify-center leading-none">
            <Wordmark className="h-[15px] w-auto transition min-[360px]:h-[18px] sm:h-[22px]" />
            <span className="mt-2 flex items-center gap-2 text-[7px] uppercase tracking-[0.4em] text-ember/70 transition-colors group-hover:text-ember sm:text-[8px]">
              <span className="hidden h-px w-3 bg-gradient-to-r from-transparent to-ember/60 min-[390px]:block sm:w-4" />
              Coctails &amp; Shisha
              <span className="hidden h-px w-3 bg-gradient-to-l from-transparent to-ember/60 min-[390px]:block sm:w-4" />
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-7 lg:flex">
            {NAV.map((n) => (
              <NavLink key={n.href} href={n.href} active={pathname === n.href} label={t(n.key)} />
            ))}
          </nav>

          {/* Right controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3.5">
            {/* Back to the quick-choice screen (desktop; on phones it leads the nav row) */}
            <QuickButton className="hidden h-9 w-9 lg:flex" label={tr(QUICK)} onClick={() => openQuickLinks(pathname, () => router.push("/"))} />
            <LanguageSwitcher />
            <button
              onClick={openReservation}
              aria-label={t("cta.reserve")}
              className="group relative inline-flex items-center justify-center overflow-hidden rounded-full px-2 py-2 text-[11px] min-[360px]:px-3 font-semibold uppercase tracking-[0.15em] text-white transition sm:px-6 sm:py-2.5 sm:text-xs"
              style={{ background: "linear-gradient(135deg, #ff2d3a, #c47a2f)" }}
            >
              <span className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: "linear-gradient(135deg, #ff5a63, #e6a15a)" }} />
              <svg className="relative sm:hidden" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span className="relative hidden sm:inline">{t("cta.reserve")}</span>
            </button>
          </div>
        </div>

        {/* Mobile / tablet nav row (top panel, no hamburger) */}
        {/* Never wraps a label; if a language's words don't fit, the row scrolls sideways. */}
        <nav className="mt-3 flex items-center justify-between gap-0.5 overflow-x-auto border-t border-white/5 pt-2.5 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
          <QuickButton className="flex h-8 w-8" label={tr(QUICK)} onClick={() => openQuickLinks(pathname, () => router.push("/"))} />
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full px-2 py-1.5 text-[12px] tracking-wide transition sm:px-3 sm:text-[13px]",
                pathname === n.href ? "bg-neon/15 text-neon" : "text-neutral-300 hover:text-neutral-50"
              )}
            >
              {t(n.key)}
            </Link>
          ))}
        </nav>
      </div>

      {/* Refined hairline that fades in on scroll */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-px transition-opacity duration-500",
          scrolled ? "opacity-100" : "opacity-0"
        )}
        style={{ background: "linear-gradient(90deg, transparent, rgba(230,161,90,0.4), rgba(255,45,58,0.35), transparent)" }}
      />
    </header>
  );
}

function NavLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative whitespace-nowrap py-1 text-[13px] uppercase tracking-[0.12em] transition-colors",
        active ? "text-neon" : "text-neutral-300 hover:text-neutral-50"
      )}
    >
      {label}
      <span
        className={cn(
          "absolute -bottom-0.5 left-0 h-px bg-gradient-to-r from-neon to-ember transition-all duration-300",
          active ? "w-full shadow-glow" : "w-0 group-hover:w-full"
        )}
      />
    </Link>
  );
}

/** Grid icon that brings back the quick-choice screen. */
function QuickButton({ className, label, onClick }: { className: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-neutral-200 transition hover:border-ember/50 hover:text-ember",
        className,
      )}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
      </svg>
    </button>
  );
}
