import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshBVH, acceleratedRaycast } from "three-mesh-bvh";
import { capOn, type BuiltOrgan } from "./organs/kit";

/** Ray tests against 350k-triangle scans cost ~100 ms without a BVH; with one they are ~0.05 ms. */
const bvhReady = new WeakSet<THREE.BufferGeometry>();
function accelerate(mesh: THREE.Mesh) {
  const g = mesh.geometry;
  if (mesh.userData.dynamic || bvhReady.has(g)) return;
  (g as unknown as { boundsTree: MeshBVH }).boundsTree = new MeshBVH(g);
  mesh.raycast = acceleratedRaycast;
  bvhReady.add(g);
}

export type Axis = "x" | "y" | "z";

export interface ViewerEvents {
  onHotspot(id: string): void;
  onBackground(): void;
  /** Authoring probe: a point on the surface, in the frame hotspot coordinates are written in. */
  onAuthorPoint?(p: { x: number; y: number; z: number }): void;
}

export type Hs = Record<string, { label: string; color: string }>;

const AXES: Record<Axis, { normal: THREE.Vector3; cam: THREE.Vector3 }> = {
  x: { normal: new THREE.Vector3(1, 0, 0), cam: new THREE.Vector3(-1, 0.25, 0.6) },
  y: { normal: new THREE.Vector3(0, -1, 0), cam: new THREE.Vector3(0.3, 1, 0.6) },
  z: { normal: new THREE.Vector3(0, 0, -1), cam: new THREE.Vector3(0.4, 0.25, 1) },
};

const HOME_DIR = new THREE.Vector3(0.35, 0.18, 1).normalize();

