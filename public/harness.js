import * as T from "three";
import { connections, home, service } from "./connections.js";

const metal = new T.MeshStandardMaterial({
  color: 0xc3b09b,
  metalness: 0.77,
  roughness: 0.3,
});
const housing = new T.MeshStandardMaterial({
  color: 0x262b30,
  roughness: 0.64,
});
const crimp = new T.MeshStandardMaterial({
  color: 0x9d804f,
  metalness: 0.68,
  roughness: 0.4,
});
const plastic = new T.MeshStandardMaterial({
  color: 0xe2ddcb,
  roughness: 0.65,
});
const dim = new T.MeshStandardMaterial({ color: 0x414f53, roughness: 0.85 });
const unit = new T.BoxGeometry();
function block(parent, x, y, z, w, h, d, material) {
  const m = new T.Mesh(unit, material);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
}
const xyz = (a) => new T.Vector3(...a);
function position(end, layout) {
  return xyz(layout[end.group]).add(xyz(end.at));
}
function length(end) {
  return { pin: 0.17, socket: 0.14, plug: 0.1, pad: 0.035, lug: 0.043 }[
    end.mate
  ];
}
function connector(end) {
  const group = new T.Group(),
    l = length(end);
  group.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), xyz(end.axis));
  if (end.mate === "pin") {
    // Four walls around a recessed metal contact leave a real opening in the female end.
    for (const sign of [-1, 1]) {
      block(group, sign * 0.026, 0, l / 2, 0.012, 0.062, l, housing);
      block(group, 0, sign * 0.025, l / 2, 0.043, 0.012, l, housing);
    }
    block(group, 0, 0, l * 0.69, 0.035, 0.036, 0.01, crimp);
    block(group, 0.032, 0, l * 0.73, 0.003, 0.019, 0.028, metal);
  } else if (end.mate === "socket") {
    block(group, 0, 0, 0.017, 0.021, 0.021, 0.078, metal);
    block(group, 0, 0, 0.093, 0.06, 0.06, 0.104, housing);
    block(group, 0.03, 0, 0.105, 0.004, 0.02, 0.023, crimp);
  } else if (end.mate === "plug") {
    block(group, 0, 0, 0.048, 0.147, 0.106, 0.1, plastic);
  } else {
    const bead = new T.Mesh(new T.SphereGeometry(0.034, 10, 7), metal);
    bead.scale.set(1.2, 1, 0.72);
    group.add(bead);
  }
  return group;
}
function cableGeometry(c, index, layout) {
  const a = c.a,
    b = c.b,
    start = position(a, layout),
    finish = position(b, layout);
  const exit = (end, p, extra) =>
    p.clone().addScaledVector(xyz(end.axis), length(end) + extra);
  const s = exit(a, start, 0),
    e = exit(b, finish, 0);
  const wide = layout === service;
  const lane = wide ? c.lane * 1.48 : T.MathUtils.clamp(c.lane, -1.24, 1.24);
  const clearance = (wide ? 0.38 : 0.18) + (index % 4) * 0.028;
  const p = exit(a, start, 0.065),
    q = exit(b, finish, 0.065);
  // Bends leave along the connector axis, then fan into a side channel.
  const corner = (v, other, fraction) =>
    new T.Vector3(lane, v.y + (other.y - v.y) * fraction, clearance);
  const points = [s, p, corner(p, q, 0.19), corner(q, p, 0.23), q, e];
  if (a.group === 2) {
    const side = xyz(layout[a.group]).x - .74 - index*.045;
    points.splice(2, 0, new T.Vector3(side,p.y,p.z), new T.Vector3(side,p.y-.75,p.z));
  }
  if (b.group === 8)
    points.splice(-2, 0, q.clone().add(new T.Vector3(0.31, 0, 0)));
  if (a.group === 6)
    points.splice(
      2,
      0,
      p.clone().add(new T.Vector3(wide ? -1.3 : -1.12, 0.02, 0)),
    );
  const curve = new T.CatmullRomCurve3(points, false, "catmullrom", 0.28);
  return new T.TubeGeometry(
    curve,
    44,
    c.a.mate === "plug" || b.mate === "pad" ? 0.028 : 0.017,
    8,
    false,
  );
}
export function makeHarness(parent) {
  const leads = connections.map((c, index) => {
    const strand = new T.Group();
    strand.userData.connection = index;
    parent.add(strand);
    const insulation = new T.MeshStandardMaterial({
      color: c.color,
      roughness: 0.5,
    });
    const lit = insulation.clone();
    lit.emissive.set(c.color);
    lit.emissiveIntensity = 0.55;
    const geometry = cableGeometry(c, index, home);
    geometry.computeBoundingBox();
    const bench = cableGeometry(c, index, service);
    geometry.morphAttributes.position = [bench.getAttribute("position")];
    geometry.morphAttributes.normal = [bench.getAttribute("normal")];
    const tube = new T.Mesh(geometry, insulation);
    tube.frustumCulled = false;
    strand.add(tube);
    // Raycasting must encompass both poses, even when the part is picked at the edge.
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const ends = [c.a, c.b].map((end) => {
      const plug = connector(end);
      strand.add(plug);
      const start = position(end, home),
        finish = position(end, service);
      plug.position.copy(start);
      return { plug, start, finish };
    });
    return { tube, insulation, lit, ends };
  });
  return {
    pose(t) {
      for (const { tube, ends } of leads) {
        tube.morphTargetInfluences[0] = t;
        for (const { plug, start, finish } of ends)
          plug.position.lerpVectors(start, finish, t);
      }
    },
    select(i) {
      leads.forEach(({ tube, insulation, lit }, index) => {
        tube.material = i < 0 ? insulation : index === i ? lit : dim;
      });
    },
  };
}
