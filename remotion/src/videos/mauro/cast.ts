// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so townsfolk in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, INK, bodyFront, bodySide, swingKid, soldier, townsfolk, OFFICER, KID, PARENT, fxNote, fxBurst, fxPuff, fxStars, fxCreak, fxRing, fxBlob, fxShadow, fxContact, fxPlank, fxDrum, fxSplash,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, D0, POND_AT, SHOTS, smooth, clamp01, EXPLODE,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const SOLDIER = [0, 1, 2, 3].map((v) => soldier(v));
const BARE = [0, 1, 2, 3].map((v) => soldier(v, { hat: null }));
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = { 5: [20.558], 9: [42.3] };
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- crowd by shot ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };


// Mauro Prosperi cast: Mauro in a red runner top, fellow Marathon des Sables
// runners, his grandfather (memory), Tuareg girl + grandmother + women.
// Respectful: exhaustion/despair shown plainly, no self-harm depiction, no captions.
const MAURO: Outfit = { jacket: "#d94f30", pants: "#2f3a52", boots: "#3a2a20", hat: "hair", hair: "#3a2618", skin: "#d9a077" };
const MAURO_TIRED: Outfit = { jacket: "#c96a4a", pants: "#3a4055", boots: "#3a2a20", hat: "hair", hair: "#3a2618", skin: "#c98f66" };
const RUNNER = (v = 0): Outfit => ({ jacket: ["#2f7ab8", "#e8b93a", "#3f9a5a", "#7b5ac9", "#e86e78", "#2f8a8a"][v % 6],
  pants: ["#2f3a52", "#5a3b2a", "#3b3f52"][v % 3], boots: "#3a2a20", hat: v % 2 ? "cap" : "hair",
  cap: ["#f4ecd8", "#c0353a", "#2f5f8f"][v % 3], hair: "#241a14", skin: ["#d9a077", "#8a5a3b", "#f5c9a0", "#6e452a"][v % 4] });
const GRANDAD: Outfit = { jacket: "#5d6a3a", pants: "#4a4038", boots: "#3a2a20", hat: "hair", hair: "#8a8578", skin: "#d9a077", moustache: "#8a8578" };
const TUAREG = (v = 0): Outfit => ({ jacket: ["#2a3a8a", "#6a2a6a", "#1f6a6a"][v % 3], pants: "#5d3a24", boots: "#3a2a20",
  hat: "hair", hair: "#1a1210", dress: ["#2f4a9a", "#7b3a7b", "#2a7a7a"][v % 3], skin: ["#8a5a3b", "#6e452a", "#9c6b45"][v % 3] });
const GIRL_T: Outfit = { jacket: "#2a9a8a", pants: "#6e452a", boots: "#3a2a20", hat: "hair", hair: "#1a1210", dress: "#35a894", skin: "#8a5a3b", build: "kid" };
const put = (t: number, cam: CamInfo, out: Stage, i: number, o: Outfit, okey: string, x: number, y: number, z: number, expr: any, mode: any = "stand", scaleIn = 1.05, wave?: number, roll = 0, phaseOff = 0) => {
  const scale = o.build === "kid" ? scaleIn * 1.24 : scaleIn * 1.08;
  out.places.push({ ...person(cam, { i, o, okey }, x, y, z, { side: false, mirror: false },
    { mode, expr, blink: lidAt(t, i), look: 0, phase: ((t * 1.15 + phaseOff) % 1 + 1) % 1, ...(wave !== undefined ? { wave } : {}) }, {}, scale), roll });
  if (y < 0.15 && mode !== "sit") blob(out, x, y, z, scale);
};
const mauro = (t: number, cam: CamInfo, out: Stage, x: number, z: number, expr: any, mode: any = "stand", scale = 1.14, wave?: number, roll = 0, tired = false) =>
  put(t, cam, out, 7, tired ? MAURO_TIRED : MAURO, tired ? "mauroTired" : "mauro", x, 0, z, expr, mode, scale, wave, roll, 0.3);
