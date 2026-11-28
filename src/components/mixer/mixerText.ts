import type { T } from "@/components/menu/MenuBrowser";
import type { Family } from "@/content/shishaFlavors";
import type { ExclusionId, MixKind, MoodTag } from "@/lib/mixer";

// «Balans smaku» copy, hand-written in the languages the site writes by hand
// (pl, ru, en, ua); the others translate automatically from Polish.

export const L = {
  eyebrow: { pl: "Balans smaku", ru: "Баланс вкуса", en: "Flavour balance", ua: "Баланс смаку" },
  startTitle: { pl: "Nie wiesz, co zapalić? Zważymy to razem.", ru: "Не знаете, что выбрать? Взвесим вместе.", en: "Not sure what to smoke? Let's weigh it up together.", ua: "Не знаєте, що обрати? Зважимо разом." },
  startLead: {
    pl: "{n} smaków w karcie. Opisz wieczór albo wskaż smak na kompasie — dobierzemy trzy miksy z tego, co mamy.",
    ru: "{n} вкусов в карте. Опишите вечер или отметьте вкус на компасе — подберём три микса из того, что есть.",
    en: "{n} flavours on our list. Describe your evening or point at a taste on the compass — we'll put together three mixes from what we have.",
    ua: "{n} смаків у карті. Опишіть вечір або позначте смак на компасі — підберемо три мікси з того, що є.",
  },
  pathMood: { pl: "Opisz wieczór", ru: "Опишите вечер", en: "Describe your evening", ua: "Опишіть вечір" },
  pathMoodSub: { pl: "„Po pracy, coś świeżego”, „urodziny z ekipą” — zrozumiemy nastrój.", ru: "«После работы, что-то свежее», «день рождения с друзьями» — поймём настроение.", en: "“After work, something fresh”, “birthday with friends” — we'll get the mood.", ua: "«Після роботи, щось свіже», «день народження з друзями» — зрозуміємо настрій." },
  pathCompass: { pl: "Kompas smaku", ru: "Компас вкуса", en: "Flavour compass", ua: "Компас смаку" },
  pathCompassSub: { pl: "Przesuń punkt między świeżym a słodkim, lekkim a mocnym.", ru: "Передвиньте точку между свежим и сладким, лёгким и крепким.", en: "Move the point between fresh and sweet, light and strong.", ua: "Пересуньте точку між свіжим і солодким, легким і міцним." },
  pathAll: { pl: "Wszystkie smaki", ru: "Все вкусы", en: "All flavours", ua: "Усі смаки" },
  pathAllSub: { pl: "Pełna lista według mocy, z wyszukiwarką.", ru: "Полный список по крепости, с поиском.", en: "The full list by strength, with search.", ua: "Повний список за міцністю, з пошуком." },
  saved: { pl: "Twoje zapisane miksy", ru: "Ваши сохранённые миксы", en: "Your saved mixes", ua: "Ваші збережені мікси" },
  back: { pl: "Wróć", ru: "Назад", en: "Back", ua: "Назад" },
  moodTitle: { pl: "Jaki ma być ten wieczór?", ru: "Каким должен быть этот вечер?", en: "What kind of evening is it?", ua: "Яким має бути цей вечір?" },
  moodLabel: { pl: "Twoimi słowami", ru: "Своими словами", en: "In your own words", ua: "Своїми словами" },
  moodPh: { pl: "np. po ciężkim dniu, chcę coś świeżego i lekkiego", ru: "например: после тяжёлого дня, хочу что-то свежее и лёгкое", en: "e.g. after a long day, something fresh and light", ua: "наприклад: після важкого дня, хочу щось свіже й легке" },
  strength: { pl: "Moc", ru: "Крепость", en: "Strength", ua: "Міцність" },
  auto: { pl: "Auto", ru: "Авто", en: "Auto", ua: "Авто" },
  without: { pl: "Bez czego?", ru: "Без чего?", en: "Leave out", ua: "Без чого?" },
  weigh: { pl: "Zważ mój mix", ru: "Взвесить мой микс", en: "Weigh my mix", ua: "Зважити мій мікс" },
  compassTitle: { pl: "Gdzie dziś jest Twój smak?", ru: "Где сегодня ваш вкус?", en: "Where is your taste today?", ua: "Де сьогодні ваш смак?" },
  compassAria: { pl: "Kompas smaku. Strzałki przesuwają punkt: w lewo świeżej, w prawo słodziej, w dół mocniej.", ru: "Компас вкуса. Стрелки двигают точку: влево — свежее, вправо — слаще, вниз — крепче.", en: "Flavour compass. Arrow keys move the point: left fresher, right sweeter, down stronger.", ua: "Компас смаку. Стрілки рухають точку: ліворуч — свіжіше, праворуч — солодше, вниз — міцніше." },
  fresh: { pl: "świeżo", ru: "свежо", en: "fresh", ua: "свіжо" },
  sweet: { pl: "słodko", ru: "сладко", en: "sweet", ua: "солодко" },
  q1: { pl: "cytrusy · mięta", ru: "цитрусы · мята", en: "citrus · mint", ua: "цитрус · м'ята" },
  q2: { pl: "owoce · desery", ru: "фрукты · десерты", en: "fruit · desserts", ua: "фрукти · десерти" },
  q3: { pl: "zioła · herbata", ru: "травы · чай", en: "herbs · tea", ua: "трави · чай" },
  q4: { pl: "liść · koniak", ru: "лист · коньяк", en: "leaf · cognac", ua: "лист · коньяк" },
  near: { pl: "Blisko tego punktu", ru: "Рядом с этой точкой", en: "Close to this point", ua: "Поруч із цією точкою" },
  wait: { pl: "Chwileczkę", ru: "Секунду", en: "One moment", ua: "Хвилинку" },
  w1: { pl: "Szukamy smaków w naszej karcie", ru: "Ищем вкусы в нашей карте", en: "Looking through our flavour list", ua: "Шукаємо смаки в нашій карті" },
  w2: { pl: "Łączymy różne rodziny smaków", ru: "Сочетаем разные семейства вкусов", en: "Pairing different flavour families", ua: "Поєднуємо різні родини смаків" },
  w3: { pl: "Ważymy proporcje", ru: "Взвешиваем пропорции", en: "Weighing the proportions", ua: "Зважуємо пропорції" },
  resultEyebrow: { pl: "Balans osiągnięty", ru: "Баланс найден", en: "Balance found", ua: "Баланс знайдено" },
  resultMood: { pl: "Trzy miksy na ten wieczór", ru: "Три микса на этот вечер", en: "Three mixes for tonight", ua: "Три мікси на цей вечір" },
  resultCompass: { pl: "Trzy miksy z Twojego punktu", ru: "Три микса из вашей точки", en: "Three mixes from your point", ua: "Три мікси з вашої точки" },
  masterNote: { pl: "nuta mistrza", ru: "нота мастера", en: "master's note", ua: "нота майстра" },
  heart: { pl: "serce", ru: "основа", en: "heart", ua: "основа" },
  background: { pl: "tło", ru: "фон", en: "background", ua: "фон" },
  contrast: { pl: "kontrast", ru: "контраст", en: "contrast", ua: "контраст" },
  showMaster: { pl: "Pokaż mistrzowi", ru: "Показать мастеру", en: "Show the shisha master", ua: "Показати майстру" },
  save: { pl: "Zapisz miks", ru: "Сохранить микс", en: "Save mix", ua: "Зберегти мікс" },
  rule: {
    pl: "Zasada Balance: w jednym miksie nie łączymy jagód z jagodami ani cytrusów z cytrusami — zawsze jest serce, tło i kontrast. Trójkąt pod paskiem pokazuje, gdzie miks leży między świeżym a słodkim.",
    ru: "Правило Balance: в одном миксе не сочетаем ягоды с ягодами и цитрусы с цитрусами — всегда есть основа, фон и контраст. Треугольник под полосой показывает, где микс находится между свежим и сладким.",
    en: "The Balance rule: we never pair berries with berries or citrus with citrus in one mix — there's always a heart, a background and a contrast. The triangle under the bar shows where the mix sits between fresh and sweet.",
    ua: "Правило Balance: в одному міксі не поєднуємо ягоди з ягодами чи цитрусові з цитрусовими — завжди є основа, фон і контраст. Трикутник під смугою показує, де мікс між свіжим і солодким.",
  },
  reroll: { pl: "Inne propozycje", ru: "Другие варианты", en: "Other suggestions", ua: "Інші варіанти" },
  restart: { pl: "Zacznij od nowa", ru: "Начать заново", en: "Start over", ua: "Почати знову" },
  allTitle: { pl: "Wszystkie smaki", ru: "Все вкусы", en: "All flavours", ua: "Усі смаки" },
  search: { pl: "Szukaj smaku…", ru: "Найти вкус…", en: "Search flavours…", ua: "Знайти смак…" },
  noResults: { pl: "Nie ma takiego smaku w tej mocy. Spróbuj innej mocy albo innego słowa.", ru: "Такого вкуса нет в этой крепости. Попробуйте другую крепость или другое слово.", en: "No such flavour at this strength. Try another strength or another word.", ua: "Такого смаку немає в цій міцності. Спробуйте іншу міцність або інше слово." },
  forMaster: { pl: "Dla mistrza shishy", ru: "Для кальянного мастера", en: "For the shisha master", ua: "Для кальянного майстра" },
  byAi: { pl: "Dobrane przez AI", ru: "Собрано нейросетью", en: "Put together by AI", ua: "Зібрано нейромережею" },
  table: { pl: "Stolik nr", ru: "Стол №", en: "Table no.", ua: "Стіл №" },
  orderNote: { pl: "Pokaż ten ekran mistrzowi shishy — przygotuje dokładnie ten mix.", ru: "Покажите этот экран кальянному мастеру — он приготовит именно этот микс.", en: "Show this screen to the shisha master — they'll prepare exactly this mix.", ua: "Покажіть цей екран кальянному майстру — він приготує саме цей мікс." },
  done: { pl: "Gotowe", ru: "Готово", en: "Done", ua: "Готово" },
  menuEntryTitle: { pl: "Nie wiesz, który smak wybrać?", ru: "Не знаете, какой вкус выбрать?", en: "Not sure which flavour to pick?", ua: "Не знаєте, який смак обрати?" },
  menuEntrySub: { pl: "{n} smaków · dobierzemy trzy miksy pod Twój wieczór", ru: "{n} вкусов · подберём три микса под ваш вечер", en: "{n} flavours · we'll suggest three mixes for your evening", ua: "{n} смаків · підберемо три мікси під ваш вечір" },
  homeTitle: { pl: "Miksy, które polecamy", ru: "Миксы, которые мы советуем", en: "Mixes we recommend", ua: "Мікси, які ми радимо" },
  homeLead: {
    pl: "Trzy ulubione połączenia naszych mistrzów shishy. Chcesz coś swojego? Opisz wieczór — dobierzemy mix z {n} smaków.",
    ru: "Три любимых сочетания наших кальянных мастеров. Хотите своё? Опишите вечер — подберём микс из {n} вкусов.",
    en: "Three favourite blends from our shisha masters. Want your own? Describe your evening and we'll match a mix from {n} flavours.",
    ua: "Три улюблені поєднання наших кальянних майстрів. Хочете своє? Опишіть вечір — підберемо мікс із {n} смаків.",
  },
  homeCta: { pl: "Dobierz swój mix", ru: "Подобрать свой микс", en: "Find your mix", ua: "Підібрати свій мікс" },
  recommended: { pl: "Polecany", ru: "Рекомендуем", en: "Recommended", ua: "Радимо" },
} satisfies Record<string, T>;

