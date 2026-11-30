import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/alert.js";

const env = {
  TELEGRAM_BOT_TOKEN: "test",
  TELEGRAM_CHAT_ID: "test-chat",
  PRESENTER_KEY: "test-key",
};
const point = { lat: -12.04637, lon: -77.04276, source: "demo" };
function post(body = point, key = env.PRESENTER_KEY, settings = env) {
  return onRequest({
    request: new Request("http://localhost/api/alert", {
      method: "POST",
      headers: { Authorization: "Bearer " + key },
      body: JSON.stringify(body),
    }),
    env: settings,
  });
}
test("el ensayo no necesita secretos y el envío real exige configuración", async () => {
  const state = await onRequest({
    request: new Request("http://localhost/api/alert"),
    env: {},
  });
  assert.deepEqual(await state.json(), { ready: false });
  assert.equal((await post(point, "", {})).status, 503);
});
test("comprueba al presentador y las coordenadas antes de enviar", async () => {
  assert.equal((await post(point, "otra")).status, 403);
  for (const bad of [
    null,
    { ...point, lat: 94 },
    { ...point, lon: "Lima" },
    { ...point, source: "inventada" },
  ])
    assert.equal((await post(bad)).status, 400);
});
test("solo envía al chat configurado y señala el origen de las coordenadas", async (t) => {
  let payload;
  const remote = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.telegram.org/bottest/sendMessage");
    payload = JSON.parse(init.body);
    return Response.json({ ok: true });
  });
  const response = await post({ ...point, chat_id: "otro" });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { sent: true });
  assert.equal(remote.mock.callCount(), 1);
  assert.equal(payload.chat_id, "test-chat");
  assert.match(payload.text, /Punto de demostración/);
  assert.ok(payload.text.endsWith("?q=-12.046370,-77.042760"));
});
test("un error de Telegram nunca se presenta como éxito", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("error", { status: 502 }),
  );
  assert.equal((await post()).status, 502);
});
