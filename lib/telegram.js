export const json = (status, body) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
export const authorized = (request, env) =>
  Boolean(env.PRESENTER_KEY) &&
  request.headers.get("authorization") === "Bearer " + env.PRESENTER_KEY;
export const hosted = (env) =>
  Boolean(env.DB && env.TELEGRAM_BOT_TOKEN && env.PRESENTER_KEY);
export const schema = [
  "CREATE TABLE IF NOT EXISTS recipient (id INTEGER PRIMARY KEY CHECK (id = 1), chat_id TEXT NOT NULL, name TEXT NOT NULL, pair_code TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS pairing (code TEXT PRIMARY KEY, expires INTEGER NOT NULL)",
];
export async function ensureSchema(env) {
  await env.DB.batch(schema.map((sql) => env.DB.prepare(sql)));
}
export async function recipient(env) {
  if (env.DB) {
    await ensureSchema(env);
    return env.DB.prepare(
      "SELECT chat_id, name, pair_code FROM recipient WHERE id = 1",
    ).first();
  }
  return env.TELEGRAM_CHAT_ID
    ? { chat_id: env.TELEGRAM_CHAT_ID, name: "Cuidador configurado" }
    : null;
}
export async function telegram(env, method, data = {}) {
  try {
    const r = await fetch(
      "https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/" + method,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(10000),
      },
    );
    const result = await r.json();
    if (!r.ok || !result.ok) throw new Error();
    return result.result;
  } catch {
    throw new Error(
      "Telegram no respondió. Revisa el token y la conexión antes de repetir.",
    );
  }
}
export async function webhookSecret(env) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(env.TELEGRAM_BOT_TOKEN + "\n" + env.PRESENTER_KEY),
  );
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
