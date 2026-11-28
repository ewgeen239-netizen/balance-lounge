import "server-only";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/db";

// Where uploaded media goes, and what is accepted. The type is decided by the
// file's first bytes, never by its name or the browser's claim, and the stored
// file always gets the extension of that type: an "image" that is really HTML
// or a script is refused.

export type Sniffed = { mime: string; ext: string; kind: "image" | "video" };

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** Detects JPEG, PNG, WebP, GIF, AVIF, MP4/MOV and WebM from their signatures. */
export function sniff(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg", kind: "image" };
  if (bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") return { mime: "image/png", ext: "png", kind: "image" };
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp", kind: "image" };
  if (ascii(bytes, 0, 4) === "GIF8") return { mime: "image/gif", ext: "gif", kind: "image" };
  if (ascii(bytes, 4, 8) === "ftyp") {
    const brand = ascii(bytes, 8, 12);
    if (brand === "avif" || brand === "avis") return { mime: "image/avif", ext: "avif", kind: "image" };
    if (brand === "qt  ") return { mime: "video/quicktime", ext: "mov", kind: "video" };
    // HEIC photos and audio-only files share the container: not playable as video.
    if (/^(hei[cxms]|hev[cx]|mif1|msf1|M4A |M4B |M4P )$/.test(brand)) return null;
    return { mime: "video/mp4", ext: "mp4", kind: "video" };
  }
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return { mime: "video/webm", ext: "webm", kind: "video" };
  return null;
}

/** MIME types /api/uploads/[id] is allowed to serve. */
export const SERVABLE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif", "image/avif", "video/mp4", "video/quicktime", "video/webm"]);

/**
 * Stores already-checked bytes and returns their public URL: Vercel Blob when
 * configured, else the database (Vercel's filesystem is read-only), else
 * public/uploads in local dev.
 */
export async function storeMedia(bytes: Buffer, type: Sniffed, folder = "uploads"): Promise<string> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const filename = `${id}.${type.ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`${folder}/${filename}`, bytes, { access: "public", contentType: type.mime });
    return blob.url;
  }
  if (process.env.VERCEL) {
    await prisma.upload.create({ data: { id, mime: type.mime, data: bytes } });
    return `/api/uploads/${id}`;
  }
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), bytes);
  return `/uploads/${filename}`;
}
