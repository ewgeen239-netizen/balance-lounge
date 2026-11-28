// «Balans smaku» — picks three shisha mixes from the flavours on offer. The
// lists and proportions come from the settings (admin "Smaki shishy" tab,
// defaults in content/shishaFlavors). Pure functions, no React.
//
// Every flavour gets a sweetness (0 fresh/sour … 1 sweet) and a colour, derived
// from its group's family and a few words in its name. A mix never uses two
// flavours of the same family: there is always a heart, a background and a
// contrast note.

import { STRENGTH_IDS, type Family, type FeaturedMix, type MixerSettings, type StrengthId } from "@/content/shishaFlavors";

export type Flavour = { name: string; family: Family; group: string; s: number; color: string };
export type Part = { flavour: Flavour; pct: number; twist?: boolean };
export type MixKind = "classic" | "fresher" | "sweeter" | "signature";
export type Mix = { kind: MixKind; name: string; strength: StrengthId; parts: Part[]; code: string; families: Family[] };

const FAMILY_SWEET: Record<Family, number> = {
  ziola: 0.18, cytrus: 0.22, herbata: 0.3, tyton: 0.25, gastro: 0.35, alko: 0.45,
  jagoda: 0.55, owoc: 0.62, napoj: 0.6, egzot: 0.66, mleko: 0.78, deser: 0.85,
};
const FAMILY_COLOR: Record<Family, string> = {
  ziola: "#8fe3c0", cytrus: "#f4e04d", herbata: "#c9a46a", tyton: "#8a5a3a", gastro: "#d9b26a", alko: "#b06a3a",
  jagoda: "#c2304d", owoc: "#ffa53b", napoj: "#7fd0e8", egzot: "#ff8f6b", mleko: "#f3e4cc", deser: "#d8913f",
};
const SOURER = /kwaśn|kwasn|cytryn|limon|grejpfrut|pomelo|tonic|shock|yuzu|agrest|żurawin|berberys/i;
const SWEETER = /cukier|lizak|karmel|słodk|miód|miod|wanili|lody|sernik|dżem|donut|gofr|pudding|marcepan|cacao|kakao|czekolad|cream|baileys|krem|chałw|popcorn|haribo/i;
const COOLER = /mięt|miet|mint|lód|ice|fresh|ogórek|igły|tajga|pastylk/i;
const COLORS: [RegExp, string][] = [
  [/mięt|mint|fresh|lód|igły|tajga|pastylk|melisa/i, "#8fe3c0"],
  [/kakao|cacao|czekolad|kawa|cola|koniak|tiramisu|cuba/i, "#7b4a2e"],
  [/grejpfrut|pomelo/i, "#ff7a6b"],
  [/malin|wiśn|wisn|granat|żurawin|berberys|krwaw|porzeczka czerwona|czerwona porzeczka|ruby|mery/i, "#d42a4a"],
  [/borówk|jagod|jeżyn|winogron|czarna porzeczk|czarnej porzeczk|bez|lawend|śliwk/i, "#6b5fd0"],
  [/arbuz|truskaw|poziomk|guaw|liczi|róż|pinkman/i, "#ff6f7d"],
  [/brzoskwin|nektaryn|morel/i, "#ffb38a"],
  [/mango|papaj|pomarańcz|mandaryn|rokitnik|marakuj|tropic|oranżad|mirinda|sling/i, "#ffa53b"],
  [/limonk|kiwi|jabłk|jablk|agrest|aloe|zielon|bazyli|estragon|kaktus|ogórek|oliwk|gruszk|earl|herbat/i, "#a6d96a"],
  [/ananas|banan|yuzu|cytryn|lemon|limoncell|melon|kukurydz|karambol|marula/i, "#f4d84d"],
  [/karmel|miód|miod|chałw|orzech|wafl|gofr|musli|owsiank|donut|popcorn|marcepan/i, "#d8913f"],
  [/pistacj/i, "#b9d48b"],
  [/mlek|lody|sernik|pudding|cream|kokos|baileys|krem|aksamit|wanili|colada/i, "#f3dfb3"],
  [/san andr|broadleaf|connecticut|zaghloul|mahalajati/i, "#8a5a3a"],
];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function traits(name: string, family: Family) {
  let s = FAMILY_SWEET[family];
  if (SOURER.test(name)) s -= 0.15;
  if (SWEETER.test(name)) s += 0.15;
  if (COOLER.test(name)) s -= 0.12;
  const color = COLORS.find(([re]) => re.test(name))?.[1] ?? FAMILY_COLOR[family];
  return { s: clamp(s, 0.03, 0.97), color };
}

