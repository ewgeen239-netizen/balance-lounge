// Default settings of «Balans smaku», the shisha mix finder (/smaki): the
// flavour lists per strength, proportions, featured mixes and where it shows.
// The admin "Smaki shishy" tab overrides any of it (MixerConfig in the DB);
// these values are used until something is saved there.
//
// - `strength` matches the shisha items in the admin menu by name (Light,
//   Medium, Strong/Hard, Cigar), so the finder can show their prices.
// - Flavour names are brand names and stay as written in every language.
// - Each group has a `family`; the finder never puts two flavours of the same
//   family in one mix, and uses it for colour and sweetness (see lib/mixer).

export type StrengthId = "light" | "medium" | "hard" | "cigar";

export type Family =
  | "ziola" | "owoc" | "jagoda" | "cytrus" | "deser" | "napoj" | "mleko"
  | "egzot" | "gastro" | "herbata" | "tyton" | "alko";

export type FlavourGroup = { name: string; family: Family; flavours: string[] };

export const STRENGTHS: { id: StrengthId; label: string; level: number; menuNames: string[] }[] = [
  { id: "light", label: "Light", level: 1, menuNames: ["light"] },
  { id: "medium", label: "Medium", level: 2, menuNames: ["medium"] },
  { id: "hard", label: "Hard", level: 3, menuNames: ["hard", "strong"] },
  { id: "cigar", label: "Cigar", level: 4, menuNames: ["cigar"] },
];

