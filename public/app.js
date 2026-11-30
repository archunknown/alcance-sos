import { parts } from "./device.js";
import { createViewer } from "./viewer.js";
import { setupTelegramSettings } from "./telegram-settings.js";

import { circuitPanel, showConnection } from "./schematic.js";

const $ = (s) => document.querySelector(s);
const config = $("#config"),
  panel = $("#panel");
const pages = [
  [
    "Localizador<br> personal",
    "Un botón al alcance de la mano para pedir ayuda y compartir la ubicación con un cuidador.",
  ],
  [
    "Circuito",
    "Montaje sin carcasa. Compara los terminales del modelo 3D con el esquema de interconexión.",
  ],
  [
    "Pieza por<br> pieza",
    "El montaje se organiza en once conjuntos. Selecciona uno para verlo por separado y girarlo.",
  ],
  [
    "Recorrido de<br> la alerta",
    "Sigue la señal desde el pulsador hasta el teléfono del cuidador.",
  ],
];
const sequence = [
  [
    2,
    "Pulsar el botón",
    "La persona activa el SOS con una sola pulsación. El zumbador da una señal de confirmación.",
  ],
  [
    3,
    "Procesar la solicitud",
    "El ESP32 recibe la pulsación y solicita la posición.",
  ],
  [
    4,
    "Obtener la ubicación",
    "El GPS aportaría las coordenadas. El visor usa el punto de prueba o la ubicación del navegador.",
  ],
  [
    5,
    "Comunicar la alerta",
    "El diseño físico usaría GSM. En la demo, la web envía la ubicación por internet a Telegram.",
  ],
  [
    -1,
    "Abrir el mapa",
    "El cuidador abre el enlace del aviso para ver el punto en el mapa.",
  ],
];
let view = 0,
  part = -1,
  connection = -1,
  step = 0,
  viewer,
  ready = false,
  mode = "demo",
  source = "demo",
  key = "",
  recipientName = "Cuidador configurado",
  busy = false,
  message = "",
  map = "",
  timer;
