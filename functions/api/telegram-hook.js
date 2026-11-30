import { hosted, json, webhookSecret } from "../../lib/telegram.js";

export async function onRequest({ request, env }) {
  if (request.method !== "POST")
    return json(405, { error: "Método no permitido." });
  if (
    !hosted(env) ||
    request.headers.get("X-Telegram-Bot-Api-Secret-Token") !==
      (await webhookSecret(env))
  )
    return json(403, { error: "Acceso no autorizado." });
  let update;
  try {
    update = await request.json();
  } catch {
    return json(400, { error: "Formato inválido." });
  }
  const message = update?.message,
    match = message?.text?.match(/^\/start ([a-f0-9]{40})$/);
  if (
    !match ||
    message.chat?.type !== "private" ||
    !Number.isSafeInteger(message.chat.id)
  )
    return json(200, { ok: true });
  const name = String(
    message.chat.first_name || message.chat.username || "Cuidador",
  ).slice(0, 80);
  try {
    // D1 executes this batch as one transaction. A code is consumed once.
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO recipient (id,chat_id,name,pair_code)
        SELECT 1,?,?,code FROM pairing WHERE code = ? AND expires > ?
        ON CONFLICT(id) DO UPDATE SET chat_id=excluded.chat_id,name=excluded.name,pair_code=excluded.pair_code`,
      ).bind(String(message.chat.id), name, match[1], Date.now()),
      env.DB.prepare("DELETE FROM pairing WHERE code = ?").bind(match[1]),
    ]);
    return json(200, { ok: true });
  } catch {
    return json(503, { error: "No se pudo guardar el destinatario." });
  }
}
