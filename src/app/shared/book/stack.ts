import { Color, ExtrudeGeometry, InstancedMesh, MeshStandardMaterial, Object3D, Shape } from "three";
import type { Spot } from "./measures";

export const CARD = { w: 2.1, h: 3.94, thick: 0.013 };
/** Height of the cloth where the piles stand. */
export const CLOTH = -0.58;
/** The same small disorder for the same card, every time. */
export const loose = (i: number, k: number) => Math.sin(i * 12.9898 + k * 78.233) * 0.5;

/** The thickness of a pile, card by card and never perfectly aligned. */
export function stack(at: Spot, total: number, inset: number) {
  const k = at.w / CARD.w, w = CARD.w * k * inset, h = CARD.h * k * inset, r = 0.16;
  const shape = new Shape();
  shape.moveTo(-w / 2 + r, -h / 2).lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new ExtrudeGeometry(shape, { depth: CARD.thick, bevelEnabled: false, curveSegments: 5 });
  const mesh = new InstancedMesh(g, new MeshStandardMaterial({ roughness: 0.8 }), Math.max(1, total));
  const one = new Object3D(), light = new Color("#f0dcb2"), dark = new Color("#8d5f34");
  for (let i = 0; i < total; i++) {
    one.position.set(at.x + loose(i, 1) * 0.05, at.y + loose(i, 2) * 0.05, CLOTH + i * CARD.thick);
    one.rotation.z = loose(i, 3) * 0.022;
    one.updateMatrix();
    mesh.setMatrixAt(i, one.matrix);
    mesh.setColorAt(i, i % 3 ? light : dark);
  }
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