const cache = new WeakMap<MixerSettings, Partial<Record<StrengthId, Flavour[]>>>();

/** Every flavour of one strength, each once (a name listed in two groups keeps its first group). */
export function allFlavours(cfg: MixerSettings, strength: StrengthId): Flavour[] {
  const byStrength = cache.get(cfg) ?? {};
  cache.set(cfg, byStrength);
  const hit = byStrength[strength];
  if (hit) return hit;
  const seen = new Set<string>();
  const out: Flavour[] = [];
  for (const g of cfg.menu[strength] ?? []) {
    for (const name of g.flavours) {
      if (seen.has(name)) continue;
      seen.add(name);
      out.push({ name, family: g.family, group: g.name, ...traits(name, g.family) });
    }
  }
  return (byStrength[strength] = out);
}

/** Flavours that can be suggested today (out-of-stock ones left out). */
export function flavoursOf(cfg: MixerSettings, strength: StrengthId): Flavour[] {
  const off = new Set((cfg.unavailable[strength] ?? []).map((n) => n.toLowerCase()));
  const all = allFlavours(cfg, strength);
  return off.size ? all.filter((f) => !off.has(f.name.toLowerCase())) : all;
}

export const totalFlavours = (cfg: MixerSettings) => STRENGTH_IDS.reduce((n, s) => n + allFlavours(cfg, s).length, 0);

/** Colour and sweetness of any flavour name (a name missing from the lists gets neutral traits). */
export function flavourByName(cfg: MixerSettings, strength: StrengthId, name: string): Flavour {
  return allFlavours(cfg, strength).find((f) => f.name.toLowerCase() === name.trim().toLowerCase())
    ?? { name, family: "owoc", group: "", s: 0.5, color: "#c9a46a" };
}

// ---------- exclusions ("bez …") ----------
export type ExclusionId = "mint" | "milk" | "coffee" | "citrus" | "verySweet";
export const EXCLUSIONS: ExclusionId[] = ["mint", "milk", "coffee", "citrus", "verySweet"];
function excluded(f: Flavour, ex: Set<ExclusionId>) {
  if (ex.has("mint") && /mięt|miet|mint/i.test(f.name)) return true;
  if (ex.has("milk") && (f.family === "mleko" || /mlek|cream|baileys|lody|sernik|krem|aksamit/i.test(f.name))) return true;
  if (ex.has("coffee") && /kaw|tiramisu|cacao|kakao|irish/i.test(f.name)) return true;
  if (ex.has("citrus") && (f.family === "cytrus" || /cytryn|limon|grejpfrut|pomelo|pomarańcz|mandaryn/i.test(f.name))) return true;
  if (ex.has("verySweet") && f.s > 0.85) return true;
  return false;
}

// ---------- mood text → taste point ----------
export type MoodTag =
  | "holiday" | "calm" | "party" | "date" | "fresh" | "sweet" | "citrus" | "fruity"
  | "stronger" | "cigar" | "warming" | "surprise" | "light";
