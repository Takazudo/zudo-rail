import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import {
  createNutGeometry,
  createPanelGeometry,
  createPartMaterials,
} from "../../preview/src/visual-materials.ts";
import { itemOf } from "./items.mjs";

// GLTFExporter reads its own Blob through this browser-only class.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend();
    });
  }
};

const contours = JSON.parse(
  readFileSync(
    new URL("../../preview/src/panel-contours.json", import.meta.url),
    "utf8",
  ),
);

/** Same key, same object: the file then stores each geometry and material once. */
function once(make) {
  const made = new Map();
  return (key, ...args) => {
    if (!made.has(key)) made.set(key, make(key, ...args));
    return made.get(key);
  };
}

/** Share vertices that are exactly equal, and keep one run of triangles per material. */
function weld(source) {
  const position = source.getAttribute("position");
  const normal = source.getAttribute("normal");
  const vertices = new Map();
  const positions = [];
  const normals = [];
  const indices = [];
  const geometry = new THREE.BufferGeometry();
  const groups = source.groups.length
    ? source.groups
    : [{ start: 0, count: position.count, materialIndex: 0 }];
  for (const material of [0, 1]) {
    const start = indices.length;
    for (const group of groups.filter((g) => g.materialIndex === material))
      for (let i = group.start; i < group.start + group.count; i++) {
        const p = [position.getX(i), position.getY(i), position.getZ(i)];
        const n = [normal.getX(i), normal.getY(i), normal.getZ(i)];
        const key = [...p, ...n].join();
        if (!vertices.has(key)) {
          vertices.set(key, vertices.size);
          positions.push(...p);
          normals.push(...n);
        }
        indices.push(vertices.get(key));
      }
    if (source.groups.length && indices.length > start)
      geometry.addGroup(start, indices.length - start, material);
  }
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

const stl = once((asset) => {
  const bytes = readFileSync(
    new URL(`../../cad/rails/${asset}`, import.meta.url),
  );
  const geometry = new STLLoader().parse(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );
  geometry.computeVertexNormals();
  return weld(geometry);
});
const nut = once(() => weld(createNutGeometry()));
// Left and right boards differ in which face is black.
const panel = once((key, part) =>
  weld(createPanelGeometry(contours[part.panel], part)),
);
const geometryOf = (part) =>
  part.panel
    ? panel(`${part.panel}${Math.sign(part.matrix[12])}`, part)
    : part.category === "nut"
      ? nut("nut")
      : stl(part.asset);

const materialNames = {
  body: (color) => [color === "WH" ? "resin-white" : "resin-black"],
  bar: () => ["nylon-black"],
  nut: () => ["nut-silver"],
  panel: () => ["panel-silver", "panel-black"],
};
const materials = once((_, category, color) => {
  const made = createPartMaterials(category, color);
  materialNames[category](color).forEach((name, i) => (made[i].name = name));
  return made.length === 1 ? made[0] : made;
});

function node(object, name, matrix, item) {
  object.name = name;
  object.matrixAutoUpdate = false;
  object.matrix.copy(matrix);
  if (item) object.userData.item = item.id;
  return object;
}
const mesh = (part, color) =>
  new THREE.Mesh(
    geometryOf(part),
    materials(`${part.category}${color}`, part.category, color),
  );

/** glTF is in metres; everything below the root stays in the CAD's millimetres. */
function root(name, children) {
  const group = new THREE.Group();
  group.name = name;
  group.scale.setScalar(0.001);
  group.add(...children);
  return group;
}

export function partModel(item) {
  let part = { ...item.sample, category: item.category, asset: item.asset };
  // Panels show their black face, and the nut its hole, to the front as drawn.
  // Rails and bars turn the way they sit in an assembly.
  const pose = new THREE.Matrix4();
  if (item.samples)
    part = item.samples.find((sample) => {
      const geometry = geometryOf(sample);
      const black = geometry.groups.find((g) => g.materialIndex === 1);
      const vertex = geometry.index.getX(black.start);
      return geometry.getAttribute("normal").getZ(vertex) > 0;
    });
  else if (item.sample)
    pose.extractRotation(new THREE.Matrix4().fromArray(item.sample.matrix));
  const object = mesh(part, item.color);
  const center = new THREE.Box3()
    .setFromBufferAttribute(object.geometry.getAttribute("position"))
    .applyMatrix4(pose)
    .getCenter(new THREE.Vector3());
  pose.setPosition(center.negate());
  return root("model", [node(object, item.id, pose, item)]);
}

export function productModel(product) {
  return root(
    product.title,
    product.assembly.map((part) => {
      const item = itemOf(part);
      const matrix = new THREE.Matrix4().fromArray(part.matrix);
      const { color } = product.selection;
      if (!part.instances)
        return node(mesh(part, color), part.id, matrix, item);
      const row = node(new THREE.Group(), part.id, matrix);
      part.instances.forEach((instance, i) =>
        row.add(
          node(
            mesh(part, color),
            `${part.id}~${String(i + 1).padStart(2, "0")}`,
            new THREE.Matrix4().fromArray(instance),
            item,
          ),
        ),
      );
      return row;
    }),
  );
}

export async function toGlb(model) {
  return Buffer.from(
    await new GLTFExporter().parseAsync(model, { binary: true, trs: false }),
  );
}
