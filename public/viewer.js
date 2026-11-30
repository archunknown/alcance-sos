import * as T from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { makeDevice, parts } from "./device.js";

export function createViewer(onPick) {
  const host = document.querySelector("#viewport"),
    labels = document.querySelector("#labels");
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  host.append(renderer.domElement);
  renderer.domElement.setAttribute(
    "aria-label",
    "Maqueta tridimensional de Alcance SOS",
  );
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
  scene.add(new T.HemisphereLight(0xfaffee, 0x829994, 2.05));
  for (const [x, y, z, intensity, color] of [
    [3, 6, 8, 3.1, 0xfff4dd],
    [-5, -2, 3, 1.2, 0xc1e7ff],
    [-4, 4, -4, 2.4, 0xd5f3a8],
  ]) {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const { root, groups, home } = makeDevice();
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
    const b = new T.Box3().setFromObject(g);
    return {
      center: b.getCenter(new T.Vector3()).sub(g.position),
      size: b.getSize(new T.Vector3()),
    };
  });
  const destinations = groups.map(() => new T.Vector3()),
    scales = groups.map(() => 1);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let view = 0,
    selected = -1,
    aspect = 1,
    targetHeight = 6.6,
    height = 6.6,
    blending = false;
  const look = new T.Vector3(3.2, -3, 10),
    face = new T.Vector3(0.05, -0.15, 11);
  function layout() {
    const exploded = view === 1;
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
      if (!exploded) {
        destinations[i].fromArray(home[i]);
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
  function reset(immediate = false) {
    controls.reset();
    camera.zoom = 1;
    if (immediate) camera.position.copy(view === 1 ? face : look);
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
    const hit = ray.intersectObjects(groups, true)[0];
    if (!hit) return;
    let item = hit.object;
    while (item && item.userData.part === undefined) item = item.parent;
    if (item) onPick(item.userData.part);
  });
  const projected = new T.Vector3();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = reduced ? 1 : 1 - Math.exp(-dt * 6);
    height = T.MathUtils.lerp(height, targetHeight, t);
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.right = (height * aspect) / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    if (blending) {
      const desired = view === 1 ? face : look;
      camera.position.lerp(desired, t);
      if (camera.position.distanceToSquared(desired) < 0.0001) blending = false;
    }
    controls.update();
    root.rotation.z = T.MathUtils.lerp(
      root.rotation.z,
      view === 1 ? 0 : -0.29,
      t,
    );
    root.position.y = view === 1 || reduced ? 0 : Math.sin(now / 1400) * 0.045;
    groups.forEach((g, i) => {
      g.position.lerp(destinations[i], t);
      g.scale.setScalar(T.MathUtils.lerp(g.scale.x, scales[i], t));
    });
    scene.updateMatrixWorld();
    renderer.render(scene, camera);
    tags.forEach((tag, i) => {
      tag.hidden = view !== 1;
      if (view !== 1) return;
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
      layout();
      reset();
      highlight(-1);
    },
    highlight,
    reset: () => reset(),
    zoom(factor) {
      camera.zoom = T.MathUtils.clamp(
        camera.zoom * factor,
        controls.minZoom,
        controls.maxZoom,
      );
      camera.updateProjectionMatrix();
    },
  };
}
