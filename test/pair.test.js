import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pair, savePairing } from "../scripts/telegram-pair.mjs";

test("vincula sólo el chat privado que abrió el enlace de esta sesión", async () => {
  let code;
  const chat = { type: "private", id: 52, first_name: "Demo" };
  const message = (id, chat, text) => ({
    update_id: id,
    message: { chat, text },
  });
  const call = async (_token, method, body) => {
    if (method === "getMe")
      return { is_bot: true, username: "alcance_test_bot" };
    if (method === "getWebhookInfo") return { url: "" };
    if (!body.offset)
      return [
        message(3, chat, "/start viejo"),
        message(4, { ...chat, type: "group" }, "/start " + code),
      ];
    assert.equal(body.offset, 5);
    return [message(5, chat, "/start " + code)];
  };
  const result = await pair(
    "test",
    (url) => {
      code = new URL(url).searchParams.get("start");
    },
    call,
  );
  assert.deepEqual(result, { chatId: "52", name: "Demo" });
});
test("conserva el webhook de un bot en uso", async () => {
  await assert.rejects(
    pair(
      "test",
      () => assert.fail(),
      async (_, m) =>
        m === "getMe"
          ? { is_bot: true, username: "test_bot" }
          : { url: "https://example.test/hook" },
    ),
    /webhook/,
  );
});
test("guarda y sustituye una vinculación local completa", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "alcance-pair-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "pairing");
  await savePairing(path, "old", "1", "old-key");
  await savePairing(path, "new", "2", "new-key");
  assert.equal(
    await readFile(path, "utf8"),
    "TELEGRAM_BOT_TOKEN=new\nTELEGRAM_CHAT_ID=2\nPRESENTER_KEY=new-key\n",
  );
});