function result() {
  const el = $("#notice");
  if (!el) return;
  el.textContent = message;
  if (map) {
    el.append(" ");
    const a = document.createElement("a");
    a.href = map;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Abrir mapa";
    el.append(a);
  }
}
function draw() {
  document.body.classList.toggle("circuit-view", view === 1);
  document.body.dataset.scene = ["assembled", "circuit", "parts", "signal"][
    view
  ];
  $("#chapter").textContent = "0" + (view + 1) + " / 04";
  $("#title").innerHTML = pages[view][0] + "<span>.</span>";
  $("#intro").textContent = pages[view][1];
  $("#angle").textContent = [
    "Perspectiva",
    "Montaje abierto",
    "Vista de conjunto",
    "Circuito de alerta",
  ][view];
  document.querySelectorAll(".tab").forEach((el, i) => {
    el.classList.toggle("active", i === view);
    if (i === view) el.setAttribute("aria-current", "step");
    else el.removeAttribute("aria-current");
  });
  if (view === 0) {
    panel.innerHTML =
      '<div class="card"><p class="micro">CONTROL DE ALERTA</p><div class="line">Canal<strong id="channel"></strong></div><div class="line" id="recipientLine">Destinatario<strong id="recipient"></strong></div><div class="line">Ubicación<strong id="location"></strong></div><button id="sos" class="primary"></button><p role="status" class="notice" id="notice"></p></div>';
    $("#recipientLine").hidden = mode !== "live";
    $("#recipient").textContent = recipientName;
    $("#channel").textContent =
      mode === "live" ? "Telegram" : "Simulación local";
    $("#location").textContent =
      source === "demo" ? "Punto de prueba · Lima" : "Este equipo";
    $("#sos").textContent = busy
      ? "Procesando…"
      : mode === "demo"
        ? "Probar botón SOS"
        : "Enviar SOS por Telegram";
    $("#sos").disabled = busy;
    $("#sos").onclick = alertSOS;
    result();
  } else if (view === 1) {
    circuitPanel(panel, selectConnection);
    selectConnection(connection);
  } else if (view === 2) {
    panel.innerHTML =
      '<div class="card"><p class="micro">CONJUNTOS DEL PROTOTIPO</p><div class="parts"></div><p class="detail" id="detail" aria-live="polite"></p><button class="quiet" id="overview" hidden>Volver al despiece</button></div>';
    $("#overview").onclick = leaveInspection;
    parts.forEach(([name], i) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => selectPart(i);
      $(".parts").append(b);
    });
    selectPart(part);
  } else {
    panel.innerHTML =
      '<div class="card"><div class="steps"></div><p class="detail" id="detail" aria-live="polite"></p><div id="sample" hidden><p class="micro">VISTA PREVIA DEL MENSAJE</p><strong>Alcance SOS · Prueba de clase</strong><p>Se activó el botón de ayuda.</p><a href="https://maps.google.com/?q=-12.046370,-77.042760" target="_blank" rel="noopener">Ver punto de demostración</a></div><button class="primary" id="play">Reproducir recorrido</button></div>';
    sequence.forEach(([, name], i) => {
      const b = document.createElement("button");
      b.className = "step";
      b.innerHTML = "<span>0" + (i + 1) + "</span>" + name;
      b.onclick = () => {
        stop();
        selectStep(i);
      };
      $(".steps").append(b);
    });
    selectStep(step);
    $("#play").onclick = () => {
      if (timer) {
        stop();
        return;
      }
      selectStep(0);
      $("#play").textContent = "Pausar recorrido";
      timer = setInterval(() => {
        selectStep(step + 1);
        if (step === sequence.length - 1) stop();
      }, 2300);
    };
  }
}
function selectConnection(i) {
  connection = i;
  viewer?.selectWire(i);
  showConnection(panel, i);
}
function stop() {
  clearInterval(timer);
  timer = null;
  if ($("#play")) $("#play").textContent = "Reproducir recorrido";
}
function selectPart(i) {
  part = i;
  viewer?.inspect(i);
  $("#overview").hidden = i < 0;
  $("#angle").textContent = i < 0 ? "Vista de conjunto" : parts[i][0];
  $("#detail").textContent = i < 0 ? "" : parts[i][1];
  document
    .querySelectorAll(".parts button")
    .forEach((b, j) => b.setAttribute("aria-pressed", j === i));
}
function leaveInspection() {
  const previous = part;
  selectPart(-1);
  document
    .querySelectorAll(".parts button")
    [previous]?.focus({ preventScroll: true });
}
function selectStep(i) {
  step = i;
  viewer?.highlight(sequence[i][0]);
  $("#detail").textContent = sequence[i][2];
  $("#sample").hidden = i !== sequence.length - 1;
  document
    .querySelectorAll(".step")
    .forEach((b, j) => b.setAttribute("aria-pressed", j === i));
}
function change(i) {
  if (i < 0 || i >= pages.length || i === view) return;
  stop();
  view = i;
  connection = -1;
  part = -1;
  viewer?.change(i);
  draw();
}
try {
  viewer = createViewer((i) => {
    if (view === 0 && i === 2) alertSOS();
    if (view === 2) selectPart(i);
  }, selectConnection);
} catch {
  const p = document.createElement("p");
  p.className = "unavailable";
  p.textContent =
    "El visor necesita WebGL 2. Activa la aceleración gráfica del navegador. Los controles de alerta siguen disponibles.";
  $("#viewport").append(p);
}
document
  .querySelectorAll(".tab")
  .forEach((b) => (b.onclick = () => change(Number(b.dataset.view))));