export const KIND: Record<MixKind, T> = {
  classic: { pl: "Klasyczny balans", ru: "Классический баланс", en: "Classic balance", ua: "Класичний баланс" },
  fresher: { pl: "Świeższy wariant", ru: "Посвежее", en: "Fresher take", ua: "Свіжіший варіант" },
  sweeter: { pl: "Słodszy wariant", ru: "Послаще", en: "Sweeter take", ua: "Солодший варіант" },
  signature: { pl: "Sygnatura Balance", ru: "Фирменный Balance", en: "Balance signature", ua: "Фірмовий Balance" },
};

export const FAMILY: Record<Family, T> = {
  ziola: { pl: "zioła i świeżość", ru: "травы и свежесть", en: "herbal & fresh", ua: "трави й свіжість" },
  owoc: { pl: "owocowe", ru: "фруктовые", en: "fruity", ua: "фруктові" },
  jagoda: { pl: "jagodowe", ru: "ягодные", en: "berry", ua: "ягідні" },
  cytrus: { pl: "cytrusowe", ru: "цитрусовые", en: "citrus", ua: "цитрусові" },
  deser: { pl: "deserowe", ru: "десертные", en: "dessert", ua: "десертні" },
  napoj: { pl: "napoje i koktajle", ru: "напитки и коктейли", en: "drinks & cocktails", ua: "напої та коктейлі" },
  mleko: { pl: "mleczne", ru: "молочные", en: "milky", ua: "молочні" },
  egzot: { pl: "owocowe miksy", ru: "фруктовые миксы", en: "fruit blends", ua: "фруктові мікси" },
  gastro: { pl: "gastronomiczne", ru: "гастрономические", en: "gastronomic", ua: "гастрономічні" },
  herbata: { pl: "herbaciane i kwiatowe", ru: "чайные и цветочные", en: "tea & floral", ua: "чайні та квіткові" },
  tyton: { pl: "liść tytoniowy", ru: "табачный лист", en: "tobacco leaf", ua: "тютюновий лист" },
  alko: { pl: "alkoholowe i specjalne", ru: "алкогольные и особые", en: "spirits & specials", ua: "алкогольні та особливі" },
};

