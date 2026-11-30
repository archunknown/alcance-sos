import { recipient } from "../../lib/telegram.js";

const reply = (status, body) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

export async function onRequest({ request, env }) {
  const configured = Boolean(
    env.TELEGRAM_BOT_TOKEN &&
      env.PRESENTER_KEY &&
      (env.DB || env.TELEGRAM_CHAT_ID),
  );
  let target = null;
  if (configured) {
    try {
      target = await recipient(env);
    } catch {
      return reply(503, {
        error: "Revisa la vinculación de la base de datos DB en Cloudflare.",
      });
    }
  }
  const ready = Boolean(configured && target);
  if (request.method === "GET")
    return reply(200, {
      ready,
      ...(env.DB ? { hosted: true, configured } : {}),
    });
  if (request.method !== "POST")
    return reply(405, { error: "Método no permitido." });
  if (!ready)
    return reply(503, {
      error: configured
        ? "Vincula primero un celular desde Configuración."
        : "Falta configurar Telegram.",
    });
  if (request.headers.get("authorization") !== "Bearer " + env.PRESENTER_KEY)
    return reply(403, { error: "Revisa la clave del presentador." });
  let point;
  try {
    point = await request.json();
  } catch {
    return reply(400, { error: "Formato inválido." });
  }
  if (
    !point ||
    !Number.isFinite(point.lat) ||
    Math.abs(point.lat) > 90 ||
    !Number.isFinite(point.lon) ||
    Math.abs(point.lon) > 180 ||
    !["demo", "device"].includes(point.source)
  )
    return reply(400, { error: "Ubicación inválida." });
  const coords = [point.lat, point.lon].map((n) => n.toFixed(6)).join(",");
  const source =
    point.source === "demo"
      ? "Punto de demostración"
      : "Ubicación del navegador";
  const text = [
    "ALCANCE SOS · Prueba de clase",
    "Se activó el botón de ayuda.",
    source,
    "https://maps.google.com/?q=" + coords,
  ].join("\n");
  try {
    const sent = await fetch(
      "https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: target.chat_id, text }),
        signal: AbortSignal.timeout(10000),
      },
    );
    const result = await sent.json();
    if (sent.ok && result.ok)
      return reply(200, {
        sent: true,
        ...(env.DB ? { recipient: target.name } : {}),
      });
    if (sent.status === 429)
      return reply(429, {
        error: "Telegram pide esperar antes de enviar otra alerta.",
      });
  } catch {
    /* A timeout cannot establish whether Telegram accepted the message. */
  }
  return reply(502, {
    error: "Envío sin confirmar. Revisa el chat antes de repetir.",
  });
}
