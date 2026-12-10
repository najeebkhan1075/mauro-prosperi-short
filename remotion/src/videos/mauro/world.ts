// Mauro Prosperi (1994 Marathon des Sables): Sahara start, sandstorm, lost,
// shrine + bats, second storm, leaking-tank analogy, oasis, Tuareg camp,
// Algeria border, return. Respectful: despair plain, no self-harm shown, no captions.
// Bridge look values unchanged (day az75/el48, golden az6/el7).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {}; // locked look: day az75/el48, golden az6/el7 from lights.ts
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private desert = new THREE.Group(); private startG = new THREE.Group(); private bottleG = new THREE.Group();
  private shrine = new THREE.Group(); private oasis = new THREE.Group(); private camp = new THREE.Group();
  private tank = new THREE.Group(); private shadeG = new THREE.Group(); private borderG = new THREE.Group();
  private heli = new THREE.Group(); private plane = new THREE.Group(); private flagIt = new THREE.Group();
  private rotor: THREE.Mesh | null = null; private flare!: THREE.Mesh; private spareBottle: THREE.Group | null = null;
  private camel: THREE.Group | null = null;
  private bats: THREE.Group[] = []; private smoke: THREE.Mesh[] = []; private drips: THREE.Mesh[] = []; private storm: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }

    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream=M("cream","#f0d9a8"), white=M("white","#f7f2e4"), stone=M("stone","#b8ab94");
    const wood=lam("woodBeam",()=>({map:beam()})), planks=lam("planksHD",()=>({map:planksHD()}));
    const glass=M("glass","#7fb6c9"), red=M("red","#c0353a"), terra=M("terra","#b85c38");
    const grass=M("grass","#6f9a48"), grassD=M("grassD","#527a38"), sand=M("sand","#e0c08a"), sandD=M("sandD","#cda66a"), sandL=M("sandL","#eed3a0");
    const lakeM=M("lake","#3a86b8"), hillM=M("hill","#5d8a4a"), thatch=M("thatch","#c9a45a");
    const dark=M("dark","#3a2f28"), blackboard=M("board","#2e6a4a"), blue=M("blue","#2f5f8f");
    const yellow=M("yellow","#e8b93a"), green=M("green","#2f7a3e"), steel=M("steel","#8d949c");

    // ---------- desert base (every shot): sand, dunes, rocks, dry tufts ----------
    {
      const G = this.desert;
      G.add(bx(sand, -60, -0.08, -30, 60, 0, 30));
      G.add(bx(sandD, -3.4, 0, -14, 3.4, 0.045, 16)); // worn track
      for (let i = 0; i < 9; i++) { const d = sph(i % 2 ? sandD : sandL, 10, -44 + i * 11, -1.2, -24 - (i % 3) * 5, 1.5, 0.34, 0.8); d.castShadow = false; G.add(d); }
      for (let i = 0; i < 6; i++) { const d = sph(sandL, 7, -36 + i * 14, -1.0, 17 + (i % 2) * 4, 1.4, 0.3, 0.7); d.castShadow = false; G.add(d); }
      for (const [x, z, r] of [[-7.5, -2, 0.8], [7.8, -1, 1.0], [-9, 4, 0.6], [9.2, 5, 0.7], [-5.5, -6, 0.9], [6, -7, 0.75]] as const)
        G.add(sph(stone, r, x, r * 0.45, z, 1.25, 0.75, 1));
      for (let i = 0; i < 16; i++) { const x = -13 + i * 1.75, z = i % 2 ? 6.4 : -5.4 - (i % 3);
        const tuft = mesh(new THREE.ConeGeometry(0.34, 0.85, 7), thatch, x, 0.42, z); G.add(tuft); }
      // footprints / goat tracks winding through
      for (let i = 0; i < 14; i++) { const fp = sph(sandD, 0.22, -6 + i * 0.95, 0.03, 4.6 - Math.sin(i * 0.7) * 0.9, 1.4, 0.18, 0.8); fp.castShadow = false; G.add(fp); }
      R.add(G);
    }
    // ---------- race start / checkpoint / return arch + tents + bottles ----------
    {
      const G = this.startG;
      for (const sx of [-1, 1]) { G.add(cyl(steel, 0.14, 0.16, 6.4, sx * 5.6, 3.2, -4.5, 10)); }
      G.add(bx(red, -5.6, 5.5, -4.65, 5.6, 6.45, -4.35));
      G.add(bx(yellow, -5.6, 5.82, -4.7, 5.6, 6.13, -4.3));
      for (const [x, z, c] of [[-9.5, -6, terra], [9.5, -6, blue], [-11, -1, yellow], [11, -1, terra]] as const) {
        const tent = mesh(new THREE.ConeGeometry(2.5, 2.7, 4), c, x, 1.35, z); tent.rotation.y = Math.PI / 4; G.add(tent);
        G.add(bx(dark, x - 0.45, 0, z + 1.55, x + 0.45, 1.35, z + 1.75));
      }
      // checkpoint table with water bottles
      G.add(bx(wood, 2.3, 0.92, 0.5, 4.9, 1.06, 1.5));
      for (const sx of [2.55, 4.65]) G.add(bx(dark, sx - 0.09, 0, 0.75, sx + 0.09, 0.92, 1.25));
      for (let i = 0; i < 5; i++) { G.add(cyl(glass, 0.15, 0.15, 0.62, 2.75 + i * 0.48, 1.38, 1.0, 10)); G.add(cyl(blue, 0.09, 0.09, 0.14, 2.75 + i * 0.48, 1.75, 1.0, 8)); }
      // route marker flags (vanish after the storm: hidden in shot 5 by visibility)
      for (let i = 0; i < 5; i++) { const x = -6 + i * 3, z = -2.5 - (i % 2) * 1.6;
        G.add(cyl(wood, 0.045, 0.045, 1.7, x, 0.85, z, 7)); G.add(bx(i % 2 ? yellow : red, x, 1.28, z - 0.03, x + 0.72, 1.68, z + 0.03)); }
      R.add(G);
    }
    // ---------- big bottle prop (nearly empty / spare bottle) ----------
    {
      const G = this.bottleG; G.position.set(1.15, 0, 1.1); G.scale.setScalar(0.55);
      G.add(cyl(glass, 0.42, 0.46, 1.5, 0, 0.75, 0, 14));
      G.add(cyl(blue, 0.38, 0.42, 0.28, 0, 0.15, 0, 14)); // last sip
      G.add(cyl(steel, 0.16, 0.3, 0.42, 0, 1.7, 0, 12));
      G.add(cyl(red, 0.18, 0.18, 0.16, 0, 1.98, 0, 12));
      const spare = new THREE.Group(); spare.position.set(-2.6, 0, 0.2);
      spare.add(cyl(yellow, 0.4, 0.44, 1.4, 0, 0.7, 0, 14));
      spare.add(cyl(steel, 0.15, 0.28, 0.4, 0, 1.58, 0, 12));
      spare.add(cyl(blue, 0.17, 0.17, 0.15, 0, 1.85, 0, 12));
      G.add(spare); this.spareBottle = spare;
      R.add(G);
    }
    // ---------- marabout shrine + Italian flag + bats ----------
    {
      const G = this.shrine; G.position.set(2.8, 0, -5.5);
      G.add(bx(white, -3.4, 0, -2.2, 3.4, 3.6, 2.2));
      G.add(bx(stone, -3.6, 0, 2.1, 3.6, 0.45, 2.5));
      const dome = sph(white, 2.5, 0, 3.55, 0, 1.15, 0.78, 0.85); G.add(dome);
      G.add(cyl(white, 0.85, 1.0, 4.6, -3.1, 2.3, -1.2, 12));
      G.add(mesh(new THREE.ConeGeometry(1.25, 1.5, 12), terra, -3.1, 5.35, -1.2));
      G.add(bx(dark, -0.62, 0, 2.2, 0.62, 2.5, 2.38)); // doorway
      G.add(bx(glass, 1.7, 1.8, 2.2, 2.7, 3.0, 2.36));
      const F = this.flagIt; F.position.set(0.6, 5.15, 0);
      F.add(cyl(steel, 0.05, 0.05, 2.6, 0, 1.0, 0, 8));
      F.add(bx(green, 0.05, 1.55, -0.03, 0.75, 2.25, 0.03));
      F.add(bx(white, 0.75, 1.55, -0.03, 1.45, 2.25, 0.03));
      F.add(bx(red, 1.45, 1.55, -0.03, 2.15, 2.25, 0.03));
      G.add(F);
      // lizards / beetles at the base
      for (let i = 0; i < 4; i++) { const lz = sph(green, 0.3, -2.6 + i * 1.5, 0.16, 3.1 + (i % 2) * 0.7, 1.9, 0.45, 0.7); G.add(lz);
        G.add(sph(green, 0.17, -2.05 + i * 1.5, 0.24, 3.1 + (i % 2) * 0.7)); }
      for (let i = 0; i < 5; i++) G.add(sph(dark, 0.17, -3 + i * 1.35, 0.13, 4.3 - (i % 2) * 0.5, 1.2, 0.7, 1));
      R.add(G);
      for (let i = 0; i < 6; i++) {
        const bat = new THREE.Group();
        bat.add(sph(dark, 0.24, 0, 0, 0, 1, 0.85, 1.25));
        const wl = bx(dark, -0.95, -0.04, -0.18, -0.15, 0.05, 0.18); wl.rotation.z = 0.35; bat.add(wl);
        const wr = bx(dark, 0.15, -0.04, -0.18, 0.95, 0.05, 0.18); wr.rotation.z = -0.35; bat.add(wr);
        bat.add(mesh(new THREE.ConeGeometry(0.11, 0.3, 6), dark, -0.13, 0.3, 0));
        bat.add(mesh(new THREE.ConeGeometry(0.11, 0.3, 6), dark, 0.13, 0.3, 0));
        this.bats.push(bat); R.add(bat);
      }
    }
    // ---------- helicopter + aircraft + flare + smoke ----------
    {
      const H = this.heli;
      H.add(sph(terra, 1.15, 0, 0, 0, 1.55, 0.95, 0.95));
      H.add(sph(glass, 0.72, 1.25, 0.12, 0, 0.9, 0.8, 0.85));
      H.add(bx(terra, -3.6, -0.16, -0.2, -1.2, 0.24, 0.2));
      H.add(bx(red, -3.85, 0.1, -0.08, -3.45, 1.05, 0.08));
      const rotor = bx(dark, -2.6, 1.18, -0.14, 2.6, 1.3, 0.14); H.add(rotor); this.rotor = rotor;
      H.add(cyl(steel, 0.07, 0.07, 0.55, 0, 0.95, 0, 8));
      for (const sz of [-0.65, 0.65]) { H.add(bx(steel, -1.3, -1.35, sz - 0.06, 1.5, -1.22, sz + 0.06));
        H.add(bx(steel, -0.8, -1.3, sz - 0.05, -0.65, -0.75, sz + 0.05)); H.add(bx(steel, 0.9, -1.3, sz - 0.05, 1.05, -0.75, sz + 0.05)); }
      R.add(H);
      const P = this.plane;
      const fus = cyl(white, 0.62, 0.5, 5.6, 0, 0, 0, 14); fus.rotation.z = Math.PI / 2; P.add(fus);
      P.add(bx(blue, -0.7, -0.1, -2.7, 0.75, 0.12, 2.7));
      P.add(bx(red, -2.85, 0.25, -0.09, -2.35, 1.45, 0.09));
      P.add(sph(glass, 0.5, 2.55, 0.18, 0, 1, 0.8, 0.9));
      R.add(P);
      const flare = sph(yellow, 0.22, 0, 0, 0); flare.castShadow = false; this.flare = flare; R.add(flare);
      for (let i = 0; i < 7; i++) { const sm = sph(M("smoke", "#8d929c"), 0.55, 0, 0, 0, 1.25, 0.8, 1); sm.castShadow = false; this.smoke.push(sm); R.add(sm); }
    }
    // ---------- leaking water tank analogy ----------
    {
      const G = this.tank; G.position.set(1.0, 0, -1.4); G.scale.setScalar(0.85);
      G.add(cyl(steel, 1.85, 1.85, 4.3, 0, 2.65, 0, 22));
      G.add(cyl(lakeM, 1.88, 1.88, 1.5, 0, 1.55, 0, 22)); // water level band
      G.add(mesh(new THREE.ConeGeometry(2.05, 1.0, 22), terra, 0, 5.3, 0));
      for (const sx of [-1.35, 1.35]) G.add(bx(dark, sx - 0.14, 0, -0.14, sx + 0.14, 0.85, 0.14));
      const pipe = cyl(steel, 0.14, 0.14, 1.7, -1.95, 1.15, 0.5, 10); pipe.rotation.z = 0.5; G.add(pipe);
      G.add(cyl(red, 0.24, 0.24, 0.18, -2.32, 1.62, 0.5, 12));
      R.add(G);
      for (let i = 0; i < 6; i++) { const d = sph(lakeM, 0.16, 0, 0, 0, 0.8, 1.35, 0.8); d.castShadow = false; this.drips.push(d); R.add(d); }
    }
    // ---------- shade tree + snake (dawn/evening walk) ----------
    {
      const G = this.shadeG; G.position.set(4.4, 0, -4.4);
      const trunk = cyl(wood, 0.28, 0.42, 3.4, 0, 1.7, 0, 10); trunk.rotation.z = 0.16; G.add(trunk);
      G.add(sph(grassD, 2.3, 0.5, 3.9, 0, 1.5, 0.42, 1.05));
      G.add(sph(grass, 1.7, -1.2, 3.55, 0.4, 1.3, 0.4, 0.9));
      const b = new Batch(); prop(b, kit, "plant_bush", -8.2, 0, 0.5, 1.1); prop(b, kit, "plant_bush", 1.8, 0, 1.6, 0.95); b.build(G, false);
      // snake: S-curve of green spheres + head; lizard beside
      for (let i = 0; i < 9; i++) G.add(sph(green, 0.18, -7.6 + i * 0.4, 0.14, 5.6 + Math.sin(i * 0.95) * 0.45, 1.25, 0.65, 1));
      G.add(sph(green, 0.25, -4.25, 0.28, 5.35, 1.3, 0.8, 0.9));
      G.add(sph(green, 0.27, -2.6, 0.15, 6.1, 1.9, 0.45, 0.7));
      R.add(G);
    }
    // ---------- oasis ----------
    {
      const G = this.oasis;
      const puddle = cyl(lakeM, 2.45, 2.45, 0.09, 2.1, 0.05, 0.9, 26); puddle.scale.set(1.35, 1, 0.8); G.add(puddle);
      const shine = cyl(white, 1.3, 1.3, 0.1, 1.7, 0.06, 0.7, 22); shine.scale.set(1.3, 1, 0.55); shine.castShadow = false; G.add(shine);
      for (const [x, z, lean] of [[-3.6, -2.6, 0.22], [5.8, -3.0, -0.2], [0.6, -5.2, 0.1], [-6.4, 0.6, 0.3]] as const) {
        const trunk = cyl(wood, 0.2, 0.34, 4.6, x, 2.3, z, 9); trunk.rotation.z = lean; G.add(trunk);
        const topX = x - Math.sin(lean) * 4.4;
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2;
          const fr = sph(grass, 1.15, topX + Math.cos(a) * 1.25, 4.85 - Math.abs(Math.sin(a)) * 0.25, z + Math.sin(a) * 1.25, 1.25, 0.16, 0.42);
          fr.rotation.y = -a; G.add(fr); }
        G.add(sph(terra, 0.3, topX + 0.3, 4.35, z + 0.25)); G.add(sph(terra, 0.26, topX - 0.32, 4.3, z - 0.2));
      }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2;
        G.add(sph(grass, 0.36, 2.1 + Math.cos(a) * 3.5, 0.16, 0.9 + Math.sin(a) * 2.15, 1.3, 0.5, 1)); }
      R.add(G);
    }
    // ---------- Tuareg camp: tents, camel, goats, mint tea ----------
    {
      const G = this.camp;
      for (const [x, z, c] of [[-7.5, -5.5, terra], [7.8, -5.8, blue], [0.5, -8.2, thatch]] as const) {
        const tent = mesh(new THREE.ConeGeometry(2.9, 3.1, 4), c, x, 1.55, z); tent.rotation.y = Math.PI / 4; G.add(tent);
        G.add(bx(dark, x - 0.5, 0, z + 1.85, x + 0.5, 1.55, z + 2.05));
      }
      G.add(bx(red, -1.7, 0.02, 1.2, 1.7, 0.1, 2.9)); // rug
      G.add(bx(yellow, -1.7, 0.1, 1.85, 1.7, 0.14, 2.3));
      // teapot + cups on a low tray
      G.add(cyl(steel, 0.62, 0.62, 0.09, 0.7, 0.3, 2.0, 18));
      G.add(sph(steel, 0.32, 0.7, 0.6, 2.0, 1, 0.9, 1));
      const spout = cyl(steel, 0.05, 0.11, 0.55, 0.32, 0.75, 2.0, 8); spout.rotation.z = 0.8; G.add(spout);
      for (let i = 0; i < 3; i++) G.add(cyl(white, 0.12, 0.1, 0.18, 0.3 + i * 0.42, 0.44, 2.5, 10));
      // camel
      const C = new THREE.Group(); C.position.set(3.9, 0, -2.4); C.scale.setScalar(0.8); C.rotation.y = -0.5;
      C.add(sph(thatch, 1.05, 0, 2.15, 0, 1.65, 0.95, 0.85));
      C.add(sph(thatch, 0.72, -0.15, 3.05, 0, 1.1, 0.85, 0.8)); // hump
      C.add(bx(red, -0.85, 3.15, -0.62, 0.55, 3.42, 0.62)); // saddle blanket
      const neck = cyl(thatch, 0.3, 0.42, 1.9, 1.85, 2.95, 0, 10); neck.rotation.z = -0.55; C.add(neck);
      C.add(sph(thatch, 0.42, 2.65, 3.85, 0, 1.45, 0.8, 0.75));
      C.add(sph(dark, 0.09, 2.8, 4.0, 0.3)); C.add(sph(dark, 0.09, 2.8, 4.0, -0.3));
      for (const [lx, lz] of [[-1.15, 0.42], [-1.15, -0.42], [1.15, 0.42], [1.15, -0.42]] as const) {
        C.add(cyl(thatch, 0.17, 0.13, 2.0, lx, 1.0, lz, 8)); C.add(sph(dark, 0.2, lx + 0.08, 0.1, lz, 1.3, 0.5, 1)); }
      const tail = cyl(thatch, 0.07, 0.1, 1.3, -1.85, 2.2, 0, 7); tail.rotation.z = 0.35; C.add(tail);
      G.add(C); this.camel = C;
      // goats
      for (const [x, z, c] of [[-5.2, 0.6, white], [-4.0, 1.8, stone], [2.7, 1.6, white]] as const) {
        const gt = new THREE.Group(); gt.position.set(x, 0, z); gt.rotation.y = x;
        gt.add(sph(c, 0.52, 0, 0.78, 0, 1.5, 0.9, 0.8));
        gt.add(sph(c, 0.3, 0.85, 1.12, 0, 1.25, 0.9, 0.8));
        gt.add(mesh(new THREE.ConeGeometry(0.09, 0.42, 6), dark, 0.68, 1.5, 0.16));
        gt.add(mesh(new THREE.ConeGeometry(0.09, 0.42, 6), dark, 0.68, 1.5, -0.16));
        for (const [lx, lz] of [[-0.5, 0.22], [-0.5, -0.22], [0.5, 0.22], [0.5, -0.22]] as const)
          gt.add(cyl(c, 0.09, 0.07, 0.75, lx, 0.37, lz, 7));
        G.add(gt);
      }
      R.add(G);
    }
    // ---------- border flags (Morocco -> Algeria) + distance stones ----------
    {
      const G = this.borderG;
      const flagPole = (x: number, cols: string[]) => {
        G.add(cyl(steel, 0.06, 0.08, 5.6, x, 2.8, -2.9, 9));
        cols.forEach((c, i) => G.add(bx(M("flag" + c, c), x + 0.08 + i * 0.62, 4.15, -2.96, x + 0.7 + i * 0.62, 5.35, -2.84)));
      };
      flagPole(-5.4, ["#c1272d"]); // Morocco red
      G.add(sph(green, 0.2, -5.02, 4.75, -2.78, 1, 1, 0.35));
      flagPole(3.2, ["#1f7a3a", "#f7f2e4"]); // Algeria green/white
      G.add(sph(red, 0.22, 3.9, 4.75, -2.78, 1, 1, 0.35));
      for (let i = 0; i < 9; i++) G.add(sph(stone, 0.34, -5.6 + i * 1.35, 0.16, -1.6 + Math.sin(i * 0.8) * 0.8, 1.2, 0.6, 1));
      R.add(G);
    }
    // ---------- sandstorm particles ----------
    {
      for (let i = 0; i < 42; i++) {
        const p = mesh(new THREE.PlaneGeometry(1.6 + (i % 4) * 0.55, 0.42), new THREE.MeshBasicMaterial({ color: "#d9a860", transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }));
        p.castShadow = false; p.layers.set(NOINK); this.storm.push(p); R.add(p);
      }
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 10;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.desert.visible = true;
    this.startG.visible = [2, 3, 14].includes(id);
    this.bottleG.visible = [1, 5, 6].includes(id);
    if (this.spareBottle) this.spareBottle.visible = id === 6;
    this.shrine.visible = [8, 9].includes(id);
    this.heli.visible = id === 7;
    this.plane.visible = id === 9;
    this.tank.visible = id === 10;
    this.shadeG.visible = id === 11;
    this.oasis.visible = id === 12;
    this.camp.visible = id === 13;
    this.borderG.visible = id === 14;
    this.flagIt.rotation.y = Math.sin(t * 2.2) * 0.14;
    // bats circle the shrine tower (shot 8; a few still flutter in 9)
    this.bats.forEach((bat, i) => {
      bat.visible = id === 8 || id === 9;
      if (!bat.visible) return;
      const a = t * (0.9 + i * 0.13) + i * 1.7, r = 3.4 + (i % 3) * 1.1;
      bat.position.set(2.8 + Math.cos(a) * r, 5.6 + Math.sin(t * 2.4 + i * 2) * 0.7 + (i % 2), -5.5 + Math.sin(a) * r * 0.6);
      bat.rotation.y = -a; bat.rotation.z = Math.sin(t * 9 + i * 3) * 0.28;
    });
    // helicopter crosses, flare rises and fades unseen (shot 7)
    if (id === 7) {
      const u = smooth((tau - 28.892) / 3.42);
      this.heli.position.set(-11 + u * 23, 6.1 + Math.sin(t * 2) * 0.3, -10.5);
      this.heli.rotation.y = 0.12;
      if (this.rotor) this.rotor.rotation.y = t * 38;
      const fu = clamp01((tau - 30.3) / 1.5);
      this.flare.visible = fu > 0 && fu < 1;
      this.flare.position.set(0.7, 2.6 + fu * 4.6, 2.4);
      this.flare.scale.setScalar(0.65 - fu * 0.35);
    } else this.flare.visible = false;
    // aircraft + smoke signal + second storm (shot 9)
    if (id === 9) {
      const u = smooth((tau - 37.377) / 2.84);
      this.plane.position.set(-12 + u * 25, 7.4, -11);
      this.plane.rotation.z = Math.sin(t * 1.6) * 0.05;
      this.smoke.forEach((sm, i) => {
        const cyc = ((t * 0.32) + i / 7) % 1;
        sm.visible = tau < 42.3;
        sm.position.set(-3.6 + cyc * 1.8, 0.6 + cyc * 3.6, -2.2 - cyc * 0.8);
        sm.scale.setScalar(0.35 + cyc * 0.75);
      });
    } else this.smoke.forEach((sm) => { sm.visible = false; });
    // tank drips (shot 10)
    this.drips.forEach((d, i) => {
      d.visible = id === 10;
      if (!d.visible) return;
      const cyc = ((t * 0.85) + i / 6) % 1;
      d.position.set(-0.97, 1.35 - cyc * 1.25, -0.98);
      d.scale.set(0.8, 1.35, 0.8);
    });
    if (this.camel) this.camel.rotation.y = -0.5 + Math.sin(t * 0.8) * 0.07;
    // sandstorm streaks (shots 4 and 9)
    const stormOn = id === 4 || (id === 9 && tau < 40.6);
    this.storm.forEach((p, i) => {
      p.visible = stormOn;
      if (!stormOn) return;
      const speed = 9 + (i % 5) * 2.2;
      const x = (((i * 3.71 + t * speed) % 30) + 30) % 30 - 15;
      p.position.set(x, 0.5 + ((i * 1.37) % 5.2) + Math.sin(t * 3 + i) * 0.25, -4 + ((i * 2.13) % 9));
      p.rotation.set(0, 0.35, -0.1 + Math.sin(t * 4 + i) * 0.08);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
