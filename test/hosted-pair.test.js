import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { onRequest as pair } from "../functions/api/telegram.js";
import { onRequest as hook } from "../functions/api/telegram-hook.js";
import { onRequest as alert } from "../functions/api/alert.js";
import { webhookSecret, ensureSchema } from "../lib/telegram.js";

function settings(t) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  function prepare(sql) {
    let values = [];
    return {
      bind(...args) {
        values = args;
        return this;
      },
      first() {
        return sqlite.prepare(sql).get(...values) || null;
      },
      run() {
        return sqlite.prepare(sql).run(...values);
      },
    };
  }
  const DB = {
    prepare,
    batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map((s) => s.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
  return { DB, TELEGRAM_BOT_TOKEN: "test-token", PRESENTER_KEY: "class-key" };
}
const request = (path, method = "GET", body, key = "class-key") =>
  new Request("https://alcance.example" + path, {
    method,
    headers: { authorization: "Bearer " + key },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
function remote(t) {
  return t.mock.method(globalThis, "fetch", async (url) => {
    const method = url.split("/").at(-1);
    return Response.json({
      ok: true,
      result:
        method === "getMe"
          ? { username: "alcance_bot" }
          : method === "getWebhookInfo"
            ? { url: "" }
            : true,
    });
  });
}
async function receive(env, code, id = 123, name = "Compañero") {
  const r = new Request("https://alcance.example/api/telegram-hook", {
    method: "POST",
    headers: { "X-Telegram-Bot-Api-Secret-Token": await webhookSecret(env) },
    body: JSON.stringify({
      message: {
        text: "/start " + code,
        chat: { id, type: "private", first_name: name },
      },
    }),
  });
  return hook({ request: r, env });
}
test("vinculación HTTPS, QR, consumo único y sustitución del destinatario", async (t) => {
  const env = settings(t),
    fetch = remote(t);
  assert.equal(
    (
      await pair({
        request: request("/api/telegram", "POST", null, "wrong"),
        env,
      })
    ).status,
    403,
  );
  assert.equal(fetch.mock.callCount(), 0);
  const data = await (
    await pair({ request: request("/api/telegram", "POST"), env })
  ).json();
  assert.match(data.link, /^https:\/\/t.me\/alcance_bot\?start=/);
  assert.ok(data.qr.startsWith("data:image/svg+xml;base64,"));
  assert.equal((await receive(env, data.code)).status, 200);
  assert.equal(
    env.DB.prepare("SELECT chat_id FROM recipient").first().chat_id,
    "123",
  );
  await receive(env, data.code, 456, "Otro");
  assert.equal(
    env.DB.prepare("SELECT chat_id FROM recipient").first().chat_id,
    "123",
  );
  const second = await (
    await pair({ request: request("/api/telegram", "POST"), env })
  ).json();
  await receive(env, second.code, 456, "Otro");
  const status = await (
    await pair({ request: request("/api/telegram?code=" + second.code), env })
  ).json();
  assert.equal(status.recipient, "Otro");
  assert.equal(status.paired, true);
  let sent;
  fetch.mock.mockImplementation(async (_, options) => {
    sent = JSON.parse(options.body);
    return Response.json({ ok: true });
  });
  const response = await alert({
    env,
    request: request("/api/alert", "POST", {
      lat: -12,
      lon: -77,
      source: "demo",
      chat_id: "attacker",
    }),
  });
  assert.equal(response.status, 200);
  assert.equal(sent.chat_id, "456");
});
test("rechaza webhooks ajenos y códigos caducados", async (t) => {
  const env = settings(t);
  assert.equal(
    (
      await hook({
        env,
        request: request("/api/telegram-hook", "POST", { message: {} }),
      })
    ).status,
    403,
  );
  const code = "a".repeat(40);
  await ensureSchema(env);
  env.DB.prepare("INSERT INTO pairing VALUES (?,?)")
    .bind(code, Date.now() - 1000)
    .run();
  await receive(env, code);
  assert.equal(env.DB.prepare("SELECT * FROM recipient").first(), null);
});