function radialTexture(stops: [number, string][], size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The original's light rig and warm-to-cool environment probe, used by the light theme. */
function atelierRig(renderer: THREE.WebGLRenderer) {
  const rig = new THREE.Group();
  const dir = (color: string, power: number, x: number, y: number, z: number) => {
    const l = new THREE.DirectionalLight(color, power);
    l.position.set(x, y, z);
    rig.add(l);
  };
  rig.add(new THREE.AmbientLight("#ffffff", 0.42), new THREE.HemisphereLight("#fff8ee", "#33252d", 0.72));
  dir("#fff3e7", 3.5, 4.8, 6.5, 6.8);
  dir("#e6ecff", 1.12, -4.5, 1.2, 5.2);
  dir("#ffb7a5", 1.6, -4, 3.5, -5.5);
  const warm = new THREE.PointLight("#ff8d70", 0.72, 11, 2);
  warm.position.set(-3, -1.4, 3.5);
  const glow = new THREE.PointLight("#ee7c6a", 0.5, 8, 2);
  glow.position.set(2.8, 0.4, 2.8);
  rig.add(warm, glow);

  const width = 16;
  const height = 32;
  const data = new Uint8Array(width * height * 4);
  const top = new THREE.Color("#fff3e4");
  const bottom = new THREE.Color("#6b4f45");
  const mixed = new THREE.Color();
  for (let y = 0; y < height; y++) {
    mixed.copy(bottom).lerp(top, Math.pow(1 - y / (height - 1), 0.7));
    for (let x = 0; x < width; x++) data.set([mixed.r * 255, mixed.g * 255, mixed.b * 255, 255], (y * width + x) * 4);
  }
  const source = new THREE.DataTexture(data, width, height);
  source.mapping = THREE.EquirectangularReflectionMapping;
  source.colorSpace = THREE.SRGBColorSpace;
  source.needsUpdate = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(source).texture;
  pmrem.dispose();
  source.dispose();
  return { rig, glow, environment };
}

export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  readonly controls: OrbitControls;
  private host: HTMLElement;
  private overlay: HTMLElement;
  private events: ViewerEvents;
  private clock = new THREE.Clock();
  private time = 0;
  private w = 1;
  private h = 1;

  private organ: BuiltOrgan | null = null;
  private markers = new Map<string, HTMLElement>();
  private selected: string | null = null;
  private frameNo = 0;
  private occluded = new Map<string, boolean>();
  private rim = new THREE.DirectionalLight("#ffffff", 2.2);
  private particles: THREE.Points;
  private plinth = new THREE.Group();
  private glow!: THREE.Mesh;
  private disc = new THREE.Group();
  private light = false;
  private accent = "#ee7c6a";
  private studio = new THREE.Group();
  private studioEnv!: THREE.Texture;
  private atelier!: ReturnType<typeof atelierRig>;
  private plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  private ray = new THREE.Raycaster();
  private fitDist = 9;
  private tween: { t0: number; dur: number; p0: THREE.Vector3; p1: THREE.Vector3; c0: THREE.Vector3; c1: THREE.Vector3 } | null = null;
  private idleAt = 0;
  /** Render-on-demand: the canvas only redraws when something actually changed. */
  private dirty = true;
  private lastCam = new THREE.Vector3(1e9, 0, 0);

  state = { rotate: true, xray: false, section: false, axis: "x" as Axis, depth: 0, wire: false, iso: false, anim: true, quiz: false };
  private callout: HTMLElement | null = null;
  private authoring = false;
  private intro = 0;
  private origMat = new Map<THREE.Material, { transparent: boolean; opacity: number; depthWrite: boolean }>();

  constructor(host: HTMLElement, overlay: HTMLElement, events: ViewerEvents) {
    this.host = host;
    this.overlay = overlay;
    this.events = events;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.localClippingEnabled = true;
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.addEventListener("keydown", this.onKey);
    host.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.7;

    const key = new THREE.DirectionalLight("#fff1e0", 2.6);
    key.position.set(4, 6, 6);
    this.rim.position.set(-5, 2, -6);
    this.studio.add(key, this.rim, new THREE.HemisphereLight("#cfd8ff", "#3a2a2a", 0.35));
    this.studioEnv = this.scene.environment!;
    this.atelier = atelierRig(this.renderer);
    this.atelier.rig.visible = false;
    this.scene.add(this.studio, this.atelier.rig);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 16;
    this.controls.autoRotateSpeed = 1.1;
    this.controls.addEventListener("change", () => (this.dirty = true));
    this.controls.addEventListener("start", () => {
      this.idleAt = Infinity;
      this.tween = null;
    });
    this.controls.addEventListener("end", () => (this.idleAt = performance.now() + 3500));

    this.buildStage();
    this.particles = this.buildParticles();
    this.scene.add(this.particles);

    new ResizeObserver(() => this.resize()).observe(host);
    this.renderer.domElement.addEventListener("pointerdown", (e) => {
      (this.renderer.domElement as HTMLCanvasElement).dataset.down = `${e.clientX},${e.clientY}`;
    });
    this.renderer.domElement.addEventListener("pointerup", (e) => {
      const d = (this.renderer.domElement as HTMLCanvasElement).dataset.down?.split(",").map(Number);
      if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) >= 4) return;
      if (this.authoring) this.probe(e);
      else this.events.onBackground();
    });
    this.resize();
    this.loop();
  }

  // ---- stage ---------------------------------------------------------------
  private buildStage() {
    const aura = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 64),
      new THREE.MeshBasicMaterial({
        map: radialTexture([[0, "rgba(255,255,255,0.85)"], [0.45, "rgba(255,255,255,0.2)"], [1, "rgba(255,255,255,0)"]]),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: "#ffffff",
      }),
    );
    aura.rotation.x = -Math.PI / 2;
    this.glow = aura;

    const rings = new THREE.Group();
    [2.2, 2.9, 3.6].forEach((r, i) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.012, 128),
        new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.22 - i * 0.05, depthWrite: false }),
      );
      m.rotation.x = -Math.PI / 2;
      rings.add(m);
    });
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 48),
      new THREE.MeshBasicMaterial({
        map: radialTexture([[0, "rgba(0,0,0,0.65)"], [1, "rgba(0,0,0,0)"]]),
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.01;
    aura.position.y = 0.02;
    // the light theme stands the organ on the original's warm solid plinth instead of the glowing rings
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.48, 0.34, 56),
      new THREE.MeshStandardMaterial({ color: "#ead7c1", roughness: 0.78, metalness: 0 }),
    );
    top.position.y = -0.17;
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({
        map: radialTexture([[0, "rgba(94,62,42,0.62)"], [0.45, "rgba(94,62,42,0.26)"], [1, "rgba(94,62,42,0)"]]),
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
        toneMapped: false,
      }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.005;
    this.disc.add(top, contact);
    this.disc.visible = false;
    this.plinth.add(shadow, aura, rings, this.disc);
    this.scene.add(this.plinth);
  }

  private buildParticles() {
    const n = 360;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 3 + Math.random() * 6;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 8;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(
      g,
      new THREE.PointsMaterial({
        size: 0.05,
        map: radialTexture([[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]], 64),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: "#ffffff",
      }),
    );
  }

  setTheme(light: boolean) {
    this.light = light;
    this.studio.visible = !light;
    this.atelier.rig.visible = light;
    this.scene.environment = light ? this.atelier.environment : this.studioEnv;
    this.scene.environmentIntensity = light ? 1 : 0.7;
    this.renderer.toneMappingExposure = light ? 1.02 : 1;
    this.applySurface();
    this.plinth.children.forEach((o) => (o.visible = (o === this.disc) === light));
    this.setAccent(this.accent);
  }

  /** The original also tames the scans' normal and clearcoat detail; dark keeps them as shipped. */
  private applySurface() {
    if (!this.organ || this.organ.id === "stomach") return;
    for (const shell of this.organ.shells) {
      for (const m of Array.isArray(shell.material) ? shell.material : [shell.material]) {
        const p = m as THREE.MeshPhysicalMaterial;
        if (!p.isMeshStandardMaterial) continue;
        const base = (p.userData.base ??= { normal: p.normalScale.clone(), coat: p.clearcoat, coatRough: p.clearcoatRoughness });
        p.normalScale.copy(base.normal).multiplyScalar(this.light ? 0.62 : 1);
        if (p.isMeshPhysicalMaterial) {
          p.clearcoat = this.light ? THREE.MathUtils.clamp(base.coat, 0.08, 0.12) : base.coat;
          p.clearcoatRoughness = this.light ? 0.62 : base.coatRough;
        }
        p.needsUpdate = true;
      }
    }
  }

  setAccent(hex: string) {
    this.atelier.glow.color.set(hex);
    this.accent = hex;
    const c = new THREE.Color(hex);
    // additive glow disappears against cream, so the light theme uses the original's faint solid motes
    const motes = this.particles.material as THREE.PointsMaterial;
    motes.blending = this.light ? THREE.NormalBlending : THREE.AdditiveBlending;
    motes.opacity = this.light ? 0.3 : 0.55;
    motes.needsUpdate = true;
    this.dirty = true;
    this.rim.color.copy(c).lerp(new THREE.Color("#ffffff"), 0.25);
    motes.color.set(this.light ? "#e7a18e" : hex);
    (this.glow.material as THREE.MeshBasicMaterial).color.copy(c);
    this.plinth.children[2].children.forEach((r) => ((r as THREE.Mesh).material as THREE.MeshBasicMaterial).color.copy(c));
  }

  // ---- organ lifecycle -----------------------------------------------------
  setOrgan(organ: BuiltOrgan, hs: Hs) {
    if (this.organ) this.scene.remove(this.organ.root);
    this.markers.forEach((m) => m.remove());
    this.markers.clear();
    this.occluded.clear();
    this.selected = null;
    this.organ = organ;
    organ.shells.forEach(accelerate);
    this.applySurface();
    this.lastCam.set(1e9, 0, 0);
    this.dirty = true;
    this.scene.add(organ.root);
    this.fadeIn();
    this.state.xray = false;
    this.state.section = false;
    this.applyXray();
    this.applySection();
    this.applyWire();
    this.applyIso();
    organ.root.scale.setScalar(0.62);
    this.intro = performance.now();
    this.plinth.position.y = organ.minY - 0.3;
    organ.update(this.time, 0, this.state.anim);

    organ.anchors.forEach((a, i) => {
      const el = document.createElement("button");
      el.className = "hs";
      el.type = "button";
      el.dataset.id = a.id;
      el.innerHTML = `<i></i><b>${i + 1}</b><span></span>`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.events.onHotspot(a.id);
      });
      this.overlay.appendChild(el);
      this.markers.set(a.id, el);
    });
    this.setLabels(hs);
    this.fit(true);
  }

  /** A soft fade-in for the canvas and markers whenever an organ is placed. */
  private fadeIn() {
    for (const el of [this.renderer.domElement, this.overlay]) {
      el.style.transition = "none";
      el.style.opacity = "0";
      void el.offsetWidth;
      el.style.transition = "opacity 0.55s ease";
      el.style.opacity = "1";
    }
  }

  /** Removes the organ while the next one is still loading. */
  clearOrgan() {
    if (this.organ) this.scene.remove(this.organ.root);
    this.markers.forEach((m) => m.remove());
    this.markers.clear();
    this.organ = null;
    this.selected = null;
    this.dirty = true;
  }

  setLabels(hs: Hs) {
    this.markers.forEach((el, id) => {
      (el.querySelector("span") as HTMLElement).textContent = hs[id]?.label ?? id;
      el.style.setProperty("--hc", hs[id]?.color ?? "#ffffff");
    });
  }

  setCallout(el: HTMLElement | null) {
    this.callout = el;
  }

  setCanvasLabel(text: string) {
    this.renderer.domElement.setAttribute("aria-label", text);
  }

  setAuthoring(on: boolean) {
    this.authoring = on;
    this.renderer.domElement.style.cursor = on ? "crosshair" : "";
  }

  /** Raycasts the shell under the pointer and reports it in the frame the hotspot data is authored in. */
  private probe(e: PointerEvent) {
    if (!this.organ) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    (this.ray as unknown as { firstHitOnly: boolean }).firstHitOnly = true;
    this.ray.far = Infinity;
    const hit = this.ray.intersectObjects(this.organ.shells, false)[0];
    if (!hit) return;
    const p = this.organ.pivot.worldToLocal(hit.point.clone());
    this.events.onAuthorPoint?.({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) });
  }

  private onKey = (e: KeyboardEvent) => {
    if (!this.organ) return;
    if (e.key === "ArrowLeft") this.organ.root.rotation.y -= 0.08;
    else if (e.key === "ArrowRight") this.organ.root.rotation.y += 0.08;
    else if (e.key === "+" || e.key === "=") this.zoom(1);
    else if (e.key === "-") this.zoom(-1);
    else return;
    e.preventDefault();
    this.dirty = true;
  };

  /** Dollies towards (1) or away from (-1) the target, within the orbit limits. */
  zoom(dir: 1 | -1) {
    const to = this.camera.position.clone().sub(this.controls.target);
    const d = THREE.MathUtils.clamp(to.length() * (dir > 0 ? 0.8 : 1.25), this.controls.minDistance, this.controls.maxDistance);
    this.flyTo(this.controls.target.clone().add(to.setLength(d)), this.controls.target.clone(), 0.45);
  }

  /** Where a marker sits, as a 0–1 fraction of the viewport height. */
  hotspotScreenY(id: string): number | null {
    const a = this.organ?.anchors.find((x) => x.id === id);
    if (!a) return null;
    const v = a.node.getWorldPosition(new THREE.Vector3()).project(this.camera);
    return (-v.y * 0.5 + 0.5);
  }

  private fit(snapNow: boolean) {
    if (!this.organ) return;
    const vf = THREE.MathUtils.degToRad(this.camera.fov);
    const hf = 2 * Math.atan(Math.tan(vf / 2) * this.camera.aspect);
    this.fitDist = (this.organ.radius * 1.12) / Math.sin(Math.min(vf, hf) / 2);
    if (snapNow) {
      this.camera.position.copy(HOME_DIR).multiplyScalar(this.fitDist);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
    }
  }

  private resize() {
    const r = this.host.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.renderer.setSize(this.w, this.h);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
    this.fit(false);
    this.dirty = true;
  }

  // ---- tools ---------------------------------------------------------------
  private forEachMaterial(fn: (m: THREE.Material, mesh: THREE.Mesh) => void) {
    this.organ?.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => fn(m, mesh));
    });
  }

  /** Back faces are only needed while looking inside (X-ray / section), so single-sided otherwise. */
  private updateSide() {
    const inside = this.state.xray || this.state.section;
    this.forEachMaterial((m) => {
      if (!m.userData.capped) return;
      const side = inside ? THREE.DoubleSide : THREE.FrontSide;
      if (m.side !== side) {
        m.side = side;
        m.needsUpdate = true;
      }
    });
  }

  private applyXray() {
    const on = this.state.xray;
    this.organ?.shells.forEach((mesh) => {
      mesh.renderOrder = on ? 5 : 0;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!this.origMat.has(m)) this.origMat.set(m, { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite });
        const o = this.origMat.get(m)!;
        m.transparent = on || o.transparent;
        m.opacity = on ? 0.22 : o.opacity;
        m.depthWrite = on ? false : o.depthWrite;
        m.needsUpdate = true;
      }
    });
    this.updateSide();
  }

  private applySection() {
    const on = this.state.section;
    capOn.value = on ? 1 : 0;
    this.plane.set(AXES[this.state.axis].normal, -this.state.depth);
    this.forEachMaterial((m) => {
      const next = on ? [this.plane] : null;
      if ((m.clippingPlanes?.length ?? 0) !== (next?.length ?? 0)) m.needsUpdate = true;
      m.clippingPlanes = next;
    });
    this.updateSide();
  }

  private applyWire() {
    this.forEachMaterial((m) => {
      const w = m as THREE.MeshStandardMaterial;
      if ("wireframe" in w) w.wireframe = this.state.wire;
    });
  }

  /** Isolating drops the plinth, rings and particles so only the specimen remains. */
  private applyIso() {
    this.plinth.visible = !this.state.iso;
    this.particles.visible = !this.state.iso;
  }

  set<K extends keyof Viewer["state"]>(key: K, value: Viewer["state"][K]) {
    this.state[key] = value;
    this.dirty = true;
    if (key === "xray") this.applyXray();
    if (key === "section" || key === "axis" || key === "depth") {
      this.applySection();
      if (key === "section" && value) this.lookAtCut();
      if (key === "axis") this.lookAtCut();
    }
    if (key === "wire") this.applyWire();
    if (key === "iso") this.applyIso();
    if (key === "anim" && this.organ) this.organ.update(this.time, 0, this.state.anim);
  }

  private lookAtCut() {
    const d = AXES[this.state.axis].cam.clone().normalize();
    this.flyTo(d.multiplyScalar(this.fitDist), new THREE.Vector3(0, 0, 0));
  }

  private flyTo(pos: THREE.Vector3, target: THREE.Vector3, dur = 0.95) {
    this.dirty = true;
    this.tween = { t0: performance.now(), dur: dur * 1000, p0: this.camera.position.clone(), p1: pos, c0: this.controls.target.clone(), c1: target };
    this.idleAt = performance.now() + dur * 1000 + 2500;
  }

  resetView() {
    this.selected = null;
    this.updateSelectedClass();
    if (this.organ) this.organ.root.rotation.set(0, 0, 0);
    this.flyTo(HOME_DIR.clone().multiplyScalar(this.fitDist), new THREE.Vector3());
  }

  // ---- hotspots ------------------------------------------------------------
  focus(id: string | null) {
    this.selected = id;
    this.updateSelectedClass();
    if (!id || !this.organ) return;
    const a = this.organ.anchors.find((x) => x.id === id)!;
    if (a.inner && !this.state.xray && !this.state.section) {
      this.state.xray = true;
      this.applyXray();
    }
    const p = a.node.getWorldPosition(new THREE.Vector3());
    const dir = a.inner ? this.camera.position.clone().sub(this.controls.target).normalize() : p.clone().normalize();
    if (dir.lengthSq() < 0.01) dir.copy(HOME_DIR);
    const target = p.clone().multiplyScalar(0.6);
    this.flyTo(target.clone().addScaledVector(dir, this.fitDist * 0.62), target);
  }

  private updateSelectedClass() {
    this.markers.forEach((el, id) => el.classList.toggle("selected", id === this.selected));
  }

  flash(id: string, kind: "ok" | "bad" | null) {
    const el = this.markers.get(id);
    if (!el) return;
    el.classList.remove("ok", "bad");
    if (kind) el.classList.add(kind);
  }

  setQuiz(on: boolean) {
    this.state.quiz = on;
    this.overlay.classList.toggle("quiz", on);
    this.markers.forEach((el) => el.classList.remove("ok", "bad"));
    if (on) {
      this.selected = null;
      this.updateSelectedClass();
    }
  }

  /** Anchor ids the learner can be asked about (surface structures only). */
  askable(): string[] {
    return this.organ ? this.organ.anchors.filter((a) => !a.inner).map((a) => a.id) : [];
  }

  private updateMarkers() {
    if (!this.organ) return;
    const cam = this.camera.position;
    const moved = cam.distanceToSquared(this.lastCam) > 1e-4;
    const check = moved || this.frameNo % 30 === 0;
    if (check) this.lastCam.copy(cam);
    const open = this.state.xray || this.state.section;
    const v = new THREE.Vector3();
    for (const a of this.organ.anchors) {
      const el = this.markers.get(a.id)!;
      a.node.getWorldPosition(v);
      let visible = !a.inner || open;
      if (visible && this.state.section && this.plane.distanceToPoint(v) < 0) visible = false;
      if (visible && !open) {
        if (check) {
          const dir = v.clone().sub(cam);
          const dist = dir.length();
          this.ray.set(cam, dir.normalize());
          this.ray.far = dist - 0.12;
          (this.ray as unknown as { firstHitOnly: boolean }).firstHitOnly = true;
          this.occluded.set(a.id, this.ray.intersectObjects(this.organ.shells, false).length > 0);
        }
        if (this.occluded.get(a.id)) visible = false;
      }
      v.project(this.camera);
      if (v.z > 1) visible = false;
      el.style.transform = `translate(${((v.x * 0.5 + 0.5) * this.w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * this.h).toFixed(1)}px)`;
      el.classList.toggle("hidden", !visible);
      if (a.id === this.selected && this.callout) {
        const x = (v.x * 0.5 + 0.5) * this.w;
        this.callout.style.transform = `translate3d(${Math.round(x)}px, ${Math.round((-v.y * 0.5 + 0.5) * this.h)}px, 0)`;
        this.callout.dataset.side = x > this.w * 0.6 ? "left" : "right";
        this.callout.dataset.behind = visible ? "false" : "true";
      }
    }
  }

  // ---- output ------------------------------------------------------------------
  snapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/png");
  }

  /** Renders an organ once, alone, into a small transparent PNG for the rail. */
  thumbnail(organ: BuiltOrgan, size = 200): string {
    const prev = this.organ;
    const scene = new THREE.Scene();
    scene.environment = this.studioEnv;
    scene.environmentIntensity = 0.9;
    const key = new THREE.DirectionalLight("#fff1e0", 2.6);
    key.position.set(4, 6, 6);
    scene.add(key, new THREE.HemisphereLight("#cfd8ff", "#3a2a2a", 0.5));
    scene.add(organ.root);
    organ.update(0.2, 0, false);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    cam.position.copy(HOME_DIR).multiplyScalar((organ.radius * 1.05) / Math.sin(THREE.MathUtils.degToRad(16)));
    cam.lookAt(0, 0, 0);
    const pr = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.renderer.render(scene, cam);
    const url = this.renderer.domElement.toDataURL("image/png");
    scene.remove(organ.root);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(this.w, this.h);
    if (prev) this.scene.add(prev.root);
    this.dirty = true;
    return url;
  }

  // ---- frame loop ----------------------------------------------------------------
  private loop = () => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;
    this.frameNo++;

    let live = false;
    if (this.tween) {
      const k = Math.min(1, (performance.now() - this.tween.t0) / this.tween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.camera.position.lerpVectors(this.tween.p0, this.tween.p1, e);
      this.controls.target.lerpVectors(this.tween.c0, this.tween.c1, e);
      if (k >= 1) this.tween = null;
      live = true;
    }
    this.controls.autoRotate = this.state.rotate && !this.state.quiz && !this.selected && !this.tween && performance.now() > this.idleAt;
    if (this.controls.autoRotate) live = true;
    this.controls.update(); // fires "change" (→ dirty) while damping or rotating

    if (this.organ && this.intro) {
      const k = Math.min(1, (performance.now() - this.intro) / 650);
      const c = 1.5;
      const e = 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); // easeOutBack
      this.organ.root.scale.setScalar(0.62 + 0.38 * e);
      if (k >= 1) this.intro = 0;
      live = true;
    }
    if (this.organ && this.state.anim && this.organ.hasAnim) {
      this.organ.update(this.time, dt, true);
      live = true;
    }
    if (!live && !this.dirty) return; // nothing moved: leave the GPU idle

    this.particles.rotation.y += dt * 0.03;
    this.renderer.render(this.scene, this.camera);
    this.updateMarkers();
    this.dirty = false;
  };
}
