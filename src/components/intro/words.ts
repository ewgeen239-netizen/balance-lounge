// Words of the intro, in the languages the site is written in.

/** sessionStorage flag: this visit already saw the intro. */
export const SEEN_KEY = "balance_intro_seen";

export type CaptionKey =
  | "vase" | "water" | "shaft" | "bowl" | "hose" | "coals" | "smoke" | "glass" | "pour" | "garnish" | "evening"
  | "welcome" | "skip";

export const CAPTIONS: Record<"pl" | "en" | "ru" | "ua" | "de", Record<CaptionKey, string>> = {
  pl: {
    vase: "Polerujemy kryształ", water: "Nalewamy wodę", shaft: "Składamy shishę", bowl: "Nabijamy tytoń",
    hose: "Podłączamy wąż", coals: "Rozpalamy węgle", smoke: "Pierwszy dym", glass: "Chłodzimy szkło",
    pour: "Mieszamy koktajl", garnish: "Ostatni szlif", evening: "Przygotowujemy Twój wieczór", welcome: "Witamy w Balance", skip: "Pomiń",
  },
  en: {
    vase: "Polishing the crystal", water: "Pouring the water", shaft: "Assembling the shisha", bowl: "Packing the bowl",
    hose: "Fitting the hose", coals: "Lighting the coals", smoke: "First smoke", glass: "Chilling the glass",
    pour: "Mixing the cocktail", garnish: "The final touch", evening: "Preparing your evening", welcome: "Welcome to Balance", skip: "Skip",
  },
  ru: {
    vase: "Полируем хрусталь", water: "Наливаем воду", shaft: "Собираем кальян", bowl: "Забиваем чашу",
    hose: "Подключаем шланг", coals: "Разжигаем угли", smoke: "Первый дым", glass: "Охлаждаем бокал",
    pour: "Смешиваем коктейль", garnish: "Последний штрих", evening: "Готовим ваш вечер", welcome: "Добро пожаловать в Balance", skip: "Пропустить",
  },
  ua: {
    vase: "Поліруємо кришталь", water: "Наливаємо воду", shaft: "Збираємо кальян", bowl: "Забиваємо чашу",
    hose: "Під’єднуємо шланг", coals: "Розпалюємо вугілля", smoke: "Перший дим", glass: "Охолоджуємо келих",
    pour: "Змішуємо коктейль", garnish: "Останній штрих", evening: "Готуємо ваш вечір", welcome: "Ласкаво просимо до Balance", skip: "Пропустити",
  },
  de: {
    vase: "Kristall polieren", water: "Wasser einfüllen", shaft: "Shisha zusammensetzen", bowl: "Kopf befüllen",
    hose: "Schlauch anschließen", coals: "Kohle anzünden", smoke: "Erster Rauch", glass: "Glas kühlen",
    pour: "Cocktail mixen", garnish: "Der letzte Schliff", evening: "Wir bereiten Ihren Abend vor", welcome: "Willkommen im Balance", skip: "Überspringen",
  },
};

// Welcome line for the video intro, in the language of the guest's device.
export const WELCOME: Record<string, string> = {
  pl: "Witamy w Balance", en: "Welcome to Balance", ru: "Добро пожаловать в Balance",
  ua: "Ласкаво просимо до Balance", de: "Willkommen im Balance", es: "Bienvenido a Balance",
  fr: "Bienvenue chez Balance", it: "Benvenuti da Balance", pt: "Bem-vindo ao Balance",
  tr: "Balance'a hoş geldiniz", cs: "Vítejte v Balance", nl: "Welkom bij Balance", zh: "欢迎来到 Balance",
};

/** First supported language from the device settings (uk → ua), else English. */
export function deviceLanguage(): string {
  const list = typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of list) {
    const code = tag.toLowerCase().split("-")[0];
    const l = code === "uk" ? "ua" : code;
    if (l in WELCOME) return l;
  }
  return "en";
}
