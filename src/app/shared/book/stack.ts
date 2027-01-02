import { Color, ExtrudeGeometry, Group, InstancedMesh, MeshStandardMaterial, Object3D, PlaneGeometry, Shape, Texture } from "three";
import type { Spot } from "./measures";

export const CARD = { w: 2.1, h: 3.94, thick: 0.013 };
/** Height of the cloth where the piles stand. */
export const CLOTH = -0.58;
/** The same small disorder for the same card, every time. */
export const loose = (i: number, k: number) => Math.sin(i * 12.9898 + k * 78.233) * 0.5;

/** One card seen from its side. */
export function cardBody(w: number, h: number, depth = CARD.thick) {
  const r = 0.16;
  const shape = new Shape();
  shape.moveTo(-w / 2 + r, -h / 2).lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 });
}
/** The thickness of a pile, card by card and never perfectly aligned. */
export function stack(at: Spot, total: number, inset: number) {
  const k = at.w / CARD.w, g = cardBody(CARD.w * k * inset, CARD.h * k * inset);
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

/** Closed cards that move one by one but are drawn together. */
export function cardPacket(total: number, back: Texture, thick: number) {
  const sides = new InstancedMesh(cardBody(CARD.w * 1.008, CARD.h * 1.004), new MeshStandardMaterial({ color: "#e2c797", roughness: 0.8 }), total);
  const backs = new InstancedMesh(new PlaneGeometry(CARD.w * 0.985, CARD.h * 0.985), new MeshStandardMaterial({ map: back, alphaTest: 0.5, roughness: 0.78 }), total);
  sides.castShadow = sides.receiveShadow = backs.receiveShadow = true;
  sides.frustumCulled = backs.frustumCulled = false;
  const one = new Object3D();
  return {
    group: new Group().add(sides, backs),
    pose(i: number, x: number, y: number, z: number, tilt: number, turn: number) {
      one.position.set(x, y, z);
      one.rotation.set(0, tilt, turn);
      one.scale.set(1, 1, (thick * 0.8) / CARD.thick);
      one.updateMatrix();
      sides.setMatrixAt(i, one.matrix);
      one.scale.z = 1;
      one.translateZ(thick * 0.85);
      one.updateMatrix();
      backs.setMatrixAt(i, one.matrix);
    },
    changed() {
      sides.instanceMatrix.needsUpdate = backs.instanceMatrix.needsUpdate = true;
    },
  };
}