export const SHISHA_MENU: Record<StrengthId, FlavourGroup[]> = {
  light: [
    { name: "Ziołowe i świeże", family: "ziola", flavours: ["Trawa Cytrynowa", "Zielony Fresh", "Estragon", "Porzeczka Ziołowa", "Tajga", "Kaktus", "Mleko i Mięta", "Pop Star — Arbuz, Melon i Limonka Mięta"] },
    { name: "Owocowe", family: "owoc", flavours: ["Ananas", "Melon", "Jabłko Adama", "Nektarynka", "Papaja", "Soczysta Brzoskwinia", "Morela", "Suszone Śliwki", "Marakuja", "Liczi", "Karambola i Mango", "Puree Brzoskwiniowe", "Bez Czarny — Moroszka"] },
    { name: "Jagodowe", family: "jagoda", flavours: ["Poziomka", "Kruszona Borówka", "Sorbet z Czarnej Porzeczki", "Sorbet Jagodowy", "Malina", "Borówka", "Malina, Czerwona Porzeczka i Borówka", "Granat i Wiśnia", "Agrest", "Malina i Wiśnia", "Cukierki Jagodowe", "Berberys"] },
    { name: "Cytrusowe i kwaśne", family: "cytrus", flavours: ["Cytryna", "Gazowany Napój Cytrynowy", "Krwawa Pomarańcza i Bergamotka", "Kwaśne Cytrusy", "Limoncello", "Lemoniada Pinokio", "Rokitnik i Pomarańcza"] },
    { name: "Deserowe", family: "deser", flavours: ["Pistacjowa Rolada", "Belgijskie Gofry", "Marcepan", "Tiramisu", "Bananowy Donut", "Deser Truskawkowy", "Pudding", "Słodkie Mleko", "Jagodowy Popcorn", "Dżem Rumiankowy", "Orzech Laskowy"] },
    { name: "Napoje i koktajle", family: "napoj", flavours: ["Winogronowy Napój", "Sok Jabłkowy", "Smoothie Kiwi", "Energetyk", "Smoothie Tropikalne", "Piña Colada", "Napój Truskawkowy", "Free Cuba — Cola-Cytryna", "Ice tea"] },
    { name: "Mleczne", family: "mleko", flavours: ["Mleko Brzoskwiniowe", "Słodkie Mleko", "Mleko i Mięta"] },
    { name: "Owocowe miksy", family: "egzot", flavours: ["Guawa i Truskawka", "Banan i Truskawka", "Melon, Morela i Wanilia", "Guawa i Wanilia", "Granat i Winogron"] },
  ],
  medium: [
    { name: "Ziołowe i świeże", family: "ziola", flavours: ["Zielona Herbata", "Jaśminowa Herbata", "Earl Grey", "Igły", "Bazylia", "Cane Mint", "Kosmiczne Kwiaty", "Kwiaty Bzu Czarnego", "Kwiaty Bzu Shock"] },
    { name: "Owocowe", family: "owoc", flavours: ["Ananas", "Brzoskwinia", "Gruszka", "Mango", "Banan", "Melon", "Marakuja", "Granat", "Zielone Jabłko", "Czerwone Jabłko", "Marula", "Bananapapa", "Ekzo Mango", "Tropic Jack", "Tropic Ray", "Cyber Kiwi", "Kaszmir Guawa", "Winogron Core", "Winogron Crystal"] },
    { name: "Jagodowe", family: "jagoda", flavours: ["Sok Wiśniowy", "Wiśnia Shock", "Czarna Porzeczka", "Czerwona Porzeczka", "Borówka", "Malina", "Żurawina", "Żurawina Shock", "Kwaśne Jagody i Leśne Owoce", "Leśne Owoce", "Jagody Pinkman", "Czerwone Winogrono Ruby", "Granat i Winogrono", "Arbuzy, Winogrona i Czarne Jagody", "Kwaśna Wiśnia", "Berry Grapefruit", "Lemoniada Jeżynowa"] },
    { name: "Cytrusowe", family: "cytrus", flavours: ["Cytryna i Limonka", "Cytryna", "Cytrusy", "Cytrynowy Tonic", "Grejpfrut", "Sorbet Jagodowo-Grejpfrutowy", "Melonada — Melonowa Lemoniada", "Egzotyczna Lemoniada", "Lemoniada Gruszkowa", "Pomarańcza i Mandarynka", "Pomarańcza Sycylijska", "Jabłko Shock", "Kwaśne Jabłko", "Kwaśne Cukierki Jabłkowe", "Kwaśne Cukierki Cytrynowe", "Mandarynka", "Pomelo"] },
    { name: "Deserowe", family: "deser", flavours: ["Dżem Truskawkowy", "Musli", "Sernik", "Chałwa", "Lizak Winogronowy", "Lizaki Miodowe", "Jabłkowe Cukierki", "Karmel", "Lody", "Cacao", "Ciasto Cytrynowe", "Choco Mięta", "Banan, Kokos i Karmel", "Wafle Cytrynowe", "Owsianka"] },
    { name: "Gastronomiczne", family: "gastro", flavours: ["Krwawa Mery", "Bazylia", "Kukurydza Papryka", "Top Truskawka Kukurydza Lód", "Krem Kukurydziany"] },
    { name: "Napoje i koktajle", family: "napoj", flavours: ["Energetyk", "Juicy Smoothie", "Koktajl z Arbuza i Jagód", "Czerwona Herbata", "Cola", "Mirinda", "Mango Sling", "Kokosowy Napój", "Herbata z Rokitnikiem", "Szampan z Berberysem", "Irish Cream", "Haribon", "Stopka", "Tipsy"] },
    { name: "Egzotyczne miksy", family: "egzot", flavours: ["Sou-Sop", "Mango i Marakuja", "Truskawka i Liczi", "Mango, Marakuja, Liczi i Róża", "Aloe, Różowa Guawa", "Grejpfrut, Truskawka i Kiwi", "Porzeczka, Pomarańcza i Winogrono", "Mieszanka Tropikalna"] },
  ],
  hard: [
    { name: "Ziołowe i świeże", family: "ziola", flavours: ["Miętowa Pastylka", "Cane Mięta", "Perfumowana Mięta", "Kaktus", "Ogórek z Lawendą", "Igły", "Czarny Bez"] },
    { name: "Owocowe", family: "owoc", flavours: ["Brzoskwinia", "Zielone Jabłko", "Kiwi", "Ananas", "Guawa", "Poziomka", "Arbuz", "Banan", "Nektarynka", "Morela", "Jackfruit", "Tropikalny", "Mango", "Tropikalna Oranżada", "Yuzu", "Kwiat Pomarańczy"] },
    { name: "Jagodowe", family: "jagoda", flavours: ["Wiśnia", "Berberys", "Czarna Porzeczka", "Czerwona Porzeczka", "Waniliowe Jagody"] },
    { name: "Cytrusowe", family: "cytrus", flavours: ["Cytryna", "Cytrusy", "Grejpfrut", "Mandarynka", "Pomelo"] },
    { name: "Deserowe", family: "deser", flavours: ["Wanilia", "Baileys", "Kakao", "Krem-Soda", "Wiśnia w Czekoladzie", "Orzech z Imbirem", "Aksamit"] },
    { name: "Gastronomiczne", family: "gastro", flavours: ["Orzech z Imbirem", "Podwójne Jabłko"] },
    { name: "Herbaciane i kwiatowe", family: "herbata", flavours: ["Czarna Herbata", "Róża", "Kwiaty, Granat i Herbata"] },
    { name: "Owocowe miksy", family: "egzot", flavours: ["Gruszka z Arbuzem", "Melon z Jagodami"] },
  ],
  cigar: [
    { name: "Liście tytoniowe i profile cygarowe", family: "tyton", flavours: ["San Andrés", "P.A. Broadleaf", "Mahalajati", "Connecticut", "Zaghloul"] },
    { name: "Ziołowe i kwiatowe", family: "ziola", flavours: ["Melisa", "Lawenda"] },
    { name: "Jagodowe", family: "jagoda", flavours: ["Czarna Porzeczka"] },
    { name: "Gastronomiczne", family: "gastro", flavours: ["Czurczchela", "Guma Orbit", "Oliwka"] },
    { name: "Alkoholowe i specjalne", family: "alko", flavours: ["Koniak", "Jenever", "Nitro", "Spirit"] },
  ],
};

