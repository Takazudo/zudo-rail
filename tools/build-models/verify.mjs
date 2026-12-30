// Reads a finished GLB back and compares it with the CAD manifest, the KiCad
// contours, assembly.ts and the BOM, without using the code that built it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Box3, Matrix4, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { parseStageDefinition } from "@takazudo/zudo-model-stage";

const read = (path) =>
  JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));
const manifest = read("cad/asset-manifest.json");
const contours = read("preview/src/panel-contours.json");
/** Documented envelope of the approximate nut, millimetres. */
const nutBox = [
  [-5, -2.2, 0],
  [5, 2.2, 3.6],
];

function sourceBox({ asset, panel }) {
  if (asset) return manifest.meshes[asset].bbox;
  if (!panel) return nutBox;
  const { outer, thickness } = contours[panel];
  const range = (pick, axis) => pick(...outer.map((point) => point[axis]));
  return [
    [range(Math.min, 0), range(Math.min, 1), 0],
    [range(Math.max, 0), range(Math.max, 1), thickness],
  ];
}
const toBox = ([min, max]) =>
  new Box3(new Vector3(...min), new Vector3(...max));

/** Millimetres. GLB positions are float32, and the manifest rounds to 1e-6. */
function assertBox(actual, expected, label) {
  for (const corner of ["min", "max"])
    assert.ok(
      actual[corner].distanceTo(expected[corner]) < 1e-3,
      `${label}: ${corner} is ${actual[corner].toArray()}, expected ${expected[corner].toArray()}`,
    );
}

function boundsOf(object, matrixOf) {
  const box = new Box3();
  object.traverse((child) => {
    if (child.isMesh)
      box.union(
        new Box3()
          .setFromBufferAttribute(child.geometry.getAttribute("position"))
          .applyMatrix4(matrixOf(child)),
      );
  });
  return box;
}

export async function verifyModel(item, { glb, stage, counts }) {
  const { scene } = await new GLTFLoader().parseAsync(
    glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  const toMillimetres = new Matrix4().makeScale(1000, 1000, 1000);
  const world = (mesh) => toMillimetres.clone().multiply(mesh.matrixWorld);
  const nodes = [];
  scene.traverse((object) => {
    if (object.userData.item) nodes.push(object);
    if (!object.isMesh) return;
    const normal = object.geometry.getAttribute("normal");
    for (let i = 0; i < normal.count; i++)
      assert.ok(
        Math.abs(new Vector3().fromBufferAttribute(normal, i).length() - 1) <
          1e-3,
        `${item.id}: ${object.name} has a normal that is not a unit vector`,
      );
  });

  parseStageDefinition(stage);
  const names = new Set();
  scene.traverse((object) => names.add(object.userData.name ?? object.name));
  const known = (name) =>
    assert.ok(names.has(name), `${item.id}: definition names ${name}`);
  Object.keys(stage.parts).forEach(known);

  if (!item.assembly) {
    assert.equal(nodes.length, 1, `${item.id}: one node`);
    const expected = toBox(sourceBox(item));
    assertBox(
      boundsOf(nodes[0], () => new Matrix4()),
      expected,
      `${item.id} geometry`,
    );
    const size = (box) =>
      new Vector3(
        ...box
          .getSize(new Vector3())
          .toArray()
          .sort((a, b) => a - b),
      );
    assert.ok(
      size(boundsOf(scene, world)).distanceTo(size(expected)) < 1e-3,
      `${item.id}: placed size differs from its source`,
    );
    return;
  }

  const actual = {};
  for (const { userData } of nodes)
    actual[userData.item] = (actual[userData.item] ?? 0) + 1;
  assert.deepEqual(
    actual,
    counts,
    `${item.id}: quantities differ from the BOM`,
  );

  const matched = stage.layers.flatMap(({ layers }) =>
    layers.flatMap(({ match }) => match),
  );
  assert.deepEqual(
    matched.toSorted(),
    item.assembly.map(({ id }) => id).toSorted(),
    `${item.id}: every part belongs to exactly one layer`,
  );
  for (const part of item.assembly) {
    const expected = new Box3();
    for (const instance of part.instances ?? [new Matrix4().toArray()])
      expected.union(
        toBox(sourceBox(part)).applyMatrix4(
          new Matrix4()
            .fromArray(part.matrix)
            .multiply(new Matrix4().fromArray(instance)),
        ),
      );
    const object = scene.getObjectByProperty("name", part.id);
    assert.ok(object, `${item.id}: ${part.id} is missing`);
    assertBox(boundsOf(object, world), expected, `${item.id} ${part.id}`);
    const layer = stage.layers
      .flatMap(({ layers }) => layers)
      .find(({ match }) => match.includes(part.id));
    assert.deepEqual(layer.explode, part.explode, `${item.id} ${part.id}`);
  }
}
