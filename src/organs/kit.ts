import * as THREE from "three";

/** Shared uniform: 1 while a cross-section is active, so cut faces render as flat "cap" colour. */
export const capOn = { value: 0 };

export interface Anchor {
  id: string;
  node: THREE.Object3D;
  /** Lives inside the organ — only shown in X-ray or cross-section. */
  inner: boolean;
}

export interface BuiltOrgan {
  id: string;
  root: THREE.Group;
  /** Opaque outer surfaces: they occlude hotspots and turn translucent in X-ray. */
  shells: THREE.Mesh[];
  anchors: Anchor[];
  hasAnim: boolean;
  /** Frame the authored hotspot coordinates live in — used by the authoring probe. */
  pivot: THREE.Object3D;
  radius: number;
  minY: number;
  update(time: number, dt: number, animate: boolean): void;
}

type MatOpts = {
  cap?: THREE.ColorRepresentation | false;
  vertex?: boolean;
  params?: THREE.MeshPhysicalMaterialParameters;
};

/**
 * Wet, slightly glossy tissue. Back faces render a flat cap colour while a
 * section is active, which makes nested solids read as a real cut specimen.
 */
export function mat(color: THREE.ColorRepresentation, o: MatOpts = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: o.vertex ? 0xffffff : color,
    vertexColors: !!o.vertex,
    roughness: 0.48,
    clearcoat: 0.35,
    clearcoatRoughness: 0.38,
    sheen: 0,
    ...o.params,
  });
  if (o.cap !== false) addCap(m, o.cap ?? color);
  return m;
}

/** Makes back faces render a flat colour while a cross-section is active. */
export function addCap(m: THREE.Material, color: THREE.ColorRepresentation) {
  const cap = new THREE.Color(color);
  m.userData.capped = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCapOn = capOn;
    sh.uniforms.uCap = { value: cap };
    sh.fragmentShader =
      "uniform float uCapOn;\nuniform vec3 uCap;\n" +
      sh.fragmentShader.replace(
        "#include <opaque_fragment>",
        "#include <opaque_fragment>\n  if (uCapOn > 0.5 && !gl_FrontFacing) { gl_FragColor = vec4(uCap, 1.0); }",
      );
  };
}

export class Kit {
  content = new THREE.Group();
  shells: THREE.Mesh[] = [];
  anchors: Anchor[] = [];
  pivot: THREE.Object3D = this.content;

  add(geo: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = this.content, shell = false) {
    const m = new THREE.Mesh(geo, material);
    parent.add(m);
    if (shell) this.shells.push(m);
    return m;
  }

  anchor(id: string, pos: THREE.Vector3, parent: THREE.Object3D = this.content, inner = false) {
    const node = new THREE.Object3D();
    node.position.copy(pos);
    parent.add(node);
    this.anchors.push({ id, node, inner });
  }

  /** Normalises every organ to a 4-unit box centred on the origin. */
  finish(id: string, hasAnim: boolean, update: BuiltOrgan["update"]): BuiltOrgan {
    const fit = new THREE.Group();
    fit.add(this.content);
    const root = new THREE.Group();
    root.add(fit);
    root.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(this.content).getSize(new THREE.Vector3());
    fit.scale.setScalar(4 / Math.max(size.x, size.y, size.z));
    root.updateMatrixWorld(true);
    const centre = new THREE.Box3().setFromObject(fit).getCenter(new THREE.Vector3());
    fit.position.sub(centre);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(fit);
    const radius = box.getBoundingSphere(new THREE.Sphere()).radius;
    return { id, root, shells: this.shells, anchors: this.anchors, hasAnim, pivot: this.pivot, radius, minY: box.min.y, update };
  }
}