const runners = (t: number, cam: CamInfo, out: Stage, list: [number, number][], expr: any = "neutral", mode: any = "march", scale = 1.0) => {
  list.forEach(([x, z], i) => put(t, cam, out, 100 + i, RUNNER(i), `runner${i % 6}`, x, 0, z, expr, mode, scale, undefined, 0, i * 0.17));
};
export const stage = (id: number, t: number, cam: CamInfo, _x: number): Stage => {
  const out: Stage = { places: [], fx: [] }; const s = SHOTS[id - 1], tau = s.tau(t); LNAME = s.light; findSun(cam, SUN);
  if (id === 1) { // hook: alone in the Sahara, bat blood and urine
    mauro(t, cam, out, 0, 2.4, "pained", "stroll", 1.22, undefined, 0.03, true);
    const u = (t * 0.5) % 1; out.fx.push({ key: `stars${q(u, 24)}`, cw: 420, ch: 210, draw: (p) => fxStars(p, q(u, 24)), x: 0, y: 3.7, z: 2.4, w: 2.2, h: 1.1 });
  } else if (id === 2) { // setting: Marathon des Sables start, 251 km
    mauro(t, cam, out, 0, 2.6, "grin", "march", 1.16);
    runners(t, cam, out, [[-4.2, 1.4], [-2.2, 2.0], [2.2, 2.0], [4.2, 1.4], [-3.1, -0.6], [3.1, -0.6]], "smile", "march", 1.04);
  } else if (id === 3) { // training, food + compass, water at checkpoints
    mauro(t, cam, out, -1.2, 2.4, "neutral", "march", 1.16);
    runners(t, cam, out, [[-4.0, 1.2], [1.6, 1.6], [4.0, 0.6]], "neutral", "march", 1.02);
    put(t, cam, out, 301, RUNNER(5), "official", 3.5, 0, 2.2, "smile", "stand", 1.08, Math.sin(t * 5) * 0.4 + 0.5);
  } else if (id === 4) { // day four sandstorm, kept running
    mauro(t, cam, out, 0, 2.5, tau > 16.5 ? "shock" : "nervous", "march", 1.2, undefined, 0.06);
    runners(t, cam, out, [[-5.2, -0.4], [5.2, -0.4]], "nervous", "march", 0.96);
  } else if (id === 5) { // luckily survived / unluckily markers vanished
    mauro(t, cam, out, 0, 2.5, tau > 20.558 ? "dazed" : "relief", "stand", 1.18, undefined, 0, tau > 20.558);
  } else if (id === 6) { // grandfather's advice, spare bottle
    mauro(t, cam, out, -1.9, 2.5, "nervous", "stand", 1.14, undefined, 0, true);
    put(t, cam, out, 401, GRANDAD, "grandad", 1.35, 0, 1.7, "stern", "stand", 1.1, Math.sin(t * 3) * 0.3 + 0.5);
  } else if (id === 7) { // helicopter, tiny flare unseen
    mauro(t, cam, out, 0, 2.5, "shock", "stand", 1.16, Math.sin(t * 7) * 0.5 + 0.5, 0, true);
  } else if (id === 8) { // marabout shrine, Italian flag, bats/lizards/beetles
    mauro(t, cam, out, -1.6, 2.6, "relief", "stand", 1.14, undefined, 0, true);
  } else if (id === 9) { // second storm, despair, morning resolve
    if (tau < 42.3) put(t, cam, out, 7, MAURO_TIRED, "mauroTired", 0, 0.35, 2.5, "dazed", "sit", 1.14);
    else mauro(t, cam, out, 0, 2.5, "relief", "stand", 1.16, undefined, 0, true);
  } else if (id === 10) { // leaking water tank analogy
    mauro(t, cam, out, -1.75, 2.5, "pained", "stand", 1.14, undefined, 0, true);
  } else if (id === 11) { // dawn/evening walking, shade, roots, snakes/lizards
    const x = -3.4 + smooth((tau - 46.684) / 4.356) * 6.8;
    mauro(t, cam, out, x, 2.4, "nervous", "stroll", 1.14, undefined, 0.02, true);
  } else if (id === 12) { // oasis puddle, sipping for hours
    put(t, cam, out, 7, MAURO_TIRED, "mauroTired", -1.9, 0.3, 2.4, tau > 53.175 ? "pained" : "relief", "sit", 1.16);
  } else if (id === 13) { // Tuareg girl, grandmother, mint tea, camel
    mauro(t, cam, out, -1.55, 2.5, "relief", "stand", 1.12, undefined, 0, true);
    put(t, cam, out, 501, GIRL_T, "tuaregGirl", 0.15, 0, 2.7, "shock", "stand", 1.05, Math.sin(t * 5) * 0.4 + 0.5);
    put(t, cam, out, 502, TUAREG(1), "grandmother", 1.75, 0, 2.3, "smile", "stand", 1.1, Math.sin(t * 4) * 0.4 + 0.5);
    put(t, cam, out, 503, TUAREG(0), "tuareg0", 3.1, 0, 1.2, "smile", "stand", 1.05);
    put(t, cam, out, 504, TUAREG(2), "tuareg2", -3.9, 0, 1.2, "neutral", "stand", 1.02);
  } else if (id === 14) { // 291 km into Algeria, recovery, returned to race again
    mauro(t, cam, out, 0, 2.6, tau > 65.273 ? "grin" : "relief", "march", 1.18);
    runners(t, cam, out, [[-2.9, 1.2], [-1.7, 1.8], [1.7, 1.8], [2.9, 1.2]], "smile", "march", 1.02);
  }
  return out;
};
export const splashFx=(_tau:number,_out:Stage)=>{};
export const sparkFx=(_tau:number,_out:Stage,_bx:number)=>{};
export { FPS };