const RULES: [RegExp, { t?: number; k?: number; tag: MoodTag; boost?: Family }][] = [
  [/lat|morz|plaż|plaz|wakac|лет|мор|пляж|summer|beach|sommer|meer|strand/i, { t: 0.55, k: 0, tag: "holiday" }],
  [/prac|relaks|odpoc|spok|chill|zmęcz|работ|робот|отдых|спокой|спокі|устал|відпоч|втом|arbeit|entspann|ruhig/i, { t: 0.32, k: 0, tag: "calm" }],
  [/urodz|impre|ekip|przyjac|znajom|party|друз|вечерин|день рожд|днюх|friends|birthday|geburtstag|freunde/i, { t: 0.66, k: 1, tag: "party" }],
  [/rand|romant|свидан|романт|побачен|date|romantisch/i, { t: 0.78, k: 1, tag: "date" }],
  [/śwież|swiez|orzeźw|mięt|miet|chłod|свеж|мят|холод|свіж|м'ят|fresh|mint|frisch|minze/i, { t: 0.14, tag: "fresh" }],
  [/słod|slod|deser|ciast|сладк|десерт|солодк|sweet|dessert|süß|suess/i, { t: 0.86, tag: "sweet" }],
  [/kwaś|kwas|cytr|кисл|цитрус|sour|citrus|sauer|zitrus/i, { t: 0.2, tag: "citrus" }],
  [/owoc|фрукт|ягод|jagod|fruit|berry|frucht|beere/i, { t: 0.6, tag: "fruity" }],
  [/mocn|kopn|креп|міцн|strong|hard|stark/i, { k: 2, tag: "stronger" }],
  [/cygar|whisk|koniak|сигар|виски|коньяк|cigar|zigarre/i, { k: 3, tag: "cigar" }],
  [/zim|herbat|przypraw|cynamon|rozgrz|зим|чай|прян|согре|winter|spice|tee|würz/i, { t: 0.6, k: 1, tag: "warming", boost: "herbata" }],
  [/now|zaskocz|eksper|inaczej|нов|удив|здивуй|surprise|überrasch|neu/i, { tag: "surprise", boost: "gastro" }],
  [/lekk|delik|лёгк|легк|light|leicht/i, { k: 0, tag: "light" }],
];
export function readMood(text: string) {
  const ts: number[] = [], ks: number[] = [], tags: MoodTag[] = [];
  let boost: Family | null = null;
  for (const [re, r] of RULES) {
    if (!re.test(text)) continue;
    if (r.t != null) ts.push(r.t);
    if (r.k != null) ks.push(r.k);
    tags.push(r.tag);
    if (r.boost) boost = r.boost;
  }
  return {
    t: ts.length ? ts.reduce((a, b) => a + b, 0) / ts.length : 0.55,
    level: ks.length ? Math.max(...ks) : 1,
    tags: Array.from(new Set(tags)),
    boost,
  };
}

// ---------- mixes ----------
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(list: Flavour[], t: number, fams: Set<Family>, names: Set<string>, rand: () => number, jitter: number) {
  for (const strict of [true, false]) {
    let best: Flavour | null = null, bs = -9;
    for (const f of list) {
      if (names.has(f.name) || (strict && fams.has(f.family))) continue;
      const sc = 1 - Math.abs(f.s - t) + (rand() - 0.5) * jitter;
      if (sc > bs) { bs = sc; best = f; }
    }
    if (best) return best;
  }
  return null;
}

// Bold, unusual families (corn & paprika, Bloody Mary…) only ever come as the
// master's accent — which ones is a setting.
function compose(all: Flavour[], accentOnly: Set<Family>, t: number, contrastT: number, shares: number[], rand: () => number, avoidBase: string[], twistFams?: Family[]): Part[] {
  const main = all.filter((f) => !accentOnly.has(f.family));
  const list = main.length >= 4 ? main : all;
  const fams = new Set<Family>(), names = new Set(avoidBase);
  const parts: Part[] = [];
  const add = (f: Flavour | null, pct: number) => { if (!f) return; parts.push({ flavour: f, pct }); fams.add(f.family); names.add(f.name); };
  add(pick(list, t, fams, names, rand, 0.22), shares[0]);
  avoidBase.forEach((n) => names.delete(n)); // another mix's base may still appear here as a supporting note
  if (parts[0]) names.add(parts[0].flavour.name);
  add(pick(list, clamp(t + (rand() - 0.5) * 0.2), fams, names, rand, 0.25), shares[1]);
  add(pick(list, contrastT, fams, names, rand, 0.25), shares[2]);
  if (twistFams && shares[3]) {
    const pool = all.filter((f) => twistFams.includes(f.family) && !names.has(f.name) && !fams.has(f.family));
    if (pool.length) parts.push({ flavour: pool[Math.floor(rand() * pool.length)], pct: shares[3], twist: true });
    else if (parts[0]) parts[0].pct += shares[3];
  }
  // A short list (e.g. Cigar) may yield fewer flavours: hand the missing share to the heart.
  const sum = parts.reduce((n, p) => n + p.pct, 0);
  if (parts[0] && sum < 100) parts[0].pct += 100 - sum;
  return parts;
}

function codeFor(parts: Part[]) {
  let h = 7;
  for (const p of parts) for (const ch of p.flavour.name + p.pct) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return "BAL-" + String(1000 + (h % 9000));
}

/** Three mixes for a taste point: t = 0 fresh … 1 sweet, at one strength. `seed` gives other proposals. */
export function buildMixes(opts: { cfg: MixerSettings; t: number; strength: StrengthId; exclude: Set<ExclusionId>; seed: number; boost?: Family | null }): Mix[] {
  const { cfg, t, strength, exclude, seed, boost } = opts;
  const rand = rng(seed * 7919 + Math.round(t * 100) + STRENGTH_IDS.indexOf(strength) * 1000);
  const accentOnly = new Set(cfg.accentFamilies);
  const { classic, alt, signature } = cfg.shares;
  const all = flavoursOf(cfg, strength);
  let list = all.filter((f) => !excluded(f, exclude));
  if (list.length < 4) list = all;
  const far = t > 0.5 ? t - 0.4 : t + 0.4;
  const shift = t >= 0.5 ? -0.26 : 0.26;
  if (!list.length) return [];
  const A = compose(list, accentOnly, t, far, classic, rand, []);
  const B = compose(list, accentOnly, clamp(t + shift), clamp(far + shift * 0.5), alt, rand, A[0] ? [A[0].flavour.name] : []);
  const twist: Family[] = boost ? [boost, ...accentOnly, "herbata", "egzot", "alko", "ziola"] : [...accentOnly, "herbata", "egzot", "alko", "ziola", "tyton"];
  const C = compose(list, accentOnly, clamp(t + (rand() - 0.5) * 0.15), far, signature, rand, [A[0], B[0]].filter(Boolean).map((p) => p!.flavour.name), twist);
  const no = 1 + Math.floor(rand() * 19);
  const mk = (kind: MixKind, parts: Part[], name?: string): Mix => ({
    kind, strength, parts, code: codeFor(parts),
    name: name ?? parts.slice(0, 2).map((p) => p.flavour.name).join(" & "),
    families: parts.map((p) => p.flavour.family),
  });
  return [mk("classic", A), mk(shift < 0 ? "fresher" : "sweeter", B), mk("signature", C, `${cfg.signatureName.trim() || "Balance No."} ${no}`)];
}

/** Where a mix sits between fresh (0) and sweet (1). */
export const mixSweetness = (m: Mix) => m.parts.reduce((s, p) => s + p.flavour.s * p.pct, 0) / 100;

/** Nearest flavours to a point — the live preview under the taste compass. */
export function nearest(cfg: MixerSettings, strength: StrengthId, t: number, exclude: Set<ExclusionId>, n = 4) {
  return flavoursOf(cfg, strength).filter((f) => !excluded(f, exclude)).sort((a, b) => Math.abs(a.s - t) - Math.abs(b.s - t)).slice(0, n);
}

/** A featured mix from the settings, as a full mix (colours, families, code). */
export function featuredToMix(cfg: MixerSettings, f: FeaturedMix): Mix {
  const parts = f.parts.map((p) => ({ flavour: flavourByName(cfg, f.strength, p.name), pct: p.pct }));
  return { kind: "classic", name: f.name, strength: f.strength, parts, code: codeFor(parts), families: parts.map((p) => p.flavour.family) };
}
