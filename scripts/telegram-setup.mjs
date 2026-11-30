import { createInterface } from "node:readline/promises";
import qr from "qrcode-terminal";
import { Writable } from "node:stream";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { pair, savePairing } from "./telegram-pair.mjs";

async function setup() {
  if (!process.stdin.isTTY)
    throw new Error(
      "Abre Conectar Telegram.cmd en una ventana de terminal interactiva.",
    );
  const out = new Writable({
    write(chunk, encoding, next) {
      if (!hidden) process.stdout.write(chunk, encoding);
      next();
    },
  });
  let hidden = false;
  const rl = createInterface({
    input: process.stdin,
    output: out,
    terminal: true,
  });
  const abort = new AbortController();
  rl.on("SIGINT", () => {
    abort.abort();
    rl.close();
  });
  try {
    console.log("\nALCANCE SOS  /  Conectar Telegram\n");
    console.log(
      "1. Abre https://t.me/BotFather y crea un bot con /newbot.\n   Si ya tienes un bot dedicado al proyecto, usa su token.",
    );
    process.stdout.write(
      "2. Pega el token y pulsa Enter (se oculta al escribir): ",
    );
    hidden = true;
    const token = (await rl.question("", { signal: abort.signal })).trim();
    hidden = false;
    console.log();
    if (!/^\d+:[\w-]{20,}$/.test(token))
      throw new Error("El formato del token no es válido.");
    const linked = await pair(
      token,
      (url) => {
        console.log(
          "\n3. Escanea el QR con el celular destinatario, abre Telegram y pulsa INICIAR.\n",
        );
        qr.generate(url, { small: true });
        console.log(url + "\n\nEsperando al celular (hasta tres minutos)…");
      },
      undefined,
      abort.signal,
    );
    const safeName = linked.name
      .replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, "")
      .slice(0, 80);
    const answer = await rl.question(
      "¿Guardar el chat de " + safeName + " como destinatario? [s/N] ",
      { signal: abort.signal },
    );
    if (!["s", "si", "sí"].includes(answer.trim().toLowerCase())) {
      console.log("Configuración anterior conservada.");
      return;
    }
    const key = randomBytes(12).toString("base64url");
    await savePairing(
      fileURLToPath(new URL("../.dev.vars.telegram", import.meta.url)),
      token,
      linked.chatId,
      key,
    );
    console.log("\nCelular vinculado. Tu clave del presentador es: " + key);
    console.log(
      "Guárdala. En el visor abre Configuración, elige Telegram del cuidador e introduce la clave.\nPulsa Enviar SOS por Telegram para hacer la prueba.\n",
    );
  } finally {
    hidden = false;
    rl.close();
  }
}
setup().catch((e) => {
  console.error(
    e.name === "AbortError" ? "Configuración cancelada." : e.message,
  );
  process.exitCode = 1;
});
