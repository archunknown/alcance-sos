import { randomBytes } from "node:crypto";
import { writeFile, rename, rm } from "node:fs/promises";

export async function telegramCall(token, method, body = {}, signal) {
  let response;
  try {
    response = await fetch(
      "https://api.telegram.org/bot" + token + "/" + method,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.any([
          AbortSignal.timeout(((body.timeout || 0) + 15) * 1000),
          ...(signal ? [signal] : []),
        ]),
      },
    );
  } catch {
    signal?.throwIfAborted();
    throw new Error(
      "No se pudo llegar a Telegram. Comprueba la conexión a internet.",
    );
  }
  if (response.status === 401 || response.status === 404)
    throw new Error(
      "Telegram rechazó el token. Cópialo de nuevo desde BotFather.",
    );
  if (response.status === 409)
    throw new Error(
      "Otro servicio está recibiendo mensajes de este bot. Usa un bot dedicado a la maqueta.",
    );
  if (!response.ok)
    throw new Error(
      "Telegram no atendió la solicitud. Vuelve a intentarlo más tarde.",
    );
  const result = await response.json();
  if (!result.ok) throw new Error("Telegram no pudo completar la operación.");
  return result.result;
}

export async function pair(token, announce, call = telegramCall, signal) {
  const bot = await call(token, "getMe", {}, signal);
  if (!bot.is_bot || !/^[A-Za-z0-9_]+$/.test(bot.username))
    throw new Error("El token debe pertenecer a un bot de Telegram.");
  const hook = await call(token, "getWebhookInfo", {}, signal);
  if (hook.url)
    throw new Error(
      "Este bot ya tiene un webhook. Crea un bot dedicado para conservar la otra integración.",
    );
  const code = randomBytes(18).toString("base64url");
  announce("https://t.me/" + bot.username + "?start=" + code);
  const deadline = Date.now() + 180000;
  let offset = 0;
  while (Date.now() < deadline) {
    const updates = await call(
      token,
      "getUpdates",
      { offset, timeout: 8, allowed_updates: ["message"] },
      signal,
    );
    for (const update of updates) {
      offset = Math.max(offset, update.update_id + 1);
      const m = update.message;
      if (
        m?.chat?.type === "private" &&
        m.text === "/start " + code &&
        Number.isSafeInteger(m.chat.id)
      )
        return {
          chatId: String(m.chat.id),
          name: m.chat.first_name || m.chat.username || "Chat privado",
        };
    }
  }
  throw new Error(
    "El enlace caducó tras tres minutos. Vuelve a abrir el asistente para crear otro.",
  );
}

export async function savePairing(path, token, chatId, key) {
  const tmp = path + "." + randomBytes(8).toString("hex") + ".tmp";
  const data =
    "TELEGRAM_BOT_TOKEN=" +
    token +
    "\nTELEGRAM_CHAT_ID=" +
    chatId +
    "\nPRESENTER_KEY=" +
    key +
    "\n";
  try {
    await writeFile(tmp, data, { mode: 0o600, flag: "wx" });
    await rename(tmp, path);
  } finally {
    await rm(tmp, { force: true });
  }
}
