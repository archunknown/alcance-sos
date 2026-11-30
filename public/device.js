import * as T from "three";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";
import { boardSurface } from "./board-finish.js";

import { connections, home } from "./connections.js";
import { makeHarness } from "./harness.js";

export const parts = [
  [
    "Carcasa",
    "La base protege el circuito. El pasador superior permite colocar una correa.",
  ],
  [
    "Tapa",
    "La ventana deja ver el montaje. Cuatro tornillos sujetan la tapa a la base.",
  ],
  [
    "Pulsador SOS",
    "El botón en relieve activa la alerta manual. Puede localizarse al tacto.",
  ],
  [
    "ESP32",
    "Lee el pulsador, toma las coordenadas del GPS y ordena enviar el aviso.",
  ],
  [
    "GPS NEO-6M",
    "Recibe la señal de los satélites a través de su antena cerámica.",
  ],
  [
    "GSM SIM800L",
    "En el montaje físico usaría una tarjeta SIM y una red 2G compatible para comunicar la alerta.",
  ],
  ["Batería", "Una celda recargable alimentaría el dispositivo portátil."],
  [
    "Alimentación",
    "Representa el conjunto de carga, protección y regulación para los módulos.",
  ],
  ["Zumbador", "Emite una confirmación sonora al activar el botón."],
  [
    "Cableado",
    "Jumpers con terminales macho o hembra unen las señales. La batería y la línea de potencia del módem usan conductores dedicados.",
  ],
  [
    "Interfaz",
    "Una placa auxiliar reúne el divisor de tensión de la entrada RX del GSM y el transistor que acciona el zumbador.",
  ],
];
const mats = new Map();
function mat(color, metalness = 0, roughness = 0.5) {
  const key = [color, metalness, roughness].join(":");
  if (!mats.has(key))
    mats.set(key, new T.MeshStandardMaterial({ color, metalness, roughness }));
  return mats.get(key);
}
const shell = mat(0x343c3d, 0.32, 0.42),
  rim = mat(0x68716b, 0.56),
  black = mat(0x161b1c),
  steel = mat(0xadb5b2, 0.65, 0.37),
  gold = mat(0xc39b54, 0.62),
  lime = mat(0xc4e979);
