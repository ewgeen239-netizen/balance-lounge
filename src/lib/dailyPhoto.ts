import "server-only";
import { prisma } from "@/lib/db";
import { sniff, storeMedia } from "@/lib/storage";

// «Zdjęcie dnia»: a photo + caption staff send to the Telegram bot, shown on the
// home page. The newest photo that isn't hidden is the one on the site.

export type DailyPhotoDTO = { id: number; url: string; caption: string; createdAt: string };

export const MAX_CAPTION = 1024; // Telegram's own caption limit
const MAX_TG_PHOTO_BYTES = 10 * 1024 * 1024;

/** Newest visible photos, newest first: [0] is today's, the rest are past days. */
export async function getDailyPhotos(limit = 12): Promise<DailyPhotoDTO[]> {
  const rows = await prisma.dailyPhoto
    .findMany({ where: { hidden: false }, orderBy: { createdAt: "desc" }, take: limit })
    .catch(() => []); // table missing before the first db push: just no photos
  return rows.map((p) => ({ id: p.id, url: p.url, caption: p.caption, createdAt: p.createdAt.toISOString() }));
}

/** Only our own storage: Blob, the DB route or local dev uploads. */
export function isOwnMediaUrl(url: string): boolean {
  if (/^\/(api\/)?uploads\/[\w.-]+$/.test(url)) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

export const cleanCaption = (s: unknown) => String(s ?? "").replace(/\r/g, "").trim().slice(0, MAX_CAPTION);

type TgFile = { file_id: string; file_size?: number; mime_type?: string };

/** The biggest photo size of a message, or an image sent "as a file". */
export function photoOf(msg: any): TgFile | null {
  if (Array.isArray(msg?.photo) && msg.photo.length) return msg.photo[msg.photo.length - 1];
  const doc = msg?.document;
  if (doc?.file_id && /^image\/(jpeg|png|webp)$/.test(String(doc.mime_type ?? ""))) return doc;
  return null;
}

/** Downloads a Telegram file, checks it really is an image and stores it. */
export async function storeTelegramPhoto(file: TgFile): Promise<{ url: string } | { error: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { error: "no_token" };
  if (file.file_size && file.file_size > MAX_TG_PHOTO_BYTES) return { error: "too_large" };

  const meta = await fetch(`https://api.telegram.org/bot${token}/getFile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_id: file.file_id }),
  })
    .then((r) => r.json())
    .catch(() => null);
  const filePath = meta?.ok ? String(meta.result?.file_path ?? "") : "";
  if (!/^[\w./-]+$/.test(filePath)) return { error: "no_file" };

  const res = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`).catch(() => null);
  if (!res?.ok) return { error: "download_failed" };
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_TG_PHOTO_BYTES) return { error: "too_large" };
  const type = sniff(bytes);
  if (!type || type.kind !== "image") return { error: "not_image" };

  return { url: await storeMedia(bytes, type, "daily") };
}
