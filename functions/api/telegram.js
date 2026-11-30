import QRCode from "qrcode-terminal/vendor/QRCode/index.js";
import {
  authorized,
  hosted,
  json,
  recipient,
  telegram,
  webhookSecret,
} from "../../lib/telegram.js";

function qrImage(url) {
  const code = new QRCode(-1, 1);
  code.addData(url);
  code.make();
  const size = code.getModuleCount(),
    rects = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (code.isDark(y, x))
        rects.push(
          '<rect x="' +
            (x + 4) +
            '" y="' +
            (y + 4) +
            '" width="1" height="1"/>',
        );
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    (size + 8) +
    " " +
    (size + 8) +
    '" shape-rendering="crispEdges"><path fill="white" d="M0 0H' +
    (size + 8) +
    "V" +
    (size + 8) +
    'H0z"/><g fill="black">' +
    rects.join("") +
    "</g></svg>";
  return "data:image/svg+xml;base64," + btoa(svg);
}
export async function onRequest({ request, env }) {
  if (!authorized(request, env))
    return json(403, { error: "Revisa la clave compartida del equipo." });
  if (!hosted(env))
    return json(503, {
      error:
        "Falta conectar la base de datos DB y configurar los secretos de Telegram en Cloudflare.",
    });
  try {
    await recipient(env);
    const url = new URL(request.url);
    if (request.method === "GET") {
      const current = await recipient(env),
        code = url.searchParams.get("code");
      const pending = code
        ? await env.DB.prepare("SELECT expires FROM pairing WHERE code = ?")
            .bind(code)
            .first()
        : null;
      return json(200, {
        recipient: current?.name || null,
        paired: Boolean(code && current?.pair_code === code),
        expired:
          Boolean(code && !pending && current?.pair_code !== code) ||
          Boolean(pending && pending.expires <= Date.now()),
      });
    }
    if (request.method !== "POST")
      return json(405, { error: "Método no permitido." });
    if (url.protocol !== "https:")
      return json(400, {
        error:
          "La vinculación web necesita la dirección HTTPS publicada. Para localhost usa Conectar Telegram.cmd.",
      });
    const bot = await telegram(env, "getMe");
    if (!/^[A-Za-z0-9_]+$/.test(bot.username))
      return json(502, { error: "El bot no tiene un usuario válido." });
    const hookURL = url.origin + "/api/telegram-hook";
    const hook = await telegram(env, "getWebhookInfo");
    if (hook.url && hook.url !== hookURL)
      return json(409, {
        error:
          "El bot está vinculado a otra dirección. Usa su web original o un bot dedicado a esta publicación.",
      });
    await telegram(env, "setWebhook", {
      url: hookURL,
      secret_token: await webhookSecret(env),
      allowed_updates: ["message"],
    });
    const code = Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    const expires = Date.now() + 180000;
    await env.DB.batch([
      env.DB.prepare("DELETE FROM pairing WHERE expires <= ?").bind(Date.now()),
      env.DB.prepare("INSERT INTO pairing (code, expires) VALUES (?, ?)").bind(
        code,
        expires,
      ),
    ]);
    const link = "https://t.me/" + bot.username + "?start=" + code;
    return json(200, { code, link, qr: qrImage(link), expires });
  } catch (e) {
    return json(503, {
      error: e.message.startsWith("Telegram")
        ? e.message
        : "No se pudo acceder a la configuración. Revisa la vinculación de DB en Cloudflare.",
    });
  }
}
