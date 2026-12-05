import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { organStructures } from "../orig/anatomy-data";
import { Kit, addCap, type BuiltOrgan } from "./kit";
import type { OrganId } from "./index";

/**
 * Photoreal scans. Hotspot coordinates come straight from the original project's data, in the
 * 3.8-unit fitted space the models were authored in, so every structure lands where it did there.
 * `cap` is the flat colour a cut face shows while a cross-section is active.
 */
interface GlbSpec {
  url: string;
  cap: THREE.ColorRepresentation;
  spots: Record<string, [number, number, number]>;
}

const caps: Record<string, THREE.ColorRepresentation> = {
  heart: "#8c2431",
  brain: "#e8d3c9",
  lungs: "#d89b97",
  liver: "#8a3f35",
  kidneys: "#a8423d",
  eyeball: "#efe6dc",
  intestine: "#d98a78",
  pancreas: "#d9b27a",
  skin: "#e0b9a0",
};

export const glbSpecs: Partial<Record<OrganId, GlbSpec>> = Object.fromEntries(
  organStructures.map((s) => [s.id, { url: s.model, cap: caps[s.id], spots: Object.fromEntries(s.hotspots.map((h) => [h.id, h.position])) } satisfies GlbSpec]),
);

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const FIT = 3.8;
const SURFACE_LIFT = 0.02;
/** Cones, tightest first, that keep a dot on the side of the organ the data points at; the last accepts anything. */
const CONES = [0.94, 0.82, 0.6, -1.1];

type Candidate = { d: number; mesh: THREE.Mesh; index: number; point: THREE.Vector3 };

/**
 * Moves each authored point onto the nearest mesh vertex lying in its direction from the centre, then
 * lifts it along the normal. One linear pass per organ, so dots sit on the shell instead of inside it.
 */
function snapToSurface(targets: THREE.Vector3[], pivot: THREE.Object3D, meshes: THREE.Mesh[]) {
  const dirs = targets.map((t) => t.clone().normalize());
  const tiers: (Candidate | null)[][] = targets.map(() => CONES.map(() => null));
  pivot.updateWorldMatrix(true, true);
  const toPivot = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
  const local = new THREE.Matrix4();
  const v = new THREE.Vector3();
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute("position");
    if (!pos) continue;
    local.multiplyMatrices(toPivot, mesh.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(local);
      const r = v.length();
      for (let h = 0; h < targets.length; h++) {
        const d = v.distanceToSquared(targets[h]);
        const cos = r > 1e-5 ? v.dot(dirs[h]) / r : 1;
        for (let t = 0; t < CONES.length; t++) {
          if (cos < CONES[t]) continue;
          const best = tiers[h][t];
          if (best && best.d <= d) continue;
          if (best) {
            best.d = d;
            best.mesh = mesh;
            best.index = i;
            best.point.copy(v);
          } else tiers[h][t] = { d, mesh, index: i, point: v.clone() };
        }
      }
    }
  }
  const n = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  return targets.map((target, h) => {
    const c = tiers[h].find(Boolean);
    if (!c) return target;
    const normals = c.mesh.geometry.getAttribute("normal");
    if (normals) {
      local.multiplyMatrices(toPivot, c.mesh.matrixWorld);
      nm.getNormalMatrix(local);
      n.fromBufferAttribute(normals, c.index).applyMatrix3(nm).normalize();
    } else n.copy(c.point).normalize();
    if (n.dot(c.point) < 0) n.negate();
    return c.point.addScaledVector(n, SURFACE_LIFT);
  });
}

export async function loadGlbOrgan(id: OrganId, onProgress?: (fraction: number) => void): Promise<BuiltOrgan> {
  const spec = glbSpecs[id]!;
  const gltf = await loader.loadAsync(spec.url, (e) => {
    if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total);
  });
  const model = gltf.scene;

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = FIT / Math.max(size.x, size.y, size.z, 0.001);
  model.scale.setScalar(scale);
  model.position.copy(box.getCenter(new THREE.Vector3()).multiplyScalar(-scale));

  const pivot = new THREE.Group();
  pivot.add(model);
  pivot.rotation.set(0.05, -0.28, 0);

  const k = new Kit();
  k.content.add(pivot);
  k.pivot = pivot;

  model.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    k.shells.push(mesh);
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      m.transparent = false;
      m.opacity = 1;
      m.depthWrite = true;
      const std = m as THREE.MeshStandardMaterial;
      if (std.isMeshStandardMaterial) {
        std.roughness = THREE.MathUtils.clamp(std.roughness ?? 0.5, 0.4, 0.62);
        std.metalness = 0;
        std.envMapIntensity = 0.9;
        if (std.map) std.map.colorSpace = THREE.SRGBColorSpace;
        if (std.map) std.map.anisotropy = 8;
      }
      addCap(m, spec.cap);
      m.needsUpdate = true;
    }
  });

  const ids = Object.keys(spec.spots);
  const placed = snapToSurface(ids.map((s) => new THREE.Vector3(...spec.spots[s])), pivot, k.shells);
  ids.forEach((aid, i) => k.anchor(aid, placed[i], pivot, false));

  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach((clip) => mixer!.clipAction(clip).play());
  }

  return k.finish(id, !!mixer, (_t, dt, animate) => {
    if (mixer && animate) mixer.update(dt);
  });
}
