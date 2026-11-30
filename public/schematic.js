import {circuitDrawing} from "./circuit-drawing.js";
import { connections, endpointName, termination } from "./connections.js";

const sections = ["Control", "Serie", "Energía"];
function diagram() {
  let y = 9,
    drawing = "";
  for (const section of sections) {
    drawing +=
      '<text x="8" y="' +
      (y + 10) +
      '" class="sheet-section">' +
      section.toUpperCase() +
      "</text>";
    y += 20;
    for (const [i, c] of connections.entries()) {
      if (c.section !== section) continue;
      const tint = c.color;
      drawing += `<g class="net" data-net="${i}"><title>${c.name}: ${endpointName(c.a)} ↔ ${endpointName(c.b)}</title>
      <rect x="2" y="${y}" width="396" height="18" rx="3" class="hit"/>
      <text x="139" y="${y + 13}" text-anchor="end">${endpointName(c.a)}</text>
      <path d="M148 ${y + 9} h28 l4 -3 h42 l4 3 h27" stroke="${tint}" fill="none" stroke-width="2"/>
      <circle cx="148" cy="${y + 9}" r="2.7" fill="${tint}"/><circle cx="253" cy="${y + 9}" r="2.7" fill="${tint}"/>
      <text x="262" y="${y + 13}">${endpointName(c.b)}</text></g>`;
      y += 19;
    }
    y += 7;
  }
  return `<svg class="sheet" viewBox="0 0 400 ${y}" role="img" aria-label="Esquema eléctrico de interconexión, 18 conductores entre pines de los módulos">${drawing}</svg>`;
}
export function circuitPanel(panel, onSelect) {
  panel.innerHTML = `<div class="scheme-head"><h2>Esquema eléctrico</h2><button id="expandScheme" class="quiet" type="button">Ampliar</button></div>
    <label for="wireChoice" class="wire-label">Seguir una conexión</label><select id="wireChoice"></select>
    <p id="wireDetail" class="wire-detail" role="status"></p><div class="sheet-wrap">${circuitDrawing()}</div>
    <details class="inside"><summary>Lista de conexiones pin a pin</summary>${diagram()}</details>
    <details class="inside"><summary>Interior de la interfaz</summary>
    <svg viewBox="0 0 400 148" class="inner-diagram" role="img" aria-label="Divisor resistivo de TX y transistor MOSFET de lado bajo para el zumbador">
    <g stroke="currentColor" fill="none" stroke-width="1.6">
    <path d="M14 36h32m32 0h54v19m0 21v14m-10 0h20m-16 4h12m-8 4h4M132 36h48"/>
    <rect x="46" y="31" width="32" height="10"/><rect x="127" y="55" width="10" height="21"/>
    <path d="M214 74h64m0-17v29m6-26v22m2-21h15v-18m-15 36h15v25m-10 0h20m-16 4h12m-8 4h4M240 74v21m0 15v11m-8 0h16m-13 4h10"/>
    <rect x="236" y="95" width="8" height="15"/><rect x="286" y="24" width="30" height="19" rx="4"/><path d="M301 24V13h18"/>
    </g><g fill="currentColor" font-size="10"><text x="13" y="26">TX IN</text><text x="46" y="24">1 kΩ</text><text x="139" y="70">5,6 kΩ</text><text x="143" y="27">TX OUT</text>
    <text x="205" y="66">GATE</text><text x="248" y="110">100 kΩ</text><text x="311" y="64">MOSFET N</text><text x="324" y="35">Zumbador</text><text x="323" y="16">+5 V</text><text x="15" y="140">Adaptación 3,3 → 2,8 V</text><text x="214" y="140">Accionamiento del zumbador</text></g>
    <g fill="currentColor"><circle cx="132" cy="36" r="3"/><circle cx="240" cy="74" r="2.5"/></g></svg></details>
    <dialog class="schema-modal"><form method="dialog"><div class="modal-head"><h2>Esquema eléctrico</h2><button class="quiet">Cerrar</button></div></form><div class="sheet-wrap">${circuitDrawing()}</div></dialog>`;
  const choice = panel.querySelector("#wireChoice"),
    dialog = panel.querySelector("dialog");
  choice.add(new Option("Ver todo el cableado", "-1"));
  for (const section of sections) {
    const options = document.createElement("optgroup");
    options.label = section;
    choice.append(options);
    connections.forEach((c, i) => {
      if (c.section === section) options.append(new Option(c.name, i));
    });
  }
  choice.onchange = () => onSelect(Number(choice.value));
  panel.querySelectorAll(".sheet").forEach(
    (svg) =>
      (svg.onclick = (e) => {
        const row = e.target.closest("[data-net]");
        if (row) onSelect(Number(row.dataset.net));
      }),
  );
  panel.querySelector("#expandScheme").onclick = () => dialog.showModal();
}
export function showConnection(panel, i) {
  panel.querySelector("#wireChoice").value = String(i);
  const c = connections[i];
  panel.querySelector("#wireDetail").textContent = c
    ? endpointName(c.a) + " ↔ " + endpointName(c.b) + " · " + termination(c)
    : "18 conductores · selecciona un cable o una línea del esquema.";
  panel
    .querySelectorAll("[data-net]")
    .forEach((row) =>
      row.classList.toggle("chosen", Number(row.dataset.net) === i),
    );
}
