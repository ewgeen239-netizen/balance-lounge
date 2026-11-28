// Settings of «Balans smaku» as saved in the admin "Smaki shishy" tab, merged
// over the defaults. Anything malformed or missing falls back to the default,
// so a bad save can never take the finder down.

import { prisma } from "@/lib/db";
import {
  DEFAULT_MIXER, FAMILIES, STRENGTH_IDS,
  type Family, type FeaturedMix, type FlavourGroup, type MixerSettings, type StrengthId,
} from "@/content/shishaFlavors";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isFamily = (v: unknown): v is Family => typeof v === "string" && (FAMILIES as string[]).includes(v);
const isStrength = (v: unknown): v is StrengthId => typeof v === "string" && (STRENGTH_IDS as string[]).includes(v);

function names(v: unknown, max = 400): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const x of v) {
    const n = str(x, 80);
    if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); out.push(n); }
    if (out.length >= max) break;
  }
  return out;
}

/** Proportions: whole percents ≥ 5 that add up to 100, else the default. */
function shares(v: unknown, fallback: number[]): number[] {
  if (!Array.isArray(v) || v.length !== fallback.length) return fallback;
  const n = v.map((x) => Math.round(Number(x)));
  return n.every((x) => Number.isFinite(x) && x >= 5 && x <= 90) && n.reduce((a, b) => a + b, 0) === 100 ? n : fallback;
}

export function sanitizeMixer(input: unknown): MixerSettings {
  const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const d = DEFAULT_MIXER;

  const menu = {} as Record<StrengthId, FlavourGroup[]>;
  const unavailable = {} as Record<StrengthId, string[]>;
  const rawMenu = (b.menu && typeof b.menu === "object" ? b.menu : null) as Record<string, unknown> | null;
  const rawOff = (b.unavailable && typeof b.unavailable === "object" ? b.unavailable : {}) as Record<string, unknown>;
  for (const s of STRENGTH_IDS) {
    const groups = rawMenu && Array.isArray(rawMenu[s])
      ? (rawMenu[s] as unknown[]).slice(0, 20).flatMap((g) => {
          const o = (g && typeof g === "object" ? g : {}) as Record<string, unknown>;
          const name = str(o.name, 60);
          const flavours = names(o.flavours, 80);
          return name && flavours.length ? [{ name, family: isFamily(o.family) ? o.family : "owoc", flavours }] : [];
        })
      : null;
    menu[s] = groups ?? d.menu[s];
    unavailable[s] = names(rawOff[s]);
  }

  const rawShares = (b.shares && typeof b.shares === "object" ? b.shares : {}) as Record<string, unknown>;
  const featured: FeaturedMix[] = Array.isArray(b.featured)
    ? (b.featured as unknown[]).slice(0, 3).flatMap((f) => {
        const o = (f && typeof f === "object" ? f : {}) as Record<string, unknown>;
        const name = str(o.name, 60);
        const parts = (Array.isArray(o.parts) ? o.parts : []).slice(0, 4).flatMap((p) => {
          const q = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
          const n = str(q.name, 80), pct = Math.round(Number(q.pct));
          return n && pct >= 5 && pct <= 90 ? [{ name: n, pct }] : [];
        });
        return name && isStrength(o.strength) && parts.length >= 2 && parts.reduce((a, p) => a + p.pct, 0) === 100
          ? [{ name, strength: o.strength, parts }]
          : [];
      })
    : d.featured;

  return {
    showInMenu: typeof b.showInMenu === "boolean" ? b.showInMenu : d.showInMenu,
    showOnHome: typeof b.showOnHome === "boolean" ? b.showOnHome : d.showOnHome,
    menu,
    unavailable,
    shares: {
      classic: shares(rawShares.classic, d.shares.classic),
      alt: shares(rawShares.alt, d.shares.alt),
      signature: shares(rawShares.signature, d.shares.signature),
    },
    signatureName: str(b.signatureName, 30) || d.signatureName,
    accentFamilies: Array.isArray(b.accentFamilies) ? Array.from(new Set((b.accentFamilies as unknown[]).filter(isFamily))) : d.accentFamilies,
    featured,
  };
}

export async function getMixerSettings(): Promise<MixerSettings> {
  try {
    const row = await prisma.mixerConfig.findUnique({ where: { id: 1 } });
    return sanitizeMixer(row ? JSON.parse(row.data) : {});
  } catch {
    return DEFAULT_MIXER;
  }
}
