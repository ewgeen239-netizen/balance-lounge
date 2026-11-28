import { NextResponse } from "next/server";
import { translateMany } from "@/lib/translate";
import { LANG_ISO } from "@/lib/i18n";
import { limitByIp } from "@/lib/rateLimit";

// On-demand machine translation for non-hand-written languages (cached in the DB).
// Public, so it is limited: known languages only, short texts, and a per-IP
// request budget — otherwise anyone could fill the cache table with junk.
const ISO = new Set(Object.values(LANG_ISO));
const MAX_TEXTS = 60;
const MAX_TEXT_LEN = 2000;

export async function POST(req: Request) {
  const limited = await limitByIp(req, "translate", 120, 600);
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const source = typeof body?.source === "string" ? body.source : "en";
  const target = typeof body?.target === "string" ? body.target : "en";
  if (!ISO.has(source) || !ISO.has(target)) return NextResponse.json({ error: "unknown_language" }, { status: 400 });
  const texts: string[] = Array.isArray(body?.texts)
    ? body.texts.slice(0, MAX_TEXTS).filter((t: unknown): t is string => typeof t === "string" && t.length <= MAX_TEXT_LEN)
    : [];
  if (!texts.length) return NextResponse.json({ translations: {} });

  return NextResponse.json({ translations: await translateMany(texts, source, target) });
}
