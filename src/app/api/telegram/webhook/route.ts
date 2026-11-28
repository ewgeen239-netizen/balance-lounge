import { NextResponse } from "next/server";
import { telegramCall, reservationSummary, editAllReservationMessages, type TgMessageRef } from "@/lib/notify";
import { confirmReservation, cancelReservation, freeTablesForDate, notifyGuestConfirmed } from "@/lib/reservationActions";
import { LARGE_GROUP, TABLES } from "@/lib/tables";
import { prisma } from "@/lib/db";
import { handleWizard, handleWizardReply, isWizardCallback, startKeyboard } from "@/lib/tgWizard";
import { timingSafeEqual } from "crypto";
import { cleanCaption, photoOf, storeTelegramPhoto } from "@/lib/dailyPhoto";

const VALID_TABLE_NOS = new Set(TABLES.map((t) => t.no));

const sameSecret = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

// Telegram delivers messages and button presses here. Secured by a secret token
// set on the webhook (Telegram echoes it in this header) plus a chat-id
// allowlist: only the staff chats in TELEGRAM_CHAT_ID can do anything.
export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || !sameSecret(req.headers.get("x-telegram-bot-api-secret-token") ?? "", secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const update = await req.json().catch(() => null);
  const allow = (process.env.TELEGRAM_CHAT_ID ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  // No allowlist = nobody: an unset variable must never open the bot to everyone.
  const allowed = (chatId: unknown) => allow.includes(String(chatId ?? ""));

  // A fixed caption ("Edit" in Telegram) follows the photo onto the site.
  const edited = update?.edited_message;
  if (edited && allowed(edited.chat?.id) && photoOf(edited)) {
    await prisma.dailyPhoto.updateMany({
      where: { tgChatId: String(edited.chat.id), tgMessageId: Number(edited.message_id) },
      data: { caption: cleanCaption(edited.caption) },
    });
    return NextResponse.json({ ok: true });
  }

  const msg = update?.message;

  // A photo (with a caption) from staff → «Zdjęcie dnia» on the home page.
  const photo = photoOf(msg);
  if (photo) {
    if (!allowed(msg.chat?.id)) return NextResponse.json({ ok: true });
    await publishDailyPhoto(msg, photo, new URL(req.url).origin);
    return NextResponse.json({ ok: true });
  }

  // Text commands: staff can enter a booking straight from the chat.
  if (msg?.text) {
    const from = String(msg.chat?.id ?? "");
    if (!allowed(from)) return NextResponse.json({ ok: true });

    // Reply to the wizard's "name?" prompt → create the booking.
    const replyTo = msg.reply_to_message?.text as string | undefined;
    if (replyTo && (await handleWizardReply(from, replyTo, String(msg.text)))) {
      return NextResponse.json({ ok: true });
    }

    await handleCommand(from, String(msg.text).trim());
    return NextResponse.json({ ok: true });
  }

  const cb = update?.callback_query;
  if (!cb) return NextResponse.json({ ok: true }); // ignore other updates
  const chatId = String(cb.message?.chat?.id ?? "");
  if (!allowed(chatId)) {
    await telegramCall("answerCallbackQuery", { callback_query_id: cb.id, text: "Brak uprawnień." });
    return NextResponse.json({ ok: true });
  }

  const cbData = String(cb.data ?? "");

  // «Zdjęcie dnia»: take a published photo off the site.
  if (cbData.startsWith("pod:hide:")) {
    const photoId = Number(cbData.slice("pod:hide:".length));
    const done = Number.isInteger(photoId) && (await prisma.dailyPhoto.updateMany({ where: { id: photoId }, data: { hidden: true } })).count > 0;
    await telegramCall("answerCallbackQuery", { callback_query_id: cb.id, text: done ? "Zdjęcie usunięte ze strony." : "Nie znaleziono zdjęcia." });
    if (done) await telegramCall("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
    return NextResponse.json({ ok: true });
  }

  // Button-driven new-booking wizard.
  if (isWizardCallback(cbData)) {
    const toast = await handleWizard(cb.message.chat.id, cb.message.message_id, cbData);
    await telegramCall("answerCallbackQuery", { callback_query_id: cb.id, ...(toast ? { text: toast } : {}) });
    return NextResponse.json({ ok: true });
  }

  const parts = cbData.split(":");
  const action = parts[0];
  const id = Number(parts[1]);
  const ack = (text?: string) => telegramCall("answerCallbackQuery", { callback_query_id: cb.id, ...(text ? { text } : {}) });

  if (!Number.isInteger(id)) {
    await ack();
    return NextResponse.json({ ok: true });
  }

  const editMessage = (text: string, replyMarkup?: unknown) =>
    telegramCall("editMessageText", {
      chat_id: cb.message.chat.id,
      message_id: cb.message.message_id,
      text,
      parse_mode: "HTML",
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });

  // Terminal update: rewrite the alert in EVERY chat it was sent to (cross-account
  // sync), so a confirm/reject from one staff account shows on all the others.
  const syncAll = async (reservation: { tgMessages?: string } | null, text: string) => {
    let refs: TgMessageRef[] = [];
    try { refs = JSON.parse(reservation?.tgMessages || "[]"); } catch { /* ignore */ }
    if (refs.length) await editAllReservationMessages(refs, text);
    else await editMessage(text); // fallback: only the acting message
  };

  // ── Step 1: "Przyjmij" → show the table picker (does not confirm yet) ──
  if (action === "confirm") {
    const r = await prisma.reservation.findUnique({ where: { id } });
    if (!r) { await ack("Nie znaleziono rezerwacji."); return NextResponse.json({ ok: true }); }

    const free = await freeTablesForDate(r.date, r.id);
    const big = r.guests >= LARGE_GROUP;
    // Tie the choice to party size: tables that seat the group (+ terrace for big
    // groups). If nothing fits, fall back to every free table for the day.
    const fitting = free
      .filter((t) => t.seats >= r.guests || (t.outdoor && big))
      .sort((a, b) => a.seats - b.seats);
    const list = fitting.length ? fitting : free;

    const rows: { text: string; callback_data: string }[][] = [];
    for (let i = 0; i < list.length; i += 4) {
      rows.push(list.slice(i, i + 4).map((t) => ({
        text: `${t.outdoor ? "🌿" : ""}${t.no}·${t.seats}os`,
        callback_data: `table:${r.id}:${t.no}`,
      })));
    }
    rows.push([
      { text: "✅ Bez stołu", callback_data: `notable:${r.id}` },
      { text: "❌ Odrzuć", callback_data: `cancel:${r.id}` },
    ]);
    await ack();
    const note = fitting.length
      ? `🪑 <b>Wolne stoły na ${r.date}</b> pod 👥 ${r.guests} os.:`
      : `🪑 <b>Brak stołu na tylu osób.</b> Wszystkie wolne na ${r.date}:`;
    await editMessage(`${reservationSummary(r)}\n\n${note}`, { inline_keyboard: rows });
    return NextResponse.json({ ok: true });
  }

  // ── Step 2: a table was chosen → confirm + assign + notify ──
  if (action === "table") {
    const tableNo = Number(parts[2]);
    const res = await confirmReservation(id, Number.isInteger(tableNo) ? tableNo : undefined);
    if (!res.ok || !res.reservation) { await ack("Nie znaleziono rezerwacji."); return NextResponse.json({ ok: true }); }
    await ack(res.alreadyConfirmed ? `Stół ${tableNo} przypisany.` : `Przyjęta ✅ Stół ${tableNo} — powiadomienie wysłane.`);
    await syncAll(res.reservation, `${reservationSummary(res.reservation)}\n\n✅ <b>PRZYJĘTA</b> · Stół ${tableNo}`);
    return NextResponse.json({ ok: true });
  }

  // Confirm without a table.
  if (action === "notable") {
    const res = await confirmReservation(id);
    if (!res.ok || !res.reservation) { await ack("Nie znaleziono rezerwacji."); return NextResponse.json({ ok: true }); }
    await ack(res.alreadyConfirmed ? "Już przyjęta." : "Przyjęta ✅ — powiadomienie wysłane.");
    await syncAll(res.reservation, `${reservationSummary(res.reservation)}\n\n✅ <b>PRZYJĘTA</b>`);
    return NextResponse.json({ ok: true });
  }

  // Reject.
  if (action === "cancel") {
    const res = await cancelReservation(id);
    if (!res.ok || !res.reservation) { await ack("Nie znaleziono rezerwacji."); return NextResponse.json({ ok: true }); }
    await ack("Odrzucona ❌");
    await syncAll(res.reservation, `${reservationSummary(res.reservation)}\n\n❌ <b>ODRZUCONA</b>`);
    return NextResponse.json({ ok: true });
  }

  await ack();
  return NextResponse.json({ ok: true });
}

/** Stores a staff photo and puts it on the home page as «Zdjęcie dnia». */
async function publishDailyPhoto(msg: any, photo: NonNullable<ReturnType<typeof photoOf>>, origin: string): Promise<void> {
  const chatId = msg.chat.id;
  const reply = (text: string, extra: Record<string, unknown> = {}) =>
    telegramCall("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", reply_to_message_id: msg.message_id, ...extra });

  const stored = await storeTelegramPhoto(photo);
  if ("error" in stored) {
    const why = stored.error === "too_large" ? "Plik jest za duży (max 10 MB)." : stored.error === "not_image" ? "To nie jest zdjęcie JPG/PNG/WebP." : "Nie udało się pobrać zdjęcia, spróbuj jeszcze raz.";
    await reply(`⚠️ ${why}`);
    return;
  }
  const row = await prisma.dailyPhoto.create({
    data: { url: stored.url, caption: cleanCaption(msg.caption), tgChatId: String(chatId), tgMessageId: Number(msg.message_id) },
  });
  await reply(
    "📸 <b>Zdjęcie dnia jest na stronie głównej.</b>\nPodpis zmienisz, edytując wiadomość w Telegramie.",
    {
      reply_markup: {
        inline_keyboard: [[
          { text: "👀 Zobacz", url: `${origin}/#zdjecie-dnia` },
          { text: "🗑 Usuń ze strony", callback_data: `pod:hide:${row.id}` },
        ]],
      },
    },
  );
}

const HELP = [
  "🗓 <b>Rezerwacje — BALANCE</b>",
  "",
  "Naciśnij przycisk poniżej i wybieraj: dzień → godzina → liczba osób → stół.",
  "Na końcu wpiszesz tylko imię gościa.",
  "",
  "Dla wprawnych — jedną komendą:",
  "<code>/rezerwacja jutro 20:00 4 Jan 500100200 5</code>",
  "",
  "📸 <b>Zdjęcie dnia</b>: wyślij tu zdjęcie z podpisem — pojawi się na stronie głównej.",
].join("\n");

function dayOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Handles chat commands: /start, /help and /rezerwacja. */
async function handleCommand(chatId: string, text: string): Promise<void> {
  const send = (t: string) => telegramCall("sendMessage", { chat_id: chatId, text: t, parse_mode: "HTML" });
  const cmd = text.split(/\s+/)[0].toLowerCase().replace(/@.*$/, "");

  const menu = () =>
    telegramCall("sendMessage", { chat_id: chatId, text: HELP, parse_mode: "HTML", reply_markup: startKeyboard() });

  if (cmd === "/start" || cmd === "/help" || cmd === "/pomoc") return void (await menu());
  if (cmd !== "/rezerwacja" && cmd !== "/new" && cmd !== "/nowa") return;

  const args = text.split(/\s+/).slice(1);
  // Bare /rezerwacja → open the button wizard instead of explaining the syntax.
  if (args.length === 0) return void (await menu());
  if (args.length < 4) return void (await send("⚠️ Za mało danych.\n\n" + HELP));

  let [date, time, guestsRaw, ...rest] = args;
  const lower = date.toLowerCase();
  if (lower === "dzis" || lower === "dziś" || lower === "today") date = dayOffset(0);
  else if (lower === "jutro" || lower === "tomorrow") date = dayOffset(1);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return void (await send("⚠️ Zła data. Użyj RRRR-MM-DD, „dzis” lub „jutro”."));
  if (!/^\d{1,2}:\d{2}$/.test(time)) return void (await send("⚠️ Zła godzina. Użyj HH:MM, np. 20:00."));
  time = time.padStart(5, "0");

  const guests = Number(guestsRaw);
  if (!Number.isInteger(guests) || guests < 1 || guests > 60) return void (await send("⚠️ Zła liczba gości."));

  // Trailing 1–24 is the table number; a longer digit run is the phone.
  let tableNo: number | null = null;
  if (rest.length > 1 && /^\d{1,2}$/.test(rest[rest.length - 1])) {
    const n = Number(rest[rest.length - 1]);
    if (VALID_TABLE_NOS.has(n)) { tableNo = n; rest = rest.slice(0, -1); }
  }
  const phone = rest.length > 1 && /^[+\d][\d\s-]{5,}$/.test(rest[rest.length - 1]) ? rest.pop()! : "";
  const name = rest.join(" ").trim();
  if (name.length < 2) return void (await send("⚠️ Podaj imię gościa."));

  if (tableNo) {
    const busy = await prisma.reservation.findFirst({
      where: { date, tableNo, status: { in: ["confirmed", "seated"] } },
      select: { time: true, name: true },
    });
    if (busy) await send(`⚠️ Uwaga: stół ${tableNo} jest już zajęty (${busy.time} ${busy.name}). Zapisuję mimo to.`);
  }

  const reservation = await prisma.reservation.create({
    data: { date, time, guests, name, phone, email: "", comment: "", zone: "", tableNo, status: "confirmed" },
  });
  await notifyGuestConfirmed(reservation);

  await send(
    `✅ <b>Rezerwacja dodana</b>\n\n` +
      `👤 ${name}\n📅 ${date}, ${time}\n👥 ${guests} os.` +
      (tableNo ? `\n🪑 Stół ${tableNo}` : "") +
      (phone ? `\n📞 ${phone}` : "") +
      `\n\n🆔 #${reservation.id} — widoczna w panelu na stronie.`
  );
}
