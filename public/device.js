import * as T from "three";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";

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
    "Los conductores unen alimentación, pulsador y módulos de comunicación.",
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
  box(g, 0, 0, 0, w, h, 0.065, mat(color), 0.04);
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      disc(
        g,
        x * (w / 2 - 0.085),
        y * (h / 2 - 0.085),
        0.037,
        0.047,
        0.009,
        gold,
        12,
      );
      disc(
        g,
        x * (w / 2 - 0.085),
        y * (h / 2 - 0.085),
        0.043,
        0.022,
        0.008,
        black,
        12,
      );
    }
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * w * 0.19,
      y = (Math.floor(i / 3) - 1) * h * 0.22;
    box(g, x, y, 0.055, 0.09, 0.055, 0.04, black);
    box(g, x + 0.058, y, 0.052, 0.027, 0.06, 0.03, steel);
    box(g, x - 0.058, y, 0.052, 0.027, 0.06, 0.03, steel);
  }
  print(g, id, 0, -h / 2 + 0.11, 0.04, w * 0.56, 0.105);
}
function pins(g, x, y, n, dy) {
  box(g, x, y + ((n - 1) * dy) / 2, 0.065, 0.09, n * dy, 0.075, black);
  for (let i = 0; i < n; i++)
    box(g, x, y + i * dy, 0.09, 0.037, 0.037, 0.16, gold);
}
export function makeDevice() {
  const root = new T.Group();
  const groups = parts.map((p, i) => {
    const g = new T.Group();
    g.userData.part = i;
    root.add(g);
    return g;
  });
  const [base, lid, button, esp, gps, gsm, battery, power, buzzer, wires] =
    groups;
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
  disc(button, 0, 0, 0.15, 0.54, 0.14, mat(0xf16e51, 0.09, 0.34), 64);
  print(button, "SOS", 0, 0, 0.226, 0.76, 0.285, "#fff5db");
  pcb(esp, 1.07, 1.58, 0x1f443e, "ESP32");
  pins(esp, -0.43, -0.56, 10, 0.122);
  pins(esp, 0.43, -0.56, 10, 0.122);
  box(esp, 0, 0.12, 0.13, 0.64, 0.71, 0.17, steel, 0.04);
  print(esp, "ESP32", 0, 0.14, 0.22, 0.47, 0.12, "#343c3b");
  box(esp, 0, -0.75, 0.11, 0.42, 0.27, 0.16, steel, 0.043);
  box(esp, 0, -0.8, 0.202, 0.29, 0.09, 0.012, black, 0.005);
  for (let i = 0; i < 5; i++)
    box(esp, -0.23 + i * 0.1, 0.59, 0.051, 0.045, 0.22, 0.018, gold);
  pcb(gps, 0.97, 0.9, 0x2c637c, "NEO-6M");
  box(gps, 0, 0.06, 0.12, 0.64, 0.59, 0.14, mat(0xc3a16d), 0.05);
  box(gps, 0, 0.06, 0.2, 0.49, 0.46, 0.04, mat(0xdcc8a2), 0.018);
  disc(gps, 0.05, 0.04, 0.23, 0.035, 0.018, gold, 12);
  pcb(gsm, 0.97, 0.95, 0x9e3937, "SIM800L");
  box(gsm, -0.03, 0.06, 0.11, 0.59, 0.55, 0.13, steel, 0.025);
  print(gsm, "SIM800L", -0.03, 0.06, 0.182, 0.49, 0.105, "#323a38");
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
  box(battery, 0, 0, 0, 1.95, 1.18, 0.23, mat(0xa2acaa, 0.53), 0.1);
  box(battery, 0, 0.5, 0.04, 1.97, 0.27, 0.18, mat(0xcba34d), 0.05);
  print(battery, "Li-Po   3.7 V", 0, -0.03, 0.121, 1.13, 0.18, "#303935");
  pcb(power, 0.89, 0.53, 0x376568, "PWR");
  box(power, 0, 0.07, 0.12, 0.32, 0.24, 0.13, black, 0.035);
  disc(buzzer, 0, 0, 0, 0.25, 0.18, black);
  disc(buzzer, 0, 0, 0.092, 0.18, 0.015, rim);
  disc(buzzer, 0, 0, 0.107, 0.083, 0.018, black);
  const home = [
    [0, 0, 0],
    [0, 0, 0.38],
    [0, 1.06, 0.53],
    [-0.59, -0.63, 0.03],
    [0.61, -0.96, 0.025],
    [0.59, 0.17, 0.002],
    [0, 1.26, -0.13],
    [-0.73, -1.65, 0],
    [0.79, 1.61, 0.06],
    [0, 0, 0],
  ];
  const routes = [
    [
      [0, 1.06, 0.47],
      [-0.6, 1.12, 0.35],
      [-1.08, 0.79, 0.21],
      [-1.06, -0.22, 0.14],
    ],
    [
      [0.03, 1.06, 0.44],
      [-0.46, 1.19, 0.29],
      [-1.18, 0.75, 0.18],
      [-1.09, -0.34, 0.14],
    ],
    [
      [0.3, -0.92, 0.1],
      [0.12, -0.97, 0.18],
      [-0.06, -0.82, 0.18],
      [-0.15, -0.64, 0.12],
    ],
    [
      [0.18, 0.15, 0.09],
      [-0.01, 0.19, 0.18],
      [-0.15, -0.13, 0.12],
    ],
    [
      [0.25, 1.42, -0.02],
      [1.1, 1.18, 0.04],
      [1.17, -1.68, 0.12],
      [-0.45, -1.68, 0.1],
    ],
    [
      [-0.69, -1.47, 0.08],
      [-0.87, -1.35, 0.12],
      [-1.03, -1.13, 0.12],
    ],
    [
      [0.8, 1.61, 0.08],
      [0.74, 1.05, 0.1],
      [0.16, 0.76, 0.18],
      [-0.15, -0.28, 0.12],
    ],
  ];
  routes.forEach((p, i) =>
    path(
      wires,
      p,
      mat(
        [0xea8a68, 0x363d3c, 0xebc965, 0x78a6aa, 0xce7057, 0xede2a5, 0x718e9b][
          i
        ],
      ),
    ),
  );
  groups.forEach((g, i) => g.position.fromArray(home[i]));
  return { root, groups, home };
}
