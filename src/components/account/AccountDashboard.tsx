"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLang } from "@/components/LangProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { LoyaltyPanel } from "./LoyaltyPanel";
import { FEATURES } from "@/lib/features";
import type { LoyaltyDTO } from "@/lib/loyalty";
import { cn } from "@/lib/utils";

type Resv = { id: number; date: string; time: string; guests: number; zone: string; status: string; comment: string };

export function AccountDashboard({
  name,
  email,
  loyalty,
  reservations,
}: {
  name: string;
  email: string;
  loyalty: LoyaltyDTO;
  reservations: Resv[];
}) {
  const { t } = useLang();
  const router = useRouter();

  // Today's and later bookings first (soonest on top), then the history (newest on top).
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date());
  const upcoming = reservations.filter((r) => r.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = reservations.filter((r) => r.date < today);

  async function logout() {
    await fetch("/api/auth/guest/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-8">
        <div>
          <p className="text-sm text-neutral-400">{t("acc.hello")}</p>
          <h2 className="page-title break-words text-2xl text-neutral-50">{name || email}</h2>
          <p className="text-sm text-neutral-500">{email}</p>
        </div>
        <div className="flex gap-3">
          <Link href="/booking" className="btn-primary">{t("cta.bookTable")}</Link>
          <button onClick={logout} className="btn-ghost">{t("acc.logout")}</button>
        </div>
      </div>

      {FEATURES.loyalty && <LoyaltyPanel initial={loyalty} />}

      <h3 className="page-title break-words accent-underline mb-6 mt-12 text-xl text-neutral-50">{t("acc.history")}</h3>

      {reservations.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-ink-800/40 p-8 text-center text-neutral-500">
          {t("acc.noHistory")}
        </p>
      ) : (
        <div className="space-y-8">
          {[
            { key: "acc.upcoming", list: upcoming, past: false },
            { key: "acc.past", list: past, past: true },
          ]
            .filter((g) => g.list.length > 0)
            .map((g) => (
              <section key={g.key}>
                <p className="label mb-3">{t(g.key)}</p>
                <ul className="space-y-3">
                  {g.list.map((r) => (
                    <li key={r.id} className={cn("glass card-hover flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5", g.past && "opacity-70")}>
                      <div>
                        <p className="font-medium tabular-nums text-neutral-100">{r.date} — {r.time}</p>
                        <p className="text-sm text-neutral-400">
                          {r.guests} {t("book.guests").toLowerCase()}
                        </p>
                        {r.comment && <p className="mt-1 text-sm text-neutral-500">{r.comment}</p>}
                      </div>
                      <StatusBadge status={r.status} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
    </div>
  );
}
