const $ = (id) => document.getElementById(id);
let poll;
async function api(path, key, method = "GET") {
  const r = await fetch(path, {
    method,
    headers: { Authorization: "Bearer " + key },
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "No se pudo consultar Telegram.");
  return data;
}
export function setupTelegramSettings(onReady) {
  const dialog = $("config"),
    status = $("pairStatus"),
    button = $("pairButton"),
    check = $("checkRecipient");
  let generation = 0,
    expires = 0;
  function stop() {
    generation++;
    clearTimeout(poll);
    $("pairLinkBox").hidden = true;
    button.disabled = false;
  }
  dialog.addEventListener("close", stop);
  $("key").addEventListener("input", stop);
  const getKey = () => {
    const key = $("key").value.trim();
    if (!key)
      throw new Error("Introduce primero la clave compartida del equipo.");
    return key;
  };
  check.onclick = async () => {
    stop();
    status.textContent = "Consultando destinatario…";
    try {
      const data = await api("/api/telegram", getKey());
      status.textContent = data.recipient
        ? "Destinatario actual · " + data.recipient
        : "Aún no hay un destinatario. Pulsa Vincular mi Telegram.";
      onReady(Boolean(data.recipient), data.recipient);
    } catch (e) {
      status.textContent = e.message;
    }
  };
  button.onclick = async () => {
    stop();
    const run = generation;
    button.disabled = true;
    status.textContent = "Preparando el enlace…";
    try {
      const key = getKey(),
        data = await api("/api/telegram", key, "POST");
      if (run !== generation) return;
      $("pairImage").src = data.qr;
      $("pairLink").href = data.link;
      $("pairLinkBox").hidden = false;
      expires = data.expires;
      status.textContent =
        "Escanea el QR o abre Telegram y pulsa Iniciar. El enlace dura tres minutos.";
      async function refresh() {
        if (run !== generation || !dialog.open) return;
        if (Date.now() > expires) {
          stop();
          status.textContent =
            "El enlace caducó. Pulsa Vincular mi Telegram para crear otro.";
          return;
        }
        try {
          const state = await api("/api/telegram?code=" + data.code, key);
          if (run !== generation) return;
          if (state.paired) {
            stop();
            onReady(true, state.recipient);
            status.textContent = "Destinatario vinculado · " + state.recipient;
            return;
          }
          if (state.expired) {
            stop();
            status.textContent =
              "El enlace ya fue usado o caducó. Puedes crear otro.";
            return;
          }
          poll = setTimeout(refresh, 2500);
        } catch (e) {
          stop();
          status.textContent = e.message;
        }
      }
      poll = setTimeout(refresh, 2000);
    } catch (e) {
      if (run === generation) {
        stop();
        status.textContent = e.message;
      }
    }
  };
}
