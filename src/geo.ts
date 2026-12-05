import * as THREE from "three";

/**
 * Sweeps a circle along a curve with a radius that may change along the path
 * and around the ring. The vertex buffer can be refilled every frame, which is
 * how the stomach contracts.
 */
export class Sweeper {
  geometry = new THREE.BufferGeometry();
  private frames: ReturnType<THREE.Curve<THREE.Vector3>["computeFrenetFrames"]>;
  private pts: THREE.Vector3[] = [];

  constructor(public curve: THREE.Curve<THREE.Vector3>, public segs = 64, public radial = 16) {
    this.frames = curve.computeFrenetFrames(segs, false);
    for (let i = 0; i <= segs; i++) this.pts.push(curve.getPointAt(i / segs));
    const count = (segs + 1) * radial;
    this.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radial; j++) {
        const a = i * radial + j;
        const b = i * radial + ((j + 1) % radial);
        const c = (i + 1) * radial + j;
        const d = (i + 1) * radial + ((j + 1) % radial);
        idx.push(a, b, c, b, d, c);
      }
    }
    this.geometry.setIndex(idx);
  }

  fill(radiusAt: (t: number, a: number) => number) {
    const pos = this.geometry.getAttribute("position") as THREE.BufferAttribute;
    const { segs, radial, frames, pts } = this;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = pts[i];
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j < radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a);
        const r = radiusAt(t, a);
        pos.setXYZ(
          i * radial + j,
          p.x + r * (c * N.x + s * B.x),
          p.y + r * (c * N.y + s * B.y),
          p.z + r * (c * N.z + s * B.z),
        );
      }
    }
    pos.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
    this.geometry.computeBoundingBox();
  }
}

/** Piecewise-linear profile through [t, value] keys. */
export function profile(keys: [number, number][]) {
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, v0] = keys[i - 1];
        const [t1, v1] = keys[i];
        const u = (t - t0) / (t1 - t0);
        const s = u * u * (3 - 2 * u);
        return v0 + (v1 - v0) * s;
      }
    }
    return keys[keys.length - 1][1];
  };
}