export const STRENGTH_IDS: StrengthId[] = ["light", "medium", "hard", "cigar"];
export const FAMILIES: Family[] = ["ziola", "owoc", "jagoda", "cytrus", "deser", "napoj", "mleko", "egzot", "gastro", "herbata", "tyton", "alko"];

/** A mix the venue recommends, shown on the home page. */
export type FeaturedMix = { name: string; strength: StrengthId; parts: { name: string; pct: number }[] };

export type MixerSettings = {
  /** Entry card above the shisha cards in the menu. */
  showInMenu: boolean;
  /** Featured-mixes plaque on the home page. */
  showOnHome: boolean;
  menu: Record<StrengthId, FlavourGroup[]>;
  /** Flavours temporarily out of stock: listed, never suggested. */
  unavailable: Record<StrengthId, string[]>;
  /** Proportions (%) — classic, the fresher/sweeter take, and the signature with the master's note. */
  shares: { classic: number[]; alt: number[]; signature: number[] };
  /** Name of the signature mix; a number is added after it. */
  signatureName: string;
  /** Families used only as the master's 10% accent, never as a heart or background. */
  accentFamilies: Family[];
  featured: FeaturedMix[];
};

export const DEFAULT_MIXER: MixerSettings = {
  showInMenu: true,
  showOnHome: true,
  menu: SHISHA_MENU,
  unavailable: { light: [], medium: [], hard: [], cigar: [] },
  shares: { classic: [50, 30, 20], alt: [45, 35, 20], signature: [45, 30, 15, 10] },
  signatureName: "Balance No.",
  accentFamilies: ["gastro"],
  featured: [
    { name: "Letni Pinokio", strength: "light", parts: [{ name: "Lemoniada Pinokio", pct: 50 }, { name: "Soczysta Brzoskwinia", pct: 30 }, { name: "Zielony Fresh", pct: 20 }] },
    { name: "Wiśniowe tropiki", strength: "medium", parts: [{ name: "Ekzo Mango", pct: 50 }, { name: "Kwaśna Wiśnia", pct: 30 }, { name: "Cane Mint", pct: 20 }] },
    { name: "Czekoladowy wieczór", strength: "hard", parts: [{ name: "Wiśnia w Czekoladzie", pct: 45 }, { name: "Czarna Herbata", pct: 35 }, { name: "Mandarynka", pct: 20 }] },
  ],
};
