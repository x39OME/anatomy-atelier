import * as THREE from "three";
import { Kit, mat, type BuiltOrgan } from "./kit";
import { Sweeper, profile } from "../geo";
import { fbm, gauss } from "../noise";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildStomach(): BuiltOrgan {
  const k = new Kit();

  // Centreline: oesophagus → cardia → fundus → body → antrum → pylorus → duodenum
  const curve = new THREE.CatmullRomCurve3(
    [
      V(-0.55, 2.3, 0), V(-0.55, 1.6, 0), V(-0.45, 1.1, 0), V(0.0, 0.75, 0.02), V(0.5, 0.2, 0.03),
      V(0.55, -0.5, 0.03), V(0.2, -1.05, 0.03), V(-0.45, -1.15, 0.03), V(-1.0, -1.0, 0.03),
      V(-1.4, -0.75, 0), V(-1.6, -0.2, -0.05),
    ],
    false,
    "centripetal",
  );
  const radius = profile([
    [0, 0.13], [0.13, 0.14], [0.22, 0.38], [0.32, 0.6], [0.45, 0.66],
    [0.58, 0.56], [0.7, 0.38], [0.8, 0.26], [0.86, 0.17], [0.9, 0.16], [1, 0.16],
  ]);

  const outer = new Sweeper(curve, 120, 36);
  const inner = new Sweeper(curve, 120, 36);

  // mucosal folds are longitudinal ridges that fade out toward both ends
  const folds = (t: number, a: number, amp: number) => {
    const win = Math.min(1, Math.max(0, (t - 0.18) / 0.1)) * Math.min(1, Math.max(0, (0.88 - t) / 0.1));
    return 1 + amp * win * Math.sin(a * 9 + 3 * fbm(t * 6, a, 0, 2));
  };
  // peristalsis: a ring of contraction travelling from the fundus toward the pylorus
  let wave = -1;
  const shape = (s: Sweeper, scale: number, amp: number) =>
    s.fill((t, a) => {
      const squeeze = wave < 0 ? 0 : 0.2 * gauss(t, wave, 0.055);
      return radius(t) * scale * folds(t, a, amp) * (1 - squeeze);
    });

  const wallMat = mat("#cf6f64", { cap: "#e3a596", params: { roughness: 0.42, clearcoat: 0.65 } });
  const mucosaMat = mat("#c25a58", { cap: "#c25a58", params: { roughness: 0.4 } });
  shape(outer, 1, 0.035);
  shape(inner, 0.88, 0.1);
  const wall = k.add(outer.geometry, wallMat, k.content, true);
  k.add(inner.geometry, mucosaMat);

  wall.userData.dynamic = true; // geometry changes every frame, so no BVH

  const point = (t: number, lift = 0.05) => curve.getPointAt(t).add(V(0, 0, radius(t) + lift));
  k.anchor("esophagus", point(0.06, 0.06));
  k.anchor("fundus", curve.getPointAt(0.3).add(V(0.12, 0.38, radius(0.3) * 0.75)));
  k.anchor("body", point(0.5));
  k.anchor("antrum", point(0.72));
  k.anchor("pylorus", point(0.88));
  k.anchor("rugae", curve.getPointAt(0.46), k.content, true);

  let last = -1;
  return k.finish("stomach", true, (time, _dt, animate) => {
    if (animate && time - last < 1 / 30) return; // 30 Hz is plenty for a slow contraction wave
    last = time;
    const w = animate ? 0.3 + ((time * 0.14) % 1) * 0.62 : -1;
    if (w !== wave) {
      wave = w;
      shape(outer, 1, 0.035);
      shape(inner, 0.88, 0.1);
    }
  });
}
