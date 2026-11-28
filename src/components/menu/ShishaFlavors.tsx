"use client";

import Link from "next/link";
import { useLang } from "@/components/LangProvider";
import { L } from "@/components/mixer/mixerText";

// Entry to «Balans smaku» (/smaki) above the shisha cards in the menu.
export function ShishaFlavors({ total }: { total: number }) {
  const { tr } = useLang();
  return (
    <Link
      href="/smaki"
      className="group mb-6 flex max-w-3xl items-center gap-4 rounded-[1.4rem] border border-ember/40 bg-gradient-to-br from-[#2a1d17] via-ink-800 to-ink-900 p-4 shadow-[0_18px_50px_-28px_rgba(230,161,90,.6)] transition hover:border-ember/70"
    >
      <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ember/10 text-ember">
        {/* scale: the «balance» in Balans smaku */}
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-ember">{tr(L.eyebrow)}</span>
        <span className="mt-0.5 block font-semibold text-neutral-50">{tr(L.menuEntryTitle)}</span>
        <span className="mt-0.5 block text-xs text-neutral-400">{tr(L.menuEntrySub).replace("{n}", String(total))}</span>
      </span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-ember transition group-hover:translate-x-0.5" aria-hidden><path d="m9 6 6 6-6 6" /></svg>
    </Link>
  );
}
