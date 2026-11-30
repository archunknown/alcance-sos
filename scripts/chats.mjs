const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error(
    "Completa TELEGRAM_BOT_TOKEN en .dev.vars y vuelve a intentarlo.",
  );
  process.exitCode = 1;
} else {
  try {
    const response = await fetch(
      "https://api.telegram.org/bot" + token + "/getUpdates",
      {
        method: "POST",
        signal: AbortSignal.timeout(12000),
      },
    );
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error();
    const chats = new Map();
    for (const update of data.result) {
      const chat = update.message?.chat;
      if (chat?.type === "private")
        chats.set(chat.id, chat.username || chat.first_name || "Chat privado");
    }
    for (const [id, name] of chats) console.log(name, id);
    if (!chats.size)
      console.log(
        "Escribe un mensaje al bot desde el celular y repite este comando.",
      );
  } catch {
    console.error(
      "No se pudo consultar el bot. Verifica el token, la conexión y que el bot no use un webhook.",
    );
    process.exitCode = 1;
  }
}