export const EXCLUSION: Record<ExclusionId, T> = {
  mint: { pl: "bez mięty", ru: "без мяты", en: "no mint", ua: "без м'яти" },
  milk: { pl: "bez mlecznych", ru: "без молочных", en: "no milky ones", ua: "без молочних" },
  coffee: { pl: "bez kawy i kakao", ru: "без кофе и какао", en: "no coffee or cocoa", ua: "без кави й какао" },
  citrus: { pl: "bez cytrusów", ru: "без цитрусов", en: "no citrus", ua: "без цитрусових" },
  verySweet: { pl: "bez bardzo słodkich", ru: "без очень сладких", en: "nothing too sweet", ua: "без дуже солодких" },
};

export const MOOD: Record<MoodTag, T> = {
  holiday: { pl: "wakacyjnie", ru: "по-летнему", en: "holiday vibe", ua: "по-літньому" },
  calm: { pl: "na spokojnie", ru: "спокойно", en: "easy-going", ua: "спокійно" },
  party: { pl: "z ekipą", ru: "компанией", en: "with friends", ua: "з компанією" },
  date: { pl: "romantycznie", ru: "романтично", en: "romantic", ua: "романтично" },
  fresh: { pl: "świeżo", ru: "свежо", en: "fresh", ua: "свіжо" },
  sweet: { pl: "słodko", ru: "сладко", en: "sweet", ua: "солодко" },
  citrus: { pl: "cytrusowo", ru: "цитрусово", en: "citrusy", ua: "цитрусово" },
  fruity: { pl: "owocowo", ru: "фруктово", en: "fruity", ua: "фруктово" },
  stronger: { pl: "mocniej", ru: "покрепче", en: "stronger", ua: "міцніше" },
  cigar: { pl: "cygarowo", ru: "сигарно", en: "cigar-like", ua: "сигарно" },
  warming: { pl: "rozgrzewająco", ru: "согревающе", en: "warming", ua: "зігрівально" },
  surprise: { pl: "z zaskoczeniem", ru: "с сюрпризом", en: "something new", ua: "із сюрпризом" },
  light: { pl: "lekko", ru: "легко", en: "light", ua: "легко" },
};

