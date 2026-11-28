"use client";

import { useCallback, useEffect, useState } from "react";
import { ImageUpload } from "./ImageUpload";
import { cn } from "@/lib/utils";

// Admin tab «Zdjęcie dnia»: what is on the home page now, the last photos sent
// to the Telegram bot, and adding one by hand.

type Photo = { id: number; url: string; caption: string; hidden: boolean; tgMessageId: number; createdAt: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function DailyPhotoPanel() {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/daily-photos", { cache: "no-store" });
    if (!res.ok) return setError("Nie udało się wczytać zdjęć.");
    setPhotos(await res.json());
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const live = photos?.find((p) => !p.hidden)?.id;

  async function publish() {
    if (!url) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/daily-photos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, caption }),
    });
    setBusy(false);
    if (!res.ok) return setError("Nie udało się opublikować zdjęcia.");
    setUrl("");
    setCaption("");
    load();
  }

  async function setHidden(p: Photo, hidden: boolean) {
    await fetch(`/api/admin/daily-photos/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hidden }) });
    load();
  }

  async function remove(p: Photo) {
    await fetch(`/api/admin/daily-photos/${p.id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-8">
      <div className="glass rounded-3xl p-6">
        <h2 className="text-lg font-semibold text-neutral-50">Zdjęcie dnia</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-400">
          Wyślij zdjęcie z podpisem do bota BALANCE w Telegramie (z czatu obsługi) — od razu pojawi się na stronie głównej.
          Na stronie jest zawsze najnowsze widoczne zdjęcie. Podpis poprawisz, edytując wiadomość w Telegramie; „Usuń ze strony”
          pod odpowiedzią bota albo „Ukryj” tutaj zdejmuje zdjęcie.
        </p>
      </div>

      <div className="glass rounded-3xl p-6">
        <h3 className="text-sm font-semibold uppercase tracking-widest text-ember">Dodaj ręcznie</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <ImageUpload label="Zdjęcie" value={url} onChange={setUrl} />
          <div className="flex flex-col gap-3">
            <label className="label" htmlFor="daily-caption">Podpis</label>
            <textarea id="daily-caption" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={1024} rows={5} className="input min-h-[8rem]" />
            <button onClick={publish} disabled={!url || busy} className="btn-primary self-start disabled:opacity-50">
              {busy ? "Publikuję…" : "Opublikuj na stronie"}
            </button>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-neon">{error}</p>}

      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-neutral-400">Ostatnie zdjęcia</h3>
        {photos === null ? (
          <p className="text-sm text-neutral-500">Wczytuję…</p>
        ) : photos.length === 0 ? (
          <p className="text-sm text-neutral-500">Jeszcze nic. Wyślij pierwsze zdjęcie do bota.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((p) => (
              <li key={p.id} className={cn("overflow-hidden rounded-2xl border bg-ink-900/70", p.id === live ? "border-ember/60" : "border-white/10", p.hidden && "opacity-55")}>
                <div className="relative aspect-[4/3] bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" className="h-full w-full object-contain" loading="lazy" />
                  <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-200">
                    {p.id === live ? "Na stronie" : p.hidden ? "Ukryte" : "Starsze"} · {p.tgMessageId ? "Telegram" : "panel"}
                  </span>
                </div>
                <div className="space-y-3 p-3">
                  <p className="text-xs text-neutral-500">{when(p.createdAt)}</p>
                  {p.caption && <p className="line-clamp-3 whitespace-pre-line text-sm text-neutral-200">{p.caption}</p>}
                  <div className="flex gap-2">
                    <button onClick={() => setHidden(p, !p.hidden)} className="btn-ghost px-3 py-1.5 text-xs">{p.hidden ? "Pokaż" : "Ukryj"}</button>
                    <button onClick={() => remove(p)} className="btn-ghost px-3 py-1.5 text-xs text-neon">Usuń</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