$("#zoomIn").onclick = () => viewer?.zoom(1.2);
$("#zoomOut").onclick = () => viewer?.zoom(1 / 1.2);
$("#reset").onclick = () => viewer?.reset();
const present = $("#present");
present.hidden = !document.fullscreenEnabled;
present.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    present.hidden = true;
  }
};
document.addEventListener("fullscreenchange", () => {
  present.textContent = document.fullscreenElement
    ? "Salir de presentación"
    : "Presentar";
  present.setAttribute(
    "aria-pressed",
    String(Boolean(document.fullscreenElement)),
  );
});
window.addEventListener("keydown", (e) => {
  if (
    document.querySelector("dialog[open]") ||
    e.target.closest("select, input") ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.key === "Escape" && view === 2 && part >= 0) leaveInspection();
  if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    change(view + (e.key === "ArrowRight" ? 1 : -1));
  }
});
$("#settings").onclick = async () => {
  $("#source").value = source;
  $("#mode").value = mode;
  $("#key").value = key;
  $("#keyBox").hidden = false;
  $("#configInfo").textContent = "Consultando conexión…";
  config.showModal();
  try {
    const r = await fetch("/api/alert", { cache: "no-store" });
    const state = await r.json();
    ready = r.ok && state.ready;
    $("#configInfo").textContent = state.hosted
      ? "Introduce la clave del equipo para consultar o cambiar el destinatario."
      : location.hostname === "localhost" || location.hostname === "127.0.0.1"
        ? "En este equipo puedes usar Conectar Telegram.cmd. La vinculación desde la web funciona en la versión publicada."
        : "Falta configurar Telegram y DB en Cloudflare.";
  } catch {
    ready = false;
  }
  $("#mode").options[1].disabled = !ready;
  if (ready)
    $("#configInfo").textContent =
      "Telegram está disponible. Introduce la clave del equipo para enviar alertas o cambiar el destinatario.";
};
setupTelegramSettings((value, name) => {
  if (name) recipientName = name;
  ready = value;
  $("#mode").options[1].disabled = !value;
  if (value) $("#mode").value = "live";
});
$("#apply").onclick = () => {
  if ($("#mode").value === "live" && (!ready || !$("#key").value.trim())) {
    $("#configInfo").textContent =
      "Introduce la clave del presentador para activar Telegram.";
    return;
  }
  mode = $("#mode").value;
  source = $("#source").value;
  key = $("#key").value.trim();
  message = "";
  map = "";
  config.close();
  draw();
};
function getPoint() {
  if (source === "demo")
    return Promise.resolve({ lat: -12.04637, lon: -77.04276, source: "demo" });
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(
        new Error(
          "Este navegador no ofrece ubicación. Elige el punto de prueba en Configuración.",
        ),
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          source: "device",
        }),
      () =>
        reject(
          new Error(
            "No se obtuvo la ubicación. Revisa el permiso o elige el punto de prueba.",
          ),
        ),
      { timeout: 12000, maximumAge: 15000 },
    );
  });
}
function chirp() {
  try {
    const ctx = new AudioContext(),
      osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = 670;
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => ctx.close();
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
  } catch {}
}
async function alertSOS() {
  if (busy) return;
  busy = true;
  map = "";
  message = "Obteniendo ubicación…";
  $("#settings").disabled = true;
  draw();
  chirp();
  try {
    const point = await getPoint();
    if (mode === "live") {
      message = "Contactando con Telegram…";
      result();
      const r = await fetch("/api/alert", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
        },
        body: JSON.stringify(point),
        signal: AbortSignal.timeout(16000),
      });
      const data = await r.json();
      if (!r.ok || !data.sent)
        throw new Error(data.error || "Envío sin confirmar. Revisa el chat.");
      message = data.recipient
        ? "Telegram aceptó la alerta para " + data.recipient + "."
        : "Telegram aceptó la alerta de prueba.";
    } else {
      message =
        "Ensayo completado. El mapa está listo. No se envió un mensaje.";
    }
    map =
      "https://maps.google.com/?q=" +
      point.lat.toFixed(6) +
      "," +
      point.lon.toFixed(6);
  } catch (e) {
    message =
      e instanceof TypeError || e.name === "TimeoutError"
        ? "Conexión interrumpida. Revisa el chat antes de repetir."
        : e.message;
  } finally {
    busy = false;
    $("#settings").disabled = false;
    if (view === 0) draw();
  }
}
draw();
setInterval(async () => {
  if (mode !== "live" || !key || document.hidden) return;
  try {
    const r = await fetch("/api/telegram", {
      headers: { Authorization: "Bearer " + key },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return;
    const data = await r.json();
    if (data.recipient) {
      recipientName = data.recipient;
      if ($("#recipient")) $("#recipient").textContent = recipientName;
    }
  } catch {}
}, 8000);
