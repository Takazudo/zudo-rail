import * as THREE from "three";
import type { Part } from "./assembly";

export const bodyColors = { WH: 0xf8f6ee, BK: 0x282c31 };
export const insertColors = { bar: 0x202124, nut: 0xc4c8cc };
export const panelColors = { silver: 0xc4c8cc, black: 0x202124 };
export type PanelContour = { outer: number[][]; holes: number[][][] };

/** One material, or silver then black for panels (see assignPanelSurfaces). */
export function createPartMaterials(
  category: Part["category"],
  bodyColor: keyof typeof bodyColors,
) {
  const material = new THREE.MeshStandardMaterial({
    color:
      category === "body"
        ? bodyColors[bodyColor]
        : category === "panel"
          ? panelColors.silver
          : insertColors[category],
    roughness: category === "panel" ? 0.5 : 0.7,
    metalness: category === "panel" || category === "nut" ? 0.65 : 0,
  });
  return category === "panel"
    ? [
        material,
        new THREE.MeshStandardMaterial({
          color: panelColors.black,
          roughness: 0.7,
        }),
      ]
    : [material];
}
export function createPanelGeometry(contour: PanelContour, part: Part) {
  const points = (ring: number[][]) =>
    ring.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(points(contour.outer));
  for (const hole of contour.holes)
    shape.holes.push(new THREE.Path(points(hole)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 1.6,
    bevelEnabled: false,
    curveSegments: 1,
  });
  assignPanelSurfaces(geometry, part);
  return geometry;
}
// Display approximation only. Local X across slot, Y along rail, Z toward front.
export function createNutGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-5, -1.3);
  shape.lineTo(-4.1, -2.2);
  shape.lineTo(4.1, -2.2);
  shape.lineTo(5, -1.3);
  shape.lineTo(5, 1.3);
  shape.lineTo(4.1, 2.2);
  shape.lineTo(-4.1, 2.2);
  shape.lineTo(-5, 1.3);
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 1.5, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 3.6,
    bevelEnabled: false,
    curveSegments: 12,
  });
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i);
    if (Math.abs(x) > 2)
      positions.setX(
        i,
        Math.sign(x) * (2 + (Math.abs(x) - 2) * (1 - ((1.4 / 3) * z) / 3.6)),
      );
  }
  geometry.computeVertexNormals();
  return geometry;
}
// Cap classification uses assembled normals, including the opposite left/right transforms.
export function assignPanelSurfaces(
  geometry: THREE.BufferGeometry,
  part: Part,
) {
  geometry.clearGroups();
  const normals = geometry.getAttribute("normal");
  const matrix = new THREE.Matrix4().fromArray(part.matrix);
  const side = Math.sign(matrix.elements[12]);
  const blackDirection = part.panel?.startsWith("frame") ? side : -side;
  for (let i = 0; i < normals.count; i += 3) {
    const normal = new THREE.Vector3()
      .fromBufferAttribute(normals, i)
      .transformDirection(matrix);
    const materialIndex = normal.x * blackDirection > 0.99 ? 1 : 0;
    const previous = geometry.groups.at(-1);
    if (previous?.materialIndex === materialIndex) previous.count += 3;
    else geometry.addGroup(i, 3, materialIndex);
  }
}
