"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import {
  FAMILIES, STRENGTHS, STRENGTH_IDS,
  type Family, type FeaturedMix, type FlavourGroup, type MixerSettings, type StrengthId,
} from "@/content/shishaFlavors";
import { FAMILY } from "@/components/mixer/mixerText";

// Admin tab "Smaki shishy": everything «Balans smaku» (/smaki) runs on — where it
// shows, the flavour lists, what's out of stock today, the proportions of the
// suggested mixes and the three mixes featured on the home page.

const LABEL: Record<StrengthId, string> = Object.fromEntries(STRENGTHS.map((s) => [s.id, s.label])) as Record<StrengthId, string>;
const SHARE_ROWS: { key: keyof MixerSettings["shares"]; title: string; parts: string[] }[] = [
  { key: "classic", title: "Klasyczny balans", parts: ["serce", "tło", "kontrast"] },
  { key: "alt", title: "Świeższy / słodszy wariant", parts: ["serce", "tło", "kontrast"] },
  { key: "signature", title: "Sygnatura Balance", parts: ["serce", "tło", "kontrast", "nuta mistrza"] },
];
const sum = (a: number[]) => a.reduce((n, x) => n + (Number(x) || 0), 0);
const lines = (g: FlavourGroup) => g.flavours.filter((f) => f.trim()).length;

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/10 bg-ink-900/60 p-5">
      <h3 className="text-sm font-semibold uppercase tracking-widest text-neutral-400">{title}</h3>
      {hint && <p className="mt-1.5 text-sm text-neutral-500">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={cn("flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition", on ? "border-ember/40 bg-ember/5" : "border-white/10 hover:border-white/20")}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-neutral-100">{label}</span>
        <span className="mt-0.5 block text-xs text-neutral-500">{sub}</span>
      </span>
      <span className={cn("relative h-6 w-10 shrink-0 rounded-full transition", on ? "bg-neon" : "bg-white/15")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
      </span>
    </button>
  );
}

const iconBtn = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-neutral-400 transition hover:border-white/25 hover:text-neutral-100 disabled:opacity-30";