/** Quick phrases under the text box: [short chip label, phrase added to the text]. */
export const QUICK: [T, T][] = [
  [{ pl: "Po pracy", ru: "После работы", en: "After work", ua: "Після роботи" }, { pl: "po pracy, na spokojnie", ru: "после работы, спокойно", en: "after work, easy-going", ua: "після роботи, спокійно" }],
  [{ pl: "Urodziny z ekipą", ru: "День рождения", en: "Birthday", ua: "День народження" }, { pl: "urodziny z ekipą", ru: "день рождения с друзьями", en: "birthday with friends", ua: "день народження з друзями" }],
  [{ pl: "Randka", ru: "Свидание", en: "A date", ua: "Побачення" }, { pl: "randka", ru: "свидание", en: "a date", ua: "побачення" }],
  [{ pl: "Jak latem nad morzem", ru: "Как летом на море", en: "Summer by the sea", ua: "Як улітку на морі" }, { pl: "jak latem nad morzem", ru: "как летом на море", en: "like summer by the sea", ua: "як улітку на морі" }],
  [{ pl: "Zimowo", ru: "По-зимнему", en: "Wintry", ua: "По-зимовому" }, { pl: "zimowo, coś rozgrzewającego", ru: "по-зимнему, что-то согревающее", en: "wintry, something warming", ua: "по-зимовому, щось зігрівальне" }],
  [{ pl: "Zaskoczcie mnie", ru: "Удивите меня", en: "Surprise me", ua: "Здивуйте мене" }, { pl: "zaskoczcie mnie", ru: "удивите меня", en: "surprise me", ua: "здивуйте мене" }],
];

export const TASTE_WORD: T[] = [
  { pl: "bardzo świeżo", ru: "очень свежо", en: "very fresh", ua: "дуже свіжо" },
  { pl: "świeżo, cytrusowo", ru: "свежо, цитрусово", en: "fresh, citrusy", ua: "свіжо, цитрусово" },
  { pl: "owocowo", ru: "фруктово", en: "fruity", ua: "фруктово" },
  { pl: "owocowo-słodko", ru: "фруктово-сладко", en: "fruity-sweet", ua: "фруктово-солодко" },
  { pl: "deserowo", ru: "десертно", en: "dessert-like", ua: "десертно" },
];
export const tasteWord = (t: number) => TASTE_WORD[t < 0.2 ? 0 : t < 0.4 ? 1 : t < 0.6 ? 2 : t < 0.8 ? 3 : 4];
