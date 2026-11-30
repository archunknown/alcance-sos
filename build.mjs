import { cp, mkdir, copyFile } from "node:fs/promises";
import { join } from "node:path";

await mkdir("dist/vendor", { recursive: true });
await cp("public", "dist", { recursive: true });
for (const file of ["three.module.min.js", "three.core.min.js"]) {
  await copyFile(
    join("node_modules/three/build", file),
    join("dist/vendor", file),
  );
}
for (const file of [
  "controls/OrbitControls.js",
  "environments/RoomEnvironment.js",
  "geometries/RoundedBoxGeometry.js",
]) {
  await copyFile(
    join("node_modules/three/examples/jsm", file),
    join("dist/vendor", file.split("/").pop()),
  );
}
await copyFile("node_modules/three/LICENSE", "dist/vendor/THREE-LICENSE.txt");
console.log("Visor preparado en dist/");