export function MixerAdminPanel() {
  const [cfg, setCfg] = useState<MixerSettings | null>(null);
  const [defaults, setDefaults] = useState<MixerSettings | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [strength, setStrength] = useState<StrengthId>("light");
  const [offInput, setOffInput] = useState("");

  useEffect(() => {
    fetch("/api/admin/mixer")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j) => { setCfg(j.settings); setDefaults(j.defaults); })
      .catch(() => setNote({ ok: false, text: "Nie udało się wczytać ustawień. Odśwież stronę." }));
  }, []);

  // Leave-page guard while there are unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const update = (fn: (c: MixerSettings) => MixerSettings) => { setCfg((c) => (c ? fn(structuredClone(c)) : c)); setDirty(true); setNote(null); };

  const names = useMemo(() => {
    const out = {} as Record<StrengthId, string[]>;
    for (const s of STRENGTH_IDS) out[s] = Array.from(new Set((cfg?.menu[s] ?? []).flatMap((g) => g.flavours.map((f) => f.trim()).filter(Boolean))));
    return out;
  }, [cfg]);

  if (!cfg) return <p className="text-sm text-neutral-500">{note?.text ?? "Ładowanie…"}</p>;

  // What would be thrown away by the server — said before saving, not after.
  const problems: string[] = [];
  for (const r of SHARE_ROWS) if (sum(cfg.shares[r.key]) !== 100) problems.push(`Proporcje „${r.title}” muszą dawać razem 100% (teraz ${sum(cfg.shares[r.key])}%).`);
  cfg.featured.forEach((f, i) => {
    const label = f.name.trim() || `mix ${i + 1}`;
    if (!f.name.trim()) problems.push(`Polecany mix ${i + 1} nie ma nazwy.`);
    if (f.parts.filter((p) => p.name.trim()).length < 2) problems.push(`„${label}” potrzebuje co najmniej 2 smaków.`);
    if (sum(f.parts.map((p) => p.pct)) !== 100) problems.push(`Proporcje „${label}” muszą dawać razem 100% (teraz ${sum(f.parts.map((p) => p.pct))}%).`);
  });
  for (const s of STRENGTH_IDS) {
    if (!cfg.menu[s].some((g) => g.name.trim() && lines(g))) problems.push(`${LABEL[s]}: lista smaków jest pusta.`);
    if (cfg.menu[s].some((g) => !g.name.trim() && lines(g))) problems.push(`${LABEL[s]}: grupa ze smakami nie ma nazwy.`);
  }

  async function save() {
    if (problems.length) { setNote({ ok: false, text: problems[0] }); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/mixer", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cfg) });
      if (res.status === 401 || res.status === 403) throw new Error("Sesja wygasła — zaloguj się ponownie i zapisz jeszcze raz.");
      if (!res.ok) throw new Error("Nie udało się zapisać. Spróbuj ponownie.");
      setCfg((await res.json()).settings);
      setDirty(false);
      setNote({ ok: true, text: "Zapisano. Zmiany są już na stronie." });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : "Brak połączenia — nie zapisano." });
    } finally {
      setBusy(false);
    }
  }

  const groups = cfg.menu[strength];
  const off = cfg.unavailable[strength];
  const setGroup = (i: number, g: Partial<FlavourGroup>) => update((c) => { c.menu[strength][i] = { ...c.menu[strength][i], ...g }; return c; });
  const moveGroup = (i: number, d: -1 | 1) => update((c) => { const a = c.menu[strength]; [a[i], a[i + d]] = [a[i + d], a[i]]; return c; });
  const addOff = (name: string) => {
    const n = name.trim();
    if (!n || off.some((x) => x.toLowerCase() === n.toLowerCase())) return;
    update((c) => { c.unavailable[strength].push(n); return c; });
    setOffInput("");
  };
  const setFeatured = (i: number, f: Partial<FeaturedMix>) => update((c) => { c.featured[i] = { ...c.featured[i], ...f }; return c; });

  return (
    <div className="space-y-6 pb-28">
      <div>
        <h2 className="text-2xl font-medium text-neutral-50">Smaki shishy · Balans smaku</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Dobór miksów dla gości na stronie <a href="/smaki" target="_blank" rel="noreferrer" className="text-ember underline underline-offset-2">/smaki</a>. Nazwy smaków wpisuj tak, jak w karcie — na stronie nie są tłumaczone.
        </p>
      </div>

      <Section title="Gdzie widać">
        <div className="grid gap-2 sm:grid-cols-2">
          <Toggle on={cfg.showInMenu} onChange={(v) => update((c) => ({ ...c, showInMenu: v }))} label="Karta w menu" sub="Nad kartami shishy: „Nie wiesz, który smak wybrać?”" />
          <Toggle on={cfg.showOnHome} onChange={(v) => update((c) => ({ ...c, showOnHome: v }))} label="Strona główna" sub="Sekcja z polecanymi miksami i przyciskiem doboru" />
        </div>
      </Section>

      <Section title="Lista smaków" hint="Każda grupa ma rodzinę smaku — w jednym miksie nie łączymy dwóch smaków z tej samej rodziny. Jeden smak w jednej linii.">
        <div role="tablist" className="mb-4 grid grid-cols-4 gap-1 rounded-2xl border border-white/10 bg-ink-950/60 p-1">
          {STRENGTH_IDS.map((s) => (
            <button key={s} role="tab" aria-selected={strength === s} onClick={() => setStrength(s)} className={cn("rounded-xl py-2 text-xs font-semibold uppercase tracking-wider transition", strength === s ? "bg-ink-700 text-ember shadow-[inset_0_0_0_1px_rgba(230,161,90,.5)]" : "text-neutral-400")}>
              {LABEL[s]} <span className="font-normal normal-case text-neutral-500">· {names[s].length}</span>
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {groups.map((g, i) => (
            <div key={i} className="rounded-2xl border border-white/10 bg-ink-950/40 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <input aria-label="Nazwa grupy" value={g.name} onChange={(e) => setGroup(i, { name: e.target.value })} placeholder="Nazwa grupy" className="input min-w-0 flex-1 basis-40 py-2 text-sm" />
                <select aria-label="Rodzina smaku" value={g.family} onChange={(e) => setGroup(i, { family: e.target.value as Family })} className="input w-auto py-2 text-sm">
                  {FAMILIES.map((f) => <option key={f} value={f}>{FAMILY[f].pl}</option>)}
                </select>
                <button onClick={() => moveGroup(i, -1)} disabled={i === 0} aria-label="Wyżej" className={iconBtn}>↑</button>
                <button onClick={() => moveGroup(i, 1)} disabled={i === groups.length - 1} aria-label="Niżej" className={iconBtn}>↓</button>
                <button onClick={() => update((c) => { c.menu[strength].splice(i, 1); return c; })} aria-label="Usuń grupę" className={cn(iconBtn, "hover:text-neon")}>✕</button>
              </div>
              <textarea
                aria-label={`Smaki w grupie ${g.name}`}
                value={g.flavours.join("\n")}
                onChange={(e) => setGroup(i, { flavours: e.target.value.split("\n") })}
                rows={Math.min(10, Math.max(3, g.flavours.length))}
                className="input mt-2.5 resize-y text-sm leading-relaxed"
              />
              <p className="mt-1 text-xs text-neutral-500">{lines(g)} smaków</p>
            </div>
          ))}
          <button onClick={() => update((c) => { c.menu[strength].push({ name: "", family: "owoc", flavours: [] }); return c; })} className="btn-ghost px-4 py-2 text-sm">+ Dodaj grupę</button>
        </div>

        <div className="mt-6 border-t border-white/10 pt-5">
          <p className="label">Chwilowo niedostępne · {LABEL[strength]}</p>
          <p className="mb-3 text-xs text-neutral-500">Zostają na liście „Wszystkie smaki” (przekreślone), ale nie trafiają do proponowanych miksów.</p>
          <div className="flex gap-2">
            <input list="mixer-names" value={offInput} onChange={(e) => setOffInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOff(offInput); } }} placeholder="Zacznij pisać nazwę smaku…" className="input min-w-0 flex-1 py-2 text-sm" />
            <datalist id="mixer-names">{names[strength].filter((n) => !off.includes(n)).map((n) => <option key={n} value={n} />)}</datalist>
            <button onClick={() => addOff(offInput)} className="btn-ghost shrink-0 px-4 py-2 text-sm">Dodaj</button>
          </div>
          {off.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {off.map((n) => (
                <button key={n} onClick={() => update((c) => { c.unavailable[strength] = c.unavailable[strength].filter((x) => x !== n); return c; })} className="inline-flex items-center gap-2 rounded-full border border-neon/40 bg-neon/10 px-3 py-1.5 text-xs text-[#ff9aa0]" aria-label={`Przywróć ${n}`}>
                  <span className="line-through">{n}</span> ✕
                </button>
              ))}
            </div>
          )}
        </div>
      </Section>

      <Section title="Proporcje miksów" hint="W procentach, razem 100%. Serce to smak dominujący, kontrast to nuta z innej strony skali.">
        <div className="space-y-3">
          {SHARE_ROWS.map((r) => {
            const total = sum(cfg.shares[r.key]);
            return (
              <div key={r.key} className="flex flex-wrap items-center gap-3">
                <span className="w-full text-sm text-neutral-200 sm:w-56">{r.title}</span>
                {r.parts.map((label, j) => (
                  <label key={label} className="flex flex-col gap-1 text-[11px] uppercase tracking-wider text-neutral-500">
                    {label}
                    <input type="number" inputMode="numeric" min={5} max={90} value={cfg.shares[r.key][j]} onChange={(e) => update((c) => { c.shares[r.key][j] = Number(e.target.value); return c; })} className="input w-20 py-2 text-center text-sm tabular-nums" />
                  </label>
                ))}
                <span className={cn("ml-auto text-sm font-semibold tabular-nums", total === 100 ? "text-emerald-300" : "text-neon")}>{total}%</span>
              </div>
            );
          })}
        </div>
        <div className="mt-5 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
          <div>
            <label htmlFor="mixer-sig" className="label">Nazwa miksu sygnaturowego</label>
            <input id="mixer-sig" value={cfg.signatureName} maxLength={30} onChange={(e) => update((c) => ({ ...c, signatureName: e.target.value }))} className="input text-sm" />
            <p className="mt-1 text-xs text-neutral-500">Strona dopisze numer, np. „{cfg.signatureName.trim() || "Balance No."} 7”.</p>
          </div>
          <div>
            <p className="label">Tylko jako nuta mistrza (10%)</p>
            <div className="flex flex-wrap gap-1.5">
              {FAMILIES.map((f) => {
                const on = cfg.accentFamilies.includes(f);
                return (
                  <button key={f} aria-pressed={on} onClick={() => update((c) => ({ ...c, accentFamilies: on ? c.accentFamilies.filter((x) => x !== f) : [...c.accentFamilies, f] }))} className={cn("rounded-full border px-3 py-1.5 text-xs transition", on ? "border-ember bg-ember/10 text-ember" : "border-white/10 text-neutral-400 hover:border-white/25")}>
                    {FAMILY[f].pl}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-neutral-500">Smaki odważne (np. kukurydza, papryka) — nigdy jako główny smak.</p>
          </div>
        </div>
      </Section>

      <Section title="Polecane miksy · strona główna" hint="Do trzech miksów pokazanych na stronie głównej. Gość może od razu pokazać je mistrzowi.">
        <div className="grid gap-3 lg:grid-cols-3">
          {cfg.featured.map((f, i) => {
            const total = sum(f.parts.map((p) => p.pct));
            const known = new Set(names[f.strength].map((n) => n.toLowerCase()));
            return (
              <div key={i} className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-ink-950/40 p-3.5">
                <div className="flex gap-2">
                  <input aria-label="Nazwa miksu" value={f.name} onChange={(e) => setFeatured(i, { name: e.target.value })} placeholder="Nazwa miksu" className="input min-w-0 flex-1 py-2 text-sm" />
                  <button onClick={() => update((c) => { c.featured.splice(i, 1); return c; })} aria-label="Usuń mix" className={cn(iconBtn, "hover:text-neon")}>✕</button>
                </div>
                <select aria-label="Moc" value={f.strength} onChange={(e) => setFeatured(i, { strength: e.target.value as StrengthId })} className="input py-2 text-sm">
                  {STRENGTH_IDS.map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
                </select>
                <datalist id={`mixer-f-${i}`}>{names[f.strength].map((n) => <option key={n} value={n} />)}</datalist>
                {f.parts.map((p, j) => (
                  <div key={j} className="flex items-center gap-2">
                    <input list={`mixer-f-${i}`} aria-label="Smak" value={p.name} onChange={(e) => update((c) => { c.featured[i].parts[j].name = e.target.value; return c; })} placeholder="Smak" className={cn("input min-w-0 flex-1 py-2 text-sm", p.name.trim() && !known.has(p.name.trim().toLowerCase()) && "border-amber-400/60")} />
                    <input type="number" inputMode="numeric" aria-label="Procent" min={5} max={90} value={p.pct} onChange={(e) => update((c) => { c.featured[i].parts[j].pct = Number(e.target.value); return c; })} className="input w-16 py-2 text-center text-sm tabular-nums" />
                    <button onClick={() => update((c) => { c.featured[i].parts.splice(j, 1); return c; })} disabled={f.parts.length <= 2} aria-label="Usuń smak" className={iconBtn}>✕</button>
                  </div>
                ))}
                {f.parts.some((p) => p.name.trim() && !known.has(p.name.trim().toLowerCase())) && (
                  <p className="text-xs text-amber-200">Smaku z żółtą ramką nie ma na liście {LABEL[f.strength]} — sprawdź nazwę.</p>
                )}
                <div className="flex items-center justify-between">
                  <button onClick={() => update((c) => { c.featured[i].parts.push({ name: "", pct: 10 }); return c; })} disabled={f.parts.length >= 4} className="text-xs text-ember disabled:opacity-30">+ smak</button>
                  <span className={cn("text-sm font-semibold tabular-nums", total === 100 ? "text-emerald-300" : "text-neon")}>{total}%</span>
                </div>
              </div>
            );
          })}
          {cfg.featured.length < 3 && (
            <button onClick={() => update((c) => { c.featured.push({ name: "", strength: "medium", parts: [{ name: "", pct: 50 }, { name: "", pct: 30 }, { name: "", pct: 20 }] }); return c; })} className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed border-white/15 text-sm text-neutral-400 transition hover:border-ember/50 hover:text-ember">
              + Dodaj mix
            </button>
          )}
        </div>
      </Section>

      {/* Save bar */}
      <div className="sticky bottom-24 z-30 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/10 bg-ink-950/95 p-3 shadow-card backdrop-blur sm:bottom-4">
        <button onClick={save} disabled={busy || !dirty} className="btn-primary px-6 py-2.5 text-sm disabled:opacity-40">{busy ? "Zapisywanie…" : "Zapisz zmiany"}</button>
        {defaults && (
          <button onClick={() => { setCfg(structuredClone(defaults)); setDirty(true); setNote({ ok: true, text: "Przywrócono ustawienia domyślne — kliknij „Zapisz zmiany”, aby je zastosować." }); }} className="text-xs text-neutral-500 hover:text-neutral-200">
            Przywróć domyślne
          </button>
        )}
        <p role="status" className={cn("min-w-0 basis-full text-xs sm:basis-auto sm:flex-1 sm:text-sm", note ? (note.ok ? "text-emerald-300" : "text-neon") : dirty ? "text-amber-200" : "text-neutral-500")}>
          {note?.text ?? (dirty ? "Masz niezapisane zmiany." : problems[0] ?? "Wszystko zapisane.")}
        </p>
      </div>
    </div>
  );
}