function surfaceGrain(repeatX, repeatY) {
  const size = 64,
    pixels = new Uint8Array(size * size * 4);
  let seed = 43;
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = 85 + (seed >>> 25);
    pixels.set([value, value, value, 255], i);
  }
  const map = new T.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = map.minFilter = T.LinearFilter;
  map.repeat.set(repeatX, repeatY);
  map.needsUpdate = true;
  return map;
}
shell.bumpMap = surfaceGrain(9, 12);
shell.bumpScale = 0.009;
function mesh(group, geom, material, x, y, z) {
  const m = new T.Mesh(geom, material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}
function box(g, x, y, z, w, h, d, m, r = 0) {
  return mesh(
    g,
    r
      ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2))
      : new T.BoxGeometry(w, h, d),
    m,
    x,
    y,
    z,
  );
}
function disc(g, x, y, z, r, h, m, n = 40) {
  const obj = mesh(g, new T.CylinderGeometry(r, r, h, n), m, x, y, z);
  obj.rotation.x = Math.PI / 2;
  return obj;
}
const inkCache = new Map();
function print(g, text, x, y, z, w, h, color = "#e8eedd", bg = "") {
  const key = [text, color, bg].join("|");
  if (!inkCache.has(key)) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext("2d");
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 112);
    }
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 85px Arial";
    ctx.fillText(text, 256, 60, 492);
    const tx = new T.CanvasTexture(c);
    tx.colorSpace = T.SRGBColorSpace;
    inkCache.set(
      key,
      new T.MeshBasicMaterial({
        map: tx,
        transparent: true,
        depthWrite: false,
      }),
    );
  }
  return mesh(g, new T.PlaneGeometry(w, h), inkCache.get(key), x, y, z);
}
function path(g, pts, material, r = 0.024) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
  return mesh(
    g,
    new T.TubeGeometry(curve, Math.max(15, pts.length * 4), r, 7, false),
    material,
    0,
    0,
    0,
  );
}
function screw(g, x, y, z) {
  disc(g, x, y, z, 0.086, 0.044, steel, 16);
  box(g, x, y, z + 0.023, 0.092, 0.018, 0.006, black);
  box(g, x, y, z + 0.024, 0.018, 0.092, 0.006, black);
}
function pcb(g, w, h, color, id) {
  box(g, 0, 0, 0, w, h, 0.065, mat(0x827652), 0.018);
  for (const reverse of [false, true])
    boardSurface(g, w, h, color, id, reverse);
}
function pins(g, x, y, count, pitch) {
  box(
    g,
    x,
    y + ((count - 1) * pitch) / 2,
    0.078,
    0.08,
    count * pitch,
    0.06,
    black,
    0.012,
  );
  const lead = new T.InstancedMesh(
    new T.BoxGeometry(0.026, 0.026, 0.19),
    gold,
    count,
  );
  const solder = new T.InstancedMesh(
    new T.CylinderGeometry(0.022, 0.034, 0.026, 10),
    steel,
    count,
  );
  const transform = new T.Matrix4();
  for (let i = 0; i < count; i++) {
    lead.setMatrixAt(i, transform.makeTranslation(x, y + i * pitch, 0.071));
    transform.makeRotationX(Math.PI / 2).setPosition(x, y + i * pitch, 0.045);
    solder.setMatrixAt(i, transform);
  }
  g.add(lead, solder);
}
function passive(g, x, y, ceramic = false) {
  box(g, x, y, 0.051, 0.077, 0.035, 0.028, steel);
  box(g, x, y, 0.057, 0.053, 0.036, 0.026, ceramic ? mat(0xc09868) : black);
}
function chip(g, x, y, w, h, count) {
  box(g, x, y, 0.082, w, h, 0.078, black, 0.014);
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++)
      box(
        g,
        x + (side * w) / 2,
        y + h * ((i + 0.5) / count - 0.5),
        0.055,
        0.045,
        (h / count) * 0.48,
        0.033,
        steel,
      );
  disc(g, x - w * 0.32, y + h * 0.3, 0.123, 0.012, 0.004, rim, 10);
}
function usbPort(g, x, y, w) {
  // Four thin walls leave the socket open when viewed from the cable side.
  box(g, x, y, 0.053, w, 0.2, 0.026, steel);
  box(g, x, y, 0.155, w, 0.2, 0.026, steel);
  for (const side of [-1, 1])
    box(g, x + side * (w / 2 - 0.012), y, 0.104, 0.024, 0.2, 0.1, steel);
  box(g, x, y + 0.06, 0.1, w - 0.035, 0.06, 0.09, black);
  box(g, x, y - 0.026, 0.09, w * 0.68, 0.12, 0.021, black);
  for (let i = -2; i <= 2; i++)
    box(g, x + i * 0.037, y - 0.048, 0.103, 0.014, 0.069, 0.006, gold);
}
export function makeDevice() {
  const root = new T.Group();
  const groups = parts.map((p, i) => {
    const g = new T.Group();
    g.userData.part = i;
    root.add(g);
    return g;
  });
  const [
    base,
    lid,
    button,
    esp,
    gps,
    gsm,
    battery,
    power,
    buzzer,
    wires,
    auxiliary,
  ] = groups;
  box(base, 0, 0, -0.42, 2.86, 4.44, 0.29, shell, 0.14);
  for (const x of [-1, 1]) {
    box(base, x * 1.355, 0, -0.07, 0.14, 4.15, 0.62, shell, 0.06);
    for (let i = 0; i < 7; i++)
      box(
        base,
        x * 1.427,
        -0.85 + i * 0.21,
        -0.08,
        0.025,
        0.11,
        0.34,
        black,
        0.011,
      );
  }
  for (const y of [-1, 1])
    box(base, 0, y * 2.115, -0.07, 2.72, 0.18, 0.62, shell, 0.07);
  path(
    base,
    [
      [-0.44, 2.12, -0.2],
      [-0.4, 2.43, -0.2],
      [0, 2.47, -0.2],
      [0.4, 2.43, -0.2],
      [0.44, 2.12, -0.2],
    ],
    rim,
    0.083,
  );
  // The dark frame holds a separate clear window above the circuit boards.
  for (const x of [-1, 1])
    box(lid, x * 1.32, 0, 0, 0.21, 4.35, 0.22, shell, 0.09);
  for (const y of [-1, 1])
    box(lid, 0, y * 2.07, 0, 2.73, 0.24, 0.23, shell, 0.09);
  box(lid, 0, 1.14, 0.005, 2.52, 1.85, 0.21, shell, 0.09);
  box(lid, 0, -1.72, 0, 2.52, 0.58, 0.21, shell, 0.085);
  const glass = new T.MeshPhysicalMaterial({
    color: 0x9bbeb5,
    transparent: true,
    opacity: 0.13,
    metalness: 0.15,
    roughness: 0.12,
    depthWrite: false,
  });
  box(lid, 0, -0.61, -0.027, 2.42, 1.7, 0.08, glass, 0.04);
  for (const x of [-1, 1])
    for (const y of [-1, 1]) screw(lid, x * 1.28, y * 2.06, 0.11);
  print(lid, "ALCANCE   /   SOS", 0, -1.67, 0.121, 1.68, 0.195);
  print(lid, "LOCALIZADOR PERSONAL", 0, -1.9, 0.12, 1.43, 0.093, "#bac9bd");
  print(lid, "AYUDA", 0, 0.38, 0.12, 0.59, 0.116);
  for (let i = 0; i < 4; i++)
    box(
      lid,
      -0.95 + i * 0.094,
      1.81,
      0.124,
      0.048,
      0.045 + i * 0.032,
      0.02,
      lime,
      0.009,
    );
  for (let i = 0; i < 4; i++)
    box(lid, 0.85 + i * 0.065, 0.49, 0.118, 0.026, 0.21, 0.016, black, 0.008);
  disc(button, 0, 0, 0, 0.67, 0.1, black);
  disc(button, 0, 0, 0.07, 0.597, 0.11, mat(0x984734));
  disc(button, 0, 0, 0.15, 0.54, 0.14, mat(0xc94128, 0.09, 0.34), 64);
  print(button, "SOS", 0, 0, 0.226, 1.38, 0.36, "#fff5db");
  for (const x of [-0.14, 0, 0.14])
    disc(button, x, -0.27, 0.224, 0.025, 0.018, mat(0xd75d48), 16);
  disc(button, 0, 0, -0.1, 0.31, 0.12, black);
  for (const x of [-0.17, 0.17])
    box(button, x, 0, -0.21, 0.072, 0.031, 0.14, steel);
  pcb(esp, 1.07, 1.58, 0x18342f, "ESP32");
  for (const side of [-1, 1]) pins(esp, side * 0.45, -0.618, 15, 0.087);
  box(esp, 0, 0.25, 0.071, 0.67, 0.91, 0.054, mat(0x27403c), 0.015);
  box(esp, 0, 0.12, 0.13, 0.64, 0.71, 0.17, steel, 0.04);
  print(esp, "ESP32-WROOM", 0, 0.19, 0.218, 0.53, 0.08, "#35403d");
  print(esp, "Wi-Fi  /  Bluetooth", 0, 0.07, 0.219, 0.46, 0.052, "#4c5450");
  const antennaTrack = [[-0.27, 0.51]];
  for (let i = 0; i < 5; i++) {
    const x = -0.27 + i * 0.105;
    antennaTrack.push(
      [x, 0.66],
      [x + 0.052, 0.66],
      [x + 0.052, 0.53],
      [x + 0.105, 0.53],
    );
  }
  for (let i = 1; i < antennaTrack.length; i++) {
    const [x, y] = antennaTrack[i],
      [u, v] = antennaTrack[i - 1];
    box(
      esp,
      (x + u) / 2,
      (y + v) / 2,
      0.102,
      Math.abs(x - u) + 0.017,
      Math.abs(y - v) + 0.017,
      0.009,
      gold,
    );
  }
  usbPort(esp, 0, -0.73, 0.35);
  chip(esp, 0, -0.39, 0.18, 0.19, 5);
  for (const side of [-1, 1]) {
    box(esp, side * 0.31, -0.59, 0.067, 0.115, 0.13, 0.065, steel, 0.015);
    disc(esp, side * 0.31, -0.59, 0.109, 0.04, 0.03, black);
    print(esp, side < 0 ? "EN" : "BOOT", side * 0.3, -0.71, 0.04, 0.12, 0.041);
    for (let i = 0; i < 3; i++)
      passive(esp, side * 0.2, -0.27 - i * 0.077, i % 2 === 0);
  }
  pcb(gps, 0.97, 0.9, 0x2c637c, "NEO-6M");
  box(gps, 0, 0.06, 0.12, 0.64, 0.59, 0.14, mat(0xc3a16d), 0.05);
  box(gps, 0, 0.06, 0.2, 0.49, 0.46, 0.04, mat(0xdcc8a2), 0.018);
  disc(gps, 0.05, 0.04, 0.23, 0.035, 0.018, gold, 12);
  const receiver = new T.Group();
  receiver.rotation.y = Math.PI;
  gps.add(receiver);
  box(receiver, 0, 0.065, 0.095, 0.62, 0.49, 0.12, steel, 0.028);
  print(receiver, "NEO-6M", 0, 0.1, 0.157, 0.48, 0.086, "#243133", "#e7e8dd");
  print(receiver, "GPS RECEIVER", 0, -0.019, 0.157, 0.47, 0.051, "#33403b");
  pins(gps, -0.405, -0.16, 4, 0.105);
  for (let i = 0; i < 3; i++)
    passive(receiver, -0.22 + i * 0.17, -0.27, i === 2);
  print(gps, "UART", 0.18, -0.26, 0.038, 0.18, 0.05);
  pcb(gsm, 0.97, 0.95, 0x9e3937, "SIM800L");
  box(gsm, -0.03, 0.06, 0.11, 0.59, 0.55, 0.13, steel, 0.025);
  print(gsm, "SIM800L", -0.03, 0.06, 0.182, 0.49, 0.105, "#323a38");
  pins(gsm, -0.4, -0.25, 6, 0.1);
  for (let i = 0; i < 3; i++) passive(gsm, -0.16 + i * 0.12, -0.27, i !== 1);
  const socket = new T.Group();
  socket.rotation.y = Math.PI;
  gsm.add(socket);
  box(socket, 0, 0.01, 0.058, 0.62, 0.66, 0.05, black, 0.018);
  const sim = mat(0xe7dfcb, 0.08);
  box(socket, 0, -0.09, 0.096, 0.48, 0.62, 0.032, sim, 0.015);
  print(socket, "SIM", 0, -0.323, 0.114, 0.24, 0.066, "#3a4542");
  for (const x of [-0.255, 0.255])
    box(socket, x, 0.042, 0.132, 0.11, 0.55, 0.065, steel, 0.014);
  for (const y of [-0.1, 0.09, 0.27])
    box(socket, 0, y, 0.15, 0.49, 0.074, 0.028, steel, 0.012);
  const antenna = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i * Math.PI) / 5;
    antenna.push([
      0.34 + 0.06 * Math.cos(a),
      0.28 + i * 0.009,
      0.12 + 0.06 * Math.sin(a),
    ]);
  }
  path(gsm, antenna, gold, 0.019);
  const pouch = mat(0xbec5c3, 0.72, 0.38);
  pouch.bumpMap = surfaceGrain(2, 7);
  pouch.bumpScale = 0.005;
  box(battery, 0, 0, 0, 1.95, 1.18, 0.23, pouch, 0.1);
  box(battery, 0, 0.5, 0.04, 1.97, 0.27, 0.18, mat(0xcba34d), 0.05);
  for (const side of [-1, 1])
    box(battery, side * 0.96, -0.04, 0.03, 0.055, 0.98, 0.075, steel, 0.022);
  for (const [i, x] of [-0.27, 0.27].entries()) {
    path(
      battery,
      [
        [x, 0.53, 0.035],
        [x, 0.68, 0.039],
        [x * 0.67, 0.74, 0.035],
        [x * 0.42, 0.83, 0.035],
      ],
      i ? black : mat(0xb84637),
      0.023,
    );
  }
  box(battery, 0, 0.85, 0.035, 0.34, 0.16, 0.13, mat(0xe6e1cd), 0.02);
  print(battery, "Li-Po   3.7 V", 0, -0.03, 0.121, 1.13, 0.18, "#303935");
  print(battery, "CELDA RECARGABLE", 0, -0.25, 0.121, 0.94, 0.065, "#434a45");
  print(battery, "+     −", 0, 0.48, 0.139, 0.88, 0.08, "#342d20");
  pcb(power, 0.89, 0.53, 0x376568, "PWR");
  chip(power, -0.025, 0.028, 0.16, 0.16, 4);
  box(power, 0.215, 0.035, 0.102, 0.18, 0.18, 0.13, mat(0x4f5551), 0.025);
  print(power, "4R7", 0.215, 0.035, 0.169, 0.13, 0.052);
  usbPort(power, -0.24, -0.15, 0.22);
  for (let i = 0; i < 3; i++) passive(power, -0.14 + i * 0.12, 0.18, true);
  disc(buzzer, 0, 0, 0, 0.25, 0.18, black);
  disc(buzzer, 0, 0, 0.092, 0.18, 0.015, rim);
  disc(buzzer, 0, 0, 0.107, 0.083, 0.018, black);
  for (const x of [-0.095, 0.095])
    disc(buzzer, x, 0, -0.145, 0.019, 0.14, steel, 12);
  print(buzzer, "+", 0.119, 0.086, 0.112, 0.075, 0.071);
  pcb(auxiliary, 0.81, 0.47, 0x615436, "INTERFAZ");
  chip(auxiliary, 0.13, -0.043, 0.11, 0.105, 2);
  for (const [x, y] of [
    [-0.16, -0.07],
    [-0.045, -0.07],
    [0.11, 0.13],
  ])
    passive(auxiliary, x, y);
  print(auxiliary, "UART / BUZ", -0.055, -0.17, 0.037, 0.38, 0.037);
  // Add the actual mating contacts to the modules as separate geometry.
  const seen = new Set();
  for (const c of connections)
    for (const end of [c.a, c.b]) {
      if (end.mate !== "socket" && end.mate !== "pad") continue;
      const id = end.group + ":" + end.at.join(",");
      if (seen.has(id)) continue;
      seen.add(id);
      const g = groups[end.group],
        [x, y, z] = end.at;
      if (end.mate === "pad") {
        disc(g, x, y, z - 0.004, 0.042, 0.012, gold, 14);
      } else {
        for (const sign of [-1, 1]) {
          box(g, x + sign * 0.029, y, z, 0.012, 0.071, 0.062, black);
          box(g, x, y + sign * 0.029, z, 0.047, 0.012, 0.062, black);
        }
        box(g, x, y, z - 0.012, 0.034, 0.034, 0.009, gold);
      }
    }
  const harness = makeHarness(wires);
  groups.forEach((g, i) => g.position.fromArray(home[i]));
  return { root, groups, home, harness };
}
