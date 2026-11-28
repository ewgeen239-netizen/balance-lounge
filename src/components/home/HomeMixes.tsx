"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useLang } from "@/components/LangProvider";
import { STRENGTHS } from "@/content/shishaFlavors";
import type { Mix } from "@/lib/mixer";
import { Dots, OrderSheet } from "@/components/mixer/BalansSmaku";
import { L } from "@/components/mixer/mixerText";

/** Home page: the venue's featured shisha mixes (set in the admin) and the way into «Balans smaku». */
export function HomeMixes({ mixes, total }: { mixes: Mix[]; total: number }) {
  const { tr } = useLang();
  const [order, setOrder] = useState<Mix | null>(null);
  return (
    <section className="container-x py-12 sm:py-20">
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-12">
        <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }} className="flex flex-col gap-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ember">{tr(L.eyebrow)}</p>
          <h2 className="[font-family:var(--font-serif),Georgia,serif] text-balance text-[2.2rem] font-medium leading-[1.05] text-neutral-50 sm:text-5xl">{tr(L.homeTitle)}</h2>
          <p className="max-w-[40ch] text-neutral-400">{tr(L.homeLead).replace("{n}", String(total))}</p>
          <Link href="/smaki" className="btn-primary mt-1 w-full sm:w-fit">{tr(L.homeCta)}</Link>
        </motion.div>

        {mixes.length > 0 && (
          <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
            {mixes.map((m, i) => {
              const level = STRENGTHS.find((s) => s.id === m.strength)!;
              return (
                <motion.article
                  key={m.code}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.08 * i }}
                  className="flex w-[78%] shrink-0 snap-start flex-col gap-3.5 rounded-[1.5rem] border border-white/10 bg-gradient-to-br from-ink-700 to-ink-900 p-4 sm:w-auto"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{tr(L.recommended)}</span>
                    <span className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-ember-soft">
                      {level.label}<Dots level={level.level} />
                    </span>
                  </div>
                  <h3 className="[font-family:var(--font-serif),Georgia,serif] text-balance text-[1.55rem] font-medium leading-[1.08] text-neutral-50">{tr({ pl: m.name })}</h3>
                  <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-md">
                    {m.parts.map((p) => <div key={p.flavour.name} style={{ flex: p.pct, background: p.flavour.color }} />)}
                  </div>
                  <ul className="flex flex-col gap-2">
                    {m.parts.map((p) => (
                      <li key={p.flavour.name} className="grid grid-cols-[0.625rem_1fr_auto] items-center gap-2.5 text-sm">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.flavour.color }} />
                        <span className="min-w-0 truncate text-neutral-200">{p.flavour.name}</span>
                        <span className="font-semibold tabular-nums text-ember-soft">{p.pct}%</span>
                      </li>
                    ))}
                  </ul>
                  <button onClick={() => setOrder(m)} className="btn-ghost mt-auto py-2.5 text-sm">{tr(L.showMaster)}</button>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
      {order && <OrderSheet m={order} tr={tr} ai={false} onClose={() => setOrder(null)} />}
    </section>
  );
}
