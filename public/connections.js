// Local positions are expressed in the same coordinate system as the component meshes.
export const home = [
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
  [0.65, -1.76, 0.02],
];
export const service = [
  home[0],
  home[1],
  [-1.38, 1.38, 0.14],
  [-1.18, -0.43, 0.04],
  [0.44, -0.68, 0.03],
  [1.28, 1.04, 0.04],
  [0.15, 2.32, -0.13],
  [-1.07, -2.05, 0],
  [1.69, -0.73, 0.12],
  home[9],
  [0.78, -2.03, 0.02],
];
export const names = {
  2: "SOS",
  3: "ESP32",
  4: "GPS",
  5: "GSM",
  6: "Batería",
  7: "Fuente",
  8: "Zumbador",
  10: "Interfaz",
};
const terminal = (group, pin, x, y, z, mate = "pin", axis = [0, 0, 1]) => ({
  group,
  pin,
  at: [x, y, z],
  mate,
  axis,
});
const esp = (pin, side, row) =>
  terminal(3, pin, side * 0.45, -0.618 + (14 - row) * 0.087, 0.09);
const gps = (pin, row) => terminal(4, pin, -0.405, -0.16 + row * 0.105, 0.09);
const gsm = (pin, row) => terminal(5, pin, -0.4, -0.25 + row * 0.1, 0.09);
const power = (pin, x, y, mate = "socket") =>
  terminal(7, pin, x, y, 0.055, mate);
const aux = (pin, x, y) => terminal(10, pin, x, y, 0.06, "socket");
const sw = (pin, x) => terminal(2, pin, x, 0, -0.255, "lug", [0, 0, -1]);
const buzz = (pin, x) => terminal(8, pin, x, 0, -0.2, "pin", [0, 0, -1]);
const cell = (pin, x) => terminal(6, pin, x, 0.92, 0.035, "plug", [0, 1, 0]);
const lug = (pin, y) => terminal(5, pin, 0.39, y, 0.04, "pad");
const wire = (name, section, color, a, b, lane) => ({
  name,
  section,
  color,
  a,
  b,
  lane,
});
export const connections = [
  wire(
    "Pulsación SOS",
    "Control",
    "#efbb55",
    sw("NO", -0.17),
    esp("GPIO27", -1, 9),
    -0.85,
  ),
  wire(
    "Retorno del pulsador",
    "Control",
    "#687583",
    sw("COM", 0.17),
    power("GND", -0.4, 0.08),
    -1.22,
  ),
  wire(
    "Control del zumbador",
    "Control",
    "#aa98e7",
    esp("GPIO25", -1, 7),
    aux("GATE", -0.31, 0.13),
    -0.17,
  ),
  wire(
    "Salida conmutada",
    "Control",
    "#cc82ac",
    aux("DRAIN", 0.31, 0.13),
    buzz("−", -0.095),
    1.2,
  ),
  wire(
    "Positivo del zumbador",
    "Control",
    "#e98664",
    power("5 V", 0.17, 0.2),
    buzz("+", 0.095),
    1.11,
  ),
  wire(
    "Datos de posición",
    "Serie",
    "#55c8d8",
    gps("TX", 2),
    esp("GPIO16 / RX", 1, 9),
    0.04,
  ),
  wire(
    "Comando al módem",
    "Serie",
    "#f1ce6b",
    esp("GPIO17 / TX", 1, 8),
    aux("TX IN", -0.31, -0.1),
    -0.04,
  ),
  wire(
    "TX adaptado a 2,8 V",
    "Serie",
    "#dbac5c",
    aux("TX OUT", 0.31, -0.1),
    gsm("RX", 3),
    0.12,
  ),
  wire(
    "Respuesta del módem",
    "Serie",
    "#73c999",
    gsm("TX", 2),
    esp("GPIO26 / RX", -1, 8),
    -0.24,
  ),
  wire(
    "Batería positiva",
    "Energía",
    "#df6958",
    cell("+", -0.08),
    power("B+", -0.3, -0.18, "pad"),
    -1.28,
  ),
  wire(
    "Batería negativa",
    "Energía",
    "#596773",
    cell("−", 0.08),
    power("B−", -0.4, -0.18, "pad"),
    -1.34,
  ),
  wire(
    "Alimentación del ESP32",
    "Energía",
    "#f08d58",
    power("5 V", -0.27, 0.2),
    esp("VIN", -1, 14),
    -1.17,
  ),
  wire(
    "Retorno del ESP32",
    "Energía",
    "#6e7e85",
    power("GND", -0.16, 0.2),
    esp("GND", -1, 13),
    -1.1,
  ),
  wire(
    "Alimentación del GPS",
    "Energía",
    "#f08d58",
    power("5 V", -0.05, 0.2),
    gps("VCC", 3),
    -0.02,
  ),
  wire(
    "Retorno del GPS",
    "Energía",
    "#6e7e85",
    power("GND", 0.06, 0.2),
    gps("GND", 0),
    0.08,
  ),
  wire(
    "Alimentación del módem",
    "Energía",
    "#e86854",
    power("4 V", 0.37, -0.15, "pad"),
    lug("VBAT", -0.17),
    1.22,
  ),
  wire(
    "Retorno del módem",
    "Energía",
    "#596773",
    power("GND", 0.37, -0.02, "pad"),
    lug("GND", -0.29),
    1.31,
  ),
  wire(
    "Masa de la interfaz",
    "Energía",
    "#81929b",
    power("GND", 0.28, 0.2),
    aux("GND", 0, 0.13),
    -0.04,
  ),
];
export const endpointName = (e) => names[e.group] + " · " + e.pin;
const type = {
  pin: "hembra",
  socket: "macho",
  pad: "soldado",
  plug: "conector bipolar",
  lug: "soldado",
};
export const termination = (c) => type[c.a.mate] + " / " + type[c.b.mate];
