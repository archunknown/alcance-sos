import * as T from "three";

// These two-sided illustrations describe the appearance of a carrier board.
// The track patterns are illustrative and are not fabrication artwork.
export function boardSurface(group, width, height, color, id, reverse) {
  const resolution = 640;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * resolution);
  canvas.height = Math.round(height * resolution);
  const ctx = canvas.getContext("2d");
  ctx.scale(resolution, resolution);
  ctx.translate(width / 2, height / 2);
  const mask = new T.Color(color);
  ctx.fillStyle = "#" + mask.getHexString();
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, 0.028);
  ctx.clip();
  ctx.fillRect(-width / 2, -height / 2, width, height);

  // Parallel covered traces, with drilled vias at the ends of the fan-out.
  const spacing = height / 24;
  for (const side of [-1, 1]) {
    for (let n = 0; n < 17; n++) {
      const y = (n - 8) * spacing;
      const x = side * width * 0.44;
      const elbow = side * width * (0.38 - (n % 5) * 0.025);
      const lift = (reverse ? -1 : 1) * spacing * (1 + (n % 3));
      const viaX = side * width * (0.09 + 0.025 * (n % 6));
      ctx.strokeStyle =
        "#" + mask.clone().lerp(new T.Color(0xcdd17e), 0.1).getHexString();
      ctx.lineWidth = 0.008;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(elbow, y);
      ctx.lineTo(elbow - side * Math.abs(lift), y + lift);
      ctx.lineTo(viaX, y + lift);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(viaX, y + lift, 0.012, 0, Math.PI * 2);
      ctx.fillStyle = "#b3a77a";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(viaX, y + lift, 0.005, 0, Math.PI * 2);
      ctx.fillStyle = "#222a27";
      ctx.fill();
    }
  }
  ctx.fillStyle = "#e3e8d8";
  ctx.font = "bold 0.040px monospace";
  ctx.textAlign = "center";
  ctx.fillText(id, 0, height * (reverse ? -0.35 : 0.4), width * 0.62);
  if (id === "ESP32" && !reverse) {
    const pinLabels = [
      [
        "EN",
        "VP",
        "VN",
        "34",
        "35",
        "32",
        "33",
        "25",
        "26",
        "27",
        "14",
        "12",
        "13",
        "GND",
        "VIN",
      ],
      [
        "23",
        "22",
        "TX",
        "RX",
        "21",
        "19",
        "18",
        "5",
        "17",
        "16",
        "4",
        "2",
        "15",
        "GND",
        "3V3",
      ],
    ];
    pinLabels.forEach((row, side) => {
      ctx.textAlign = side ? "right" : "left";
      row.forEach((name, i) =>
        ctx.fillText(name, side ? 0.37 : -0.37, -0.6 + i * 0.087 + 0.014),
      );
    });
  }
  // Mounting-hole annuli and black bore, visible on both faces.
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const cx = x * (width / 2 - 0.066),
        cy = y * (height / 2 - 0.066);
      for (const [radius, fill] of [
        [0.041, "#c3b88b"],
        [0.022, "#101718"],
      ]) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const face = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshStandardMaterial({
      map: texture,
      alphaTest: 0.5,
      metalness: 0.15,
      roughness: 0.4,
    }),
  );
  face.position.z = reverse ? -0.034 : 0.034;
  if (reverse) face.rotation.y = Math.PI;
  group.add(face);
}
