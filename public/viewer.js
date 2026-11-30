import * as T from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";
import { makeDevice, parts } from "./device.js";

import { connections, endpointName, service } from "./connections.js";

export function createViewer(onPick, onWire) {
  const host = document.querySelector("#viewport"),
    labels = document.querySelector("#labels");
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  host.append(renderer.domElement);
  renderer.domElement.setAttribute(
    "aria-label",
    "Maqueta tridimensional de Alcance SOS",
  );
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
  const studio = new RoomEnvironment();
  const reflections = new T.PMREMGenerator(renderer);
  scene.environment = reflections.fromScene(studio, 0.04).texture;
  scene.environmentIntensity = 0.65;
  studio.dispose();
  reflections.dispose();
  scene.add(new T.HemisphereLight(0xfaffee, 0x829994, 1.45));
  for (const [x, y, z, intensity, color] of [
    [3, 6, 8, 3.1, 0xfff4dd],
    [-5, -2, 3, 1.2, 0xc1e7ff],
    [-4, 4, -4, 2.4, 0xd5f3a8],
  ]) {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const { root, groups, home, harness } = makeDevice();
  scene.add(root);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minZoom = 0.65;
  controls.maxZoom = 2.8;
  const tags = parts.map(([name]) => {
    const el = document.createElement("span");
    el.className = "tag";
    el.textContent = name;
    labels.append(el);
    el.hidden = true;
    return el;
  });
  const bounds = groups.map((g) => {
    const b = new T.Box3().setFromObject(g, g.userData.part === 9);
    return {
      center: b.getCenter(new T.Vector3()).sub(g.position),
      size: b.getSize(new T.Vector3()),
    };
  });
  const destinations = groups.map(() => new T.Vector3()),
    scales = groups.map(() => 1);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let view = 0,
    inspected = -1,
    selected = -1,
    aspect = 1,
    targetHeight = 6.6,
    height = 6.6,
    blending = false;
  let servicePose = 0;
  const look = new T.Vector3(3.2, -3, 10),
    face = new T.Vector3(0.05, -0.15, 11);
  function layout() {
    const exploded = view === 2;
    const cols = aspect > 1.52 ? 5 : aspect > 0.96 ? 4 : 3,
      rows = Math.ceil(parts.length / cols);
    const sx = 2.45,
      sy = 2.42;
    targetHeight = exploded
      ? Math.max(rows * sy + 1.55, (cols * sx + 0.65) / aspect)
      : Math.max(6.35, 4.8 / aspect);
    groups.forEach((g, i) => {
      scales[i] = exploded
        ? Math.min(1.6, 1.77 / Math.max(bounds[i].size.x, bounds[i].size.y))
        : 1;
      if (view === 1) {
        scales[i] = i < 2 ? 0 : 1;
        destinations[i].fromArray(service[i]);
        targetHeight = Math.max(8.1, 6.0 / aspect);
        return;
      }
      if (!exploded) {
        destinations[i].fromArray(home[i]);
        return;
      }
      if (inspected >= 0) {
        if (i === inspected) {
          // Normalize around the geometric centre, including off-centre leads.
          scales[i] = 3.95 / bounds[i].size.length();
          destinations[i].copy(bounds[i].center).multiplyScalar(-scales[i]);
        } else {
          const angle = (i / groups.length) * Math.PI * 2;
          destinations[i].set(Math.cos(angle) * 9, Math.sin(angle) * 9, -3);
          scales[i] = 0;
        }
        targetHeight = Math.max(5.5, 5.5 / aspect);
        return;
      }
      const row = Math.floor(i / cols),
        n = Math.min(cols, parts.length - row * cols);
      destinations[i]
        .set(
          ((i % cols) - (n - 1) / 2) * sx,
          ((rows - 1) / 2 - row) * sy + 0.18,
          0,
        )
        .addScaledVector(bounds[i].center, -scales[i]);
    });
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setSize(w, h, false);
    layout();
  }
  function reset() {
    blending = true;
  }
  camera.position.copy(look);
  controls.update();
  controls.saveState();
  controls.addEventListener("start", () => {
    blending = false;
  });
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  function highlight(i) {
    selected = i;
    groups.forEach((g, index) => {
      g.traverse((o) => {
        if (!o.isMesh || !o.material.emissive) return;
        if (!o.userData.baseMaterial) o.userData.baseMaterial = o.material;
        if (index === i) {
          if (!o.userData.lit) {
            o.userData.lit = o.userData.baseMaterial.clone();
            o.userData.lit.emissive.setHex(0x657f28);
            o.userData.lit.emissiveIntensity = 0.58;
          }
          o.material = o.userData.lit;
        } else o.material = o.userData.baseMaterial;
      });
    });
  }
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  let down;
  renderer.domElement.addEventListener("pointerdown", (e) => {
    down = [e.clientX, e.clientY];
  });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6)
      return;
    const b = host.getBoundingClientRect();
    pointer.set(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      (-(e.clientY - b.top) / b.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
    const pickable = groups.filter(
      (g, i) => g.visible && (inspected < 0 || i === inspected),
    );
    const hit = ray.intersectObjects(pickable, true)[0];
    if (!hit) return;
    if (view === 1) {
      let lead = hit.object;
      while (lead && lead.userData.connection === undefined) lead = lead.parent;
      if (lead) onWire(lead.userData.connection);
      return;
    }
    let item = hit.object;
    while (item && item.userData.part === undefined) item = item.parent;
    if (item) onPick(item.userData.part);
  });
  const projected = new T.Vector3();
  const terminalTags = [0, 1].map(() => {
    const tag = document.createElement("span");
    tag.className = "terminal-tag";
    tag.hidden = true;
    labels.append(tag);
    return tag;
  });
  let activeEnds = [];
  function selectWire(i) {
    harness.select(i);
    const c = connections[i];
    activeEnds = c ? [c.a, c.b] : [];
    terminalTags.forEach((tag, j) => {
      tag.hidden = !c;
      if (c) {
        tag.textContent = endpointName(activeEnds[j]);
        tag.style.setProperty("--wire-color", c.color);
      }
    });
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = reduced ? 1 : 1 - Math.exp(-dt * 6);
    servicePose = T.MathUtils.lerp(servicePose, view === 1 ? 1 : 0, t);
    harness.pose(servicePose);
    height = T.MathUtils.lerp(height, targetHeight, t);
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.right = (height * aspect) / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    if (blending) {
      const desired = view === 2 && inspected < 0 ? face : look;
      camera.position.lerp(desired, t);
      camera.zoom = T.MathUtils.lerp(camera.zoom, 1, t);
      if (
        camera.position.distanceToSquared(desired) < 0.0001 &&
        Math.abs(camera.zoom - 1) < 0.001
      )
        blending = false;
    }
    controls.update();
    root.rotation.z = T.MathUtils.lerp(
      root.rotation.z,
      view === 2 && inspected < 0 ? 0 : -0.29,
      t,
    );
    root.position.y =
      (view === 2 && inspected < 0) || reduced
        ? 0
        : Math.sin(now / 1400) * 0.045;
    groups.forEach((g, i) => {
      g.position.lerp(destinations[i], t);
      g.scale.setScalar(T.MathUtils.lerp(g.scale.x, scales[i], t));
      g.visible = scales[i] > 0 || g.scale.x > 0.012;
    });
    scene.updateMatrixWorld();
    renderer.render(scene, camera);
    activeEnds.forEach((end, j) => {
      const tag = terminalTags[j];
      projected.fromArray(end.at);
      groups[end.group].localToWorld(projected).project(camera);
      tag.style.left = 50 + 50 * projected.x + "%";
      tag.style.top = 50 - 50 * projected.y + "%";
      tag.classList.toggle("below", j === 1);
      tag.classList.toggle("flip", projected.x > 0.5);
    });
    tags.forEach((tag, i) => {
      tag.hidden = view !== 2 || inspected >= 0;
      if (tag.hidden) return;
      const g = groups[i];
      projected.copy(bounds[i].center);
      projected.y -= bounds[i].size.y / 2 + 0.1 / g.scale.x;
      g.localToWorld(projected);
      projected.project(camera);
      tag.style.left = (projected.x * 0.5 + 0.5) * 100 + "%";
      tag.style.top = (-projected.y * 0.5 + 0.5) * 100 + "%";
      tag.style.borderColor = i === selected ? "#dafb84" : "";
    });
  }
  renderer.setAnimationLoop(frame);
  return {
    change(value) {
      view = value;
      inspected = -1;
      selectWire(-1);
      layout();
      reset();
      highlight(-1);
    },
    highlight,
    selectWire,
    inspect(i) {
      if (view !== 2 || inspected === i) return;
      inspected = i;
      layout();
      reset();
    },
    reset: () => reset(),
    zoom(factor) {
      blending = false;
      camera.zoom = T.MathUtils.clamp(
        camera.zoom * factor,
        controls.minZoom,
        controls.maxZoom,
      );
      camera.updateProjectionMatrix();
    },
  };
}
