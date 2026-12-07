// Hero scene: a glossy white 3D printer (cobalt hero) you can spin (like a rubber duck on a desk).
// The printer is printing my son's car; his dino, giraffe, robot and corn sit around it
// as "printed" toys, and the laptop lists where I've worked.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const stage = document.getElementById('printerStage');
if (stage) init(stage);

function init(stage) {
  const C = {
    blue: 0x2f5bff, sky: 0x86b4ff, navy: 0x22295a, cream: 0xfff3df, white: 0xffffff,
    red: 0xff4b4b, orange: 0xff8a2b, yellow: 0xffc21a, green: 0x2fc862, darkGreen: 0x23a453,
    mint: 0xb4f2c8, teal: 0x14b8b0, pink: 0xff7eb9, purple: 0x8f6bff, lilac: 0xc9b8ff,
    brown: 0xa0602f, ink: 0x15151c, floor: 0xff9fcb,
    fil: 0xff5a1f, shell: 0xf4f3ef, steel: 0xd9dbe3,
  };
  // everything printed comes out in one orange filament; only eyes/smiles stay ink
  const printed = fn => color => fn(color === C.ink || color === C.white ? color : C.fil);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- renderer, light, camera
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8f9bff, 0.55));
  const sun = new THREE.DirectionalLight(0xfff6ea, 2.8);
  sun.position.set(5, 12, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xb9c4ff, 1.1);
  rim.position.set(-8, 5, -3);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
  const target = new THREE.Vector3(0.1, 2.25, 0.7);
  const camDir = new THREE.Vector3(6, 6.2, 10).normalize();

  const root = new THREE.Group();
  scene.add(root);

  // ---------------------------------------------------------------- materials & primitives
  const matCache = new Map();
  const toyMat = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.38, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 0.45, ...extra,
  });
  const mat = color => {
    if (!matCache.has(color)) matCache.set(color, toyMat(color));
    return matCache.get(color);
  };
  function mesh(geo, material) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  const box = (w, h, d, color, r = 0.06) =>
    mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, Math.min(w, h, d) / 2 - 0.001)), mat(color));
  const cyl = (r, h, color, { rTop = r, seg = 36 } = {}) => mesh(new THREE.CylinderGeometry(rTop, r, h, seg), mat(color));
  const sphere = (r, color) => mesh(new THREE.SphereGeometry(r, 24, 16), mat(color));

  // rounded polygon -> THREE.Shape (SVG coords, y flipped)
  function rshape(pts, r) {
    const n = pts.length, rs = Array.isArray(r) ? r : Array(n).fill(r);
    const s = new THREE.Shape();
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const v1 = [p0[0] - p1[0], p0[1] - p1[1]], v2 = [p2[0] - p1[0], p2[1] - p1[1]];
      const l1 = Math.hypot(...v1) || 1, l2 = Math.hypot(...v2) || 1;
      const k = Math.min(rs[i], l1 / 2, l2 / 2);
      const a = [p1[0] + v1[0] / l1 * k, p1[1] + v1[1] / l1 * k];
      const b = [p1[0] + v2[0] / l2 * k, p1[1] + v2[1] / l2 * k];
      if (i === 0) s.moveTo(a[0], -a[1]); else s.lineTo(a[0], -a[1]);
      s.quadraticCurveTo(p1[0], -p1[1], b[0], -b[1]);
    }
    s.closePath();
    return s;
  }

  // ---------------------------------------------------------------- toys from his drawings, rubber-duck style:
  // solid colour blocks, soft matte shading, puffy rounded volumes, big glossy black eyes, no lines.
  const DUCK = {
    yellow: 0xf7cf2f, orange: 0xec6d1e, green: 0x5fbf55, lightGreen: 0xa6dc84, leaf: 0x3e9e4a,
    blue: 0x4d9ff0, deepBlue: 0x2f74cc, pink: 0xff8fb1, brown: 0xc0844a, red: 0xf0553d, cream: 0xfff1d0, dark: 0x2a2a33,
  };
  // flat "rubber duck" look: a soft matcap (barely darker towards the rims), unaffected by the scene
  // lights, no gloss, no shadows — the colour block does all the work
  const duckMatcap = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(108, 96, 10, 128, 128, 132);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#fbfaf8'); gr.addColorStop(0.85, '#e9e6e1'); gr.addColorStop(1, '#d6d2cc');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const duckCache = new Map();
  const duckMat = color => {
    if (!duckCache.has(color)) duckCache.set(color, new THREE.MeshMatcapMaterial({ color, matcap: duckMatcap, toneMapped: false }));
    return duckCache.get(color);
  };
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a, toneMapped: false });
  // everything in rubber-duck yellow; small accents (spikes, beak-like bits, tufts) in duck-beak orange
  const DUCK_Y = 0xf8d84c, DUCK_O = 0xec7a2f;
  const ACCENTS = new Set([DUCK.orange, DUCK.pink, DUCK.red, DUCK.brown, DUCK.cream, DUCK.dark]);
  const duckYellow = color => duckMat(ACCENTS.has(color) ? DUCK_O : DUCK_Y);
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  class Figure {
    constructor(s, matFn = duckYellow) {
      this.s = s; this.m = matFn;
      this.group = new THREE.Group();
      this.inner = new THREE.Group();
      this.inner.scale.setScalar(s);
      this.group.add(this.inner);
    }
    add(m) { this.inner.add(m); return m; }
    // puffy slab: front surface bulges out to z + d, edges fully rounded
    extrude(shape, { z = 0, d = 40, color, puff = 14 }) {
      const bt = Math.min(d * 0.45, puff * 1.25), bs = Math.min(puff, d * 0.45);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(1, d - 2 * bt), bevelEnabled: true, bevelThickness: bt, bevelSize: bs,
        bevelOffset: -bs, bevelSegments: 10, curveSegments: 20,
      });
      const m = mesh(geo, this.m(color));
      m.position.z = z + bt;
      return this.add(m);
    }
    part(pts, r, o) { return this.extrude(rshape(pts, r), o); }
    disc(x, y, r, o) { const s = new THREE.Shape(); s.absarc(x, -y, r, 0, Math.PI * 2); return this.extrude(s, o); }
    blob(x, y, z, rx, ry, rz, color, material) {
      const m = mesh(new THREE.SphereGeometry(1, 32, 20), material || this.m(color));
      m.position.set(x, -y, z); m.scale.set(rx, ry, rz);
      return this.add(m);
    }
    // duck eyes: big glossy black ovals with one white glint
    eye(x, y, z, rx = 21, ry = 27) {
      this.blob(x, y, z, rx, ry, rx * 0.5, null, eyeMat);
      this.blob(x - rx * 0.28, y - ry * 0.34, z + rx * 0.42, rx * 0.27, rx * 0.27, rx * 0.12, null, glintMat);
    }
    dot(x, y, z, r, color = C.ink) { this.blob(x, y, z, r, r, r * .6, color); }
    stroke(p0, c, p1, z, r = 4.5, color = C.ink) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(p0[0], -p0[1], z), new THREE.Vector3(c[0], -c[1], z), new THREE.Vector3(p1[0], -p1[1], z));
      return this.add(mesh(new THREE.TubeGeometry(curve, 24, r, 14, false), this.m(color)));
    }
    ball(x, y, z, r, color) { return this.blob(x, y, z, r, r, r, color); }
    // ---- full, rounded volumes (duck-like), all in SVG units of his drawing, centred on z = 0
    rb(x0, y0, x1, y1, { d, r, color, z = 0, rot = 0 }) {          // chunky rounded box
      const w = x1 - x0, h = y1 - y0; d = d ?? Math.min(w, h) * 0.9;
      const rr = Math.min(r ?? Math.min(w, h, d) * 0.38, Math.min(w, h, d) / 2 - 0.01);
      const m = mesh(new RoundedBoxGeometry(w, h, d, 8, rr), this.m(color));
      m.position.set((x0 + x1) / 2, -(y0 + y1) / 2, z); m.rotation.z = rot;
      return this.add(m);
    }
    ell(cx, cy, rx, ry, rz, { color, z = 0, rot = 0 }) {             // ellipsoid
      const m = mesh(new THREE.SphereGeometry(1, 48, 32), this.m(color));
      m.position.set(cx, -cy, z); m.scale.set(rx, ry, rz); m.rotation.z = rot;
      return this.add(m);
    }
    cap(p0, p1, r, color, z = 0) {                                    // capsule between two points
      const a = new THREE.Vector3(p0[0], -p0[1], z), b = new THREE.Vector3(p1[0], -p1[1], z);
      const m = mesh(new THREE.CapsuleGeometry(r, a.distanceTo(b), 12, 24), this.m(color));
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      return this.add(m);
    }
    spike(base, tip, r, color, z = 0) {                               // soft cone, tip rounded
      const a = new THREE.Vector3(base[0], -base[1], z), b = new THREE.Vector3(tip[0], -tip[1], z);
      const len = a.distanceTo(b);
      const g = new THREE.Group();
      const cone = mesh(new THREE.ConeGeometry(r, len, 32, 1), this.m(color)); cone.position.y = len / 2; g.add(cone);
      const tipBall = mesh(new THREE.SphereGeometry(r * 0.28, 16, 12), this.m(color)); tipBall.position.y = len * 0.93; g.add(tipBall);
      g.position.copy(a);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      return this.add(g);
    }
    finish() {
      const b = new THREE.Box3().setFromObject(this.inner);
      this.inner.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
      this.height = b.max.y - b.min.y;
      return this.group;
    }
  }
  const D = 48;

  function dino() {
    const f = new Figure(0.0050), G = DUCK.green;
    // his jagged back -> soft orange spikes poking out of the back edge
    for (const [base, tip] of [[[128, 180], [84, 168]], [[110, 222], [60, 214]], [[92, 266], [36, 264]],
      [[72, 314], [16, 320]], [[56, 362], [4, 376]]]) f.spike(base, tip, 22, DUCK.orange, -10);
    for (const x0 of [70, 188]) f.rb(x0, 384, x0 + 64, 458, { d: 90, r: 26, color: G });
    f.rb(130, 120, 236, 280, { d: 140, r: 48, color: G });                         // long neck
    f.rb(56, 236, 284, 420, { d: 190, r: 80, color: G, rot: 0.08 });             // big round belly
    f.ell(206, 334, 58, 66, 24, { color: DUCK.lightGreen, z: 86 });              // belly patch
    f.rb(126, 26, 246, 146, { d: 150, r: 54, color: G });                        // head
    f.rb(178, 0, 230, 46, { d: 70, r: 18, color: DUCK.orange, rot: -0.2, z: 10 }); // the box on his head
    f.eye(164, 84, 74, 18, 24); f.eye(210, 82, 74, 18, 24);
    return f;
  }

  function giraffe() {
    const f = new Figure(0.0052), Y = DUCK.yellow;
    f.cap([46, 336], [10, 296], 9, DUCK.brown); f.ball(4, 288, 0, 16, DUCK.brown);         // tail
    for (const x0 of [58, 148]) {
      f.rb(x0, 366, x0 + 40, 432, { d: 70, r: 18, color: Y });
      f.rb(x0 - 2, 420, x0 + 42, 458, { d: 74, r: 16, color: DUCK.brown });                // hooves
    }
    f.rb(36, 300, 214, 398, { d: 150, r: 46, color: Y });                                  // body
    const neck = f.rb(58, 170, 150, 330, { d: 110, r: 40, color: Y, rot: 0.32 });          // long leaning neck
    neck.position.x += 12;
    for (const x0 of [62, 104]) { f.cap([x0, 46], [x0, 14], 9, DUCK.brown); f.ball(x0, 8, 0, 17, DUCK.brown); }
    f.rb(118, 22, 252, 92, { d: 96, r: 30, color: Y, rot: -0.12, z: 4 });                 // upper jaw
    f.rb(118, 132, 260, 196, { d: 96, r: 28, color: Y, rot: -0.1, z: 4 });                 // lower jaw
    f.ell(176, 120, 52, 22, 34, { color: DUCK.pink, z: 4, rot: -0.15 });                   // tongue
    f.rb(26, 26, 138, 206, { d: 140, r: 50, color: Y });                                   // head
    for (const [x, y, r, z] of [[78, 236, 13, 54], [112, 280, 12, 54], [80, 310, 11, 54], [130, 340, 13, 76],
      [74, 356, 14, 76], [176, 360, 12, 76]]) f.blob(x, y, z, r, r * 0.8, 6, DUCK.brown);  // spots
    f.eye(58, 96, 70, 18, 24); f.eye(104, 74, 70, 18, 24);
    return f;
  }

  function robot() {
    const f = new Figure(0.0048);
    f.cap([150, 70], [150, 30], 10, DUCK.dark); f.ball(150, 18, 0, 24, DUCK.orange);       // antenna
    for (const x0 of [64, 180]) f.rb(x0, 352, x0 + 54, 420, { d: 100, r: 24, color: DUCK.deepBlue });
    f.rb(22, 46, 272, 374, { d: 210, r: 84, color: DUCK.blue });                           // big puffy box body
    f.extrude(rshape([[150, 214], [228, 318], [72, 318]], [22, 20, 20]), { z: 84, d: 34, color: DUCK.yellow, puff: 10 });
    for (const [i, cx] of [126, 150, 174].entries()) f.blob(cx, 294, 118, 10, 10, 8, [DUCK.red, DUCK.cream, DUCK.red][i]);
    f.eye(90, 132, 104, 22, 28); f.eye(204, 160, 104, 22, 28);
    return f;
  }

  function corn() {
    const f = new Figure(0.0044);
    f.ell(196, 250, 34, 190, 18, { color: DUCK.leaf, z: -40, rot: -0.18 });               // his skinny leaf, behind
    f.ell(292, 258, 44, 158, 46, { color: DUCK.yellow, z: -6 });                           // little cob
    f.ell(86, 228, 82, 220, 80, { color: DUCK.yellow });                                   // big cob
    f.ell(56, 372, 26, 104, 16, { color: DUCK.green, z: 70, rot: 0.42 });                  // husk leaves wrapping the cob
    f.ell(136, 372, 26, 104, 16, { color: DUCK.green, z: 70, rot: -0.38 });
    for (const [a, b] of [[[96, 14], [78, -14]], [[110, 10], [124, -20]], [[122, 18], [150, 2]]]) f.cap(a, b, 9, DUCK.orange);
    for (const [a, b] of [[[286, 104], [266, 82]], [[296, 102], [306, 76]]]) f.cap(a, b, 8, DUCK.orange, -6);
    f.eye(62, 196, 72, 20, 26); f.eye(112, 196, 72, 20, 26);
    f.eye(278, 236, 38, 12, 16); f.eye(306, 236, 38, 12, 16);
    return f;
  }

  // the car is clipped from the top while it prints, so it gets its own materials
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const carMat = color => toyMat(color, { clippingPlanes: [clip], clipShadows: true, side: THREE.DoubleSide });
  function car() {
    const f = new Figure(0.0054, printed(carMat));
    f.part([[10, 22], [40, 5], [80, 15], [100, 5], [160, 5], [160, 32], [220, 26], [262, 26],
      [262, 82], [380, 82], [402, 104], [402, 230], [102, 230], [10, 230]],
      [10, 14, 10, 6, 6, 4, 6, 8, 4, 8, 12, 10, 6, 10], { d: 60, color: C.red });
    f.part([[112, 52], [130, 52], [130, 38], [192, 38], [192, 88], [112, 88]], [4, 3, 8, 8, 8, 8], { z: 56, d: 10, color: C.sky });
    f.stroke([212, 34], [212, 128], [232, 128], 60, 5, C.navy);
    f.stroke([232, 128], [232, 180], [232, 228], 60, 5, C.navy);
    f.stroke([248, 148], [256, 148], [264, 148], 60, 5, C.navy);
    f.disc(386, 138, 13, { z: 56, d: 10, color: C.yellow });
    for (const [cx, cy, r] of [[112, 224, 38], [312, 214, 48]]) {
      f.disc(cx, cy, r, { z: 50, d: 20, color: C.navy });
      f.disc(cx, cy, r * .45, { z: 64, d: 10, color: C.cream });
    }
    return f;
  }

  // ---------------------------------------------------------------- invisible floor that only shows shadows
  {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.ShadowMaterial({ color: 0x000a5c, opacity: 0.32 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    root.add(floor);
  }
  const FLOOR_Y = 0;

  // ---------------------------------------------------------------- the printer
  const printer = new THREE.Group();
  printer.position.set(0, FLOOR_Y, 0);
  root.add(printer);

  const BW = 3.6, BD = 3.0, BH = 0.45;
  { const b = box(BW, BH, BD, C.shell, 0.12); b.position.y = BH / 2; printer.add(b); }
  { const b = box(3.0, 0.1, 2.5, C.steel, 0.04); b.position.y = BH + 0.05; printer.add(b); }
  const BED_TOP = BH + 0.1;
  for (const [x, z] of [[-1.3, -1.05], [1.3, -1.05], [-1.3, 1.05], [1.3, 1.05]]) {
    const d = sphere(0.06, C.ink); d.scale.y = 0.5; d.position.set(x, BED_TOP, z); printer.add(d);
  }
  { // control panel on the front
    const panel = new THREE.Group();
    panel.add(box(1.1, 0.36, 0.42, C.ink, 0.08));
    const scr = mesh(new THREE.PlaneGeometry(0.6, 0.2), new THREE.MeshBasicMaterial({ color: C.fil, toneMapped: false }));
    scr.position.set(-0.14, 0, 0.215); panel.add(scr);
    for (const [x, c] of [[0.3, C.white], [0.43, C.white]]) {
      const b = sphere(0.05, c); b.scale.z = 0.6; b.position.set(x, 0, 0.215); panel.add(b);
    }
    panel.rotation.x = -0.35;
    panel.position.set(0.7, 0.24, BD / 2 + 0.18);
    printer.add(panel);
  }
  const RX = 1.62, RZ = 1.32, TOP = 4.9;
  for (const [x, z] of [[-RX, -RZ], [RX, -RZ], [-RX, RZ], [RX, RZ]]) {
    const rod = cyl(0.075, TOP - BH, C.shell, { seg: 20 }); rod.position.set(x, BH + (TOP - BH) / 2, z); printer.add(rod);
    const cap = sphere(0.15, C.ink); cap.position.set(x, TOP + 0.16, z); printer.add(cap);
  }
  for (const z of [-RZ, RZ]) { const b = box(2 * RX + 0.22, 0.22, 0.22, C.shell, 0.08); b.position.set(0, TOP, z); printer.add(b); }
  for (const x of [-RX, RX]) { const b = box(0.22, 0.22, 2 * RZ - 0.2, C.shell, 0.08); b.position.set(x, TOP, 0); printer.add(b); }
  { const m = box(0.38, 0.32, 0.36, C.ink, 0.08); m.position.set(RX - 0.05, TOP + 0.04, -RZ + 0.05); printer.add(m); }

  // gantry (rises with the print) + print head (moves across)
  const gantry = new THREE.Group(); printer.add(gantry);
  { const r = cyl(0.06, 2 * RX - 0.1, C.steel, { seg: 16 }); r.rotation.z = Math.PI / 2; gantry.add(r); }
  for (const x of [-RX, RX]) { const c = box(0.28, 0.28, 0.32, C.ink, 0.08); c.position.set(x, 0, 0); gantry.add(c); }
  const head = new THREE.Group(); gantry.add(head);
  head.add(box(0.44, 0.36, 0.38, C.shell, 0.1));
  { const c = cyl(0.15, 0.42, C.steel, { seg: 24 }); c.position.y = -0.36; head.add(c); }
  { const n = cyl(0.03, 0.2, C.ink, { rTop: 0.11, seg: 20 }); n.position.y = -0.67; head.add(n); }
  const NOZZLE = -0.77;

  // filament spool on the left
  const spool = new THREE.Group();
  {
    spool.add(cyl(0.62, 0.32, C.fil, { seg: 48 }));
    for (const y of [-0.2, 0.2]) { const fl = cyl(0.8, 0.07, C.shell, { seg: 48 }); fl.position.y = y; spool.add(fl); }
    spool.add(cyl(0.16, 0.52, C.ink, { seg: 20 }));
    spool.rotation.z = Math.PI / 2;
    spool.position.set(-RX - 0.45, 2.55, 0);
    printer.add(spool);
    const arm = box(0.32, 0.14, 0.14, C.ink, 0.05); arm.position.set(-RX - 0.2, 2.55, 0); printer.add(arm);
  }

  // ---- 2D illustration look (like my portrait): flat matte colour blocks with a soft matcap,
  // and a thin navy outline around every part (inverted hull). Same camera angle as before.
  const LINE = 0x27304f, FLAT = { [C.shell]: 0xf6f6f9, [C.steel]: 0xd9dce6, [C.ink]: 0x2e3242, [C.fil]: 0xf9db4b, [C.white]: 0xffffff };
  const flatMat = c => duckMat(FLAT[c] ?? c);
  const lineMat = new THREE.MeshBasicMaterial({ color: LINE, side: THREE.BackSide, toneMapped: false });
  lineMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n transformed += normalize(normal) * 0.026;');
  };
  const outline = m => { const o = new THREE.Mesh(m.geometry, lineMat); o.castShadow = false; o.receiveShadow = false; m.add(o); return o; };
  function flatten(group) {
    const ms = []; group.traverse(o => { if (o.isMesh && o.material !== lineMat) ms.push(o); });
    for (const m of ms) {
      const c = m.material.color ? m.material.color.getHex() : null;
      if (m.material.isMeshBasicMaterial) { if (c === C.fil) m.material.color.setHex(0xf9db4b); continue; }   // the little screen
      m.material = flatMat(c);
      m.receiveShadow = false;
      outline(m);
    }
  }

  // filament (rebuilt every frame as the head moves)
  let tube = null;
  const tubeMat = mat(C.fil);       // original glossy look (flatten() = the 2D outline version, unused)
  function updateFilament(hx, gy) {
    const sx = -RX - 0.45, sy = 2.55 + 0.62;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, sy, 0.1), new THREE.Vector3(sx - 0.2, sy + 1.1, 0.4),
      new THREE.Vector3(-1.2, TOP + 1.4, 0.3), new THREE.Vector3((hx - 1.2) / 2 + 0.3, TOP + 1.3, 0.1),
      new THREE.Vector3(hx, gy + 0.9, 0), new THREE.Vector3(hx, gy + 0.18, 0)]);
    if (tube) { tube.geometry.dispose(); printer.remove(tube); }
    tube = mesh(new THREE.TubeGeometry(curve, 70, 0.045, 10, false), tubeMat);
    printer.add(tube);
  }

  // the print: my portrait bust (assets/me-bust.webp, transparent image from ChatGPT),
  // "inflated" into a relief: thick in the middle, rounded to nothing at the silhouette.
  // Lit like everything else, orange filament on the back, casts a shadow, printed layer by layer.
  const BUST_H = 3.25;
  const layerU = { uLayerY: { value: 99 }, uGlow: { value: 0 } };
  const ghostClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);       // keeps what is above the layer
  const bust = new THREE.Group();
  bust.position.set(0, BED_TOP + 0.005, 0.1);
  bust.rotation.y = Math.atan2(camDir.x, camDir.z) * 0.6;    // turned towards the viewer
  printer.add(bust);

  function addPrintGlow(mat) {        // hot orange edge on the current layer + fine layer lines
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, layerU);
      sh.vertexShader = 'varying float vWy;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n vWy = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = 'uniform float uLayerY; uniform float uGlow; varying float vWy;\n' + sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float gEdge = uLayerY - vWy;
         float glow = smoothstep(0.07, 0.0, gEdge) * step(0.0, gEdge) * uGlow;
         diffuseColor.rgb *= 1.0 - uGlow * (0.035 - 0.035 * sin(vWy * 420.0));
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.42, 0.14), glow);
         totalEmissiveRadiance += vec3(1.0, 0.38, 0.1) * glow * 1.6;`);
    };
    return mat;
  }

  function reliefHeights(img, GW, GH) {
    const c = document.createElement('canvas'); c.width = GW + 1; c.height = GH + 1;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, c.width, c.height);
    const { data } = g.getImageData(0, 0, c.width, c.height);
    const W = c.width, H = c.height, N = W * H, INF = 1e9;
    const d = new Float32Array(N);
    for (let i = 0; i < N; i++) d[i] = data[i * 4 + 3] > 110 ? INF : 0;
    const D1 = 1, D2 = 1.4142;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {          // chamfer distance, two passes
      const i = y * W + x; if (!d[i]) continue;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + D1);
      if (y > 0) { v = Math.min(v, d[i - W] + D1); if (x > 0) v = Math.min(v, d[i - W - 1] + D2); if (x < W - 1) v = Math.min(v, d[i - W + 1] + D2); }
      if (x === 0 || y === 0 || x === W - 1) v = Math.min(v, 1);
      d[i] = v;
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x; if (!d[i]) continue;
      let v = d[i];
      if (x < W - 1) v = Math.min(v, d[i + 1] + D1);
      if (y < H - 1) { v = Math.min(v, d[i + W] + D1); if (x < W - 1) v = Math.min(v, d[i + W + 1] + D2); if (x > 0) v = Math.min(v, d[i + W - 1] + D2); }
      d[i] = v;
    }
    let h = new Float32Array(N);
    const E = 16;                                                       // edge rounding width (cells)
    for (let i = 0; i < N; i++) {
      const k = Math.min(d[i] / E, 1);
      h[i] = Math.sqrt(1 - (1 - k) * (1 - k)) * 0.72 + Math.min(d[i] / 70, 1) * 0.28;
    }
    for (let pass = 0; pass < 3; pass++) {                              // soften the chamfer facets
      const o = new Float32Array(N);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          s += h[yy * W + xx]; n++;
        }
        o[y * W + x] = d[y * W + x] ? s / n : 0;
      }
      h = o;
    }
    return h;
  }

  // multi-filament look: squash the painted portrait into a handful of flat colours,
  // like a print made from ~6 spools (hair, skin, top, gum, eyes...), no painted shading
  const INK_LUM = 100;
  function posterize(img, K = 7, W = 380) {
    const H = Math.round(W * img.height / img.width);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, W, H);
    const im = g.getImageData(0, 0, W, H), d = im.data, N = W * H;
    const op = []; for (let i = 0; i < N; i++) if (d[i * 4 + 3] > 110) op.push(i);
    // k-means (init spread over the luminance range so it's deterministic)
    const lum = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    const sorted = op.filter((_, j) => j % 7 === 0).sort((a, b) => lum(a) - lum(b));
    let cen = Array.from({ length: K }, (_, k) => { const i = sorted[Math.floor((k + .5) / K * sorted.length)]; return [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; });
    const near = i => { let b = 0, bd = 1e9; for (let k = 0; k < K; k++) { const dr = d[i*4]-cen[k][0], dg = d[i*4+1]-cen[k][1], db = d[i*4+2]-cen[k][2]; const v = dr*dr*1.2 + dg*dg*1.6 + db*db; if (v < bd) { bd = v; b = k; } } return b; };
    for (let it = 0; it < 12; it++) {
      const acc = cen.map(() => [0, 0, 0, 0]);
      for (let j = 0; j < op.length; j += 3) { const i = op[j], k = near(i); acc[k][0] += d[i*4]; acc[k][1] += d[i*4+1]; acc[k][2] += d[i*4+2]; acc[k][3]++; }
      cen = cen.map((c0, k) => acc[k][3] ? [acc[k][0] / acc[k][3], acc[k][1] / acc[k][3], acc[k][2] / acc[k][3]] : c0);
    }
    // filament colours: a touch more saturated than the painting
    const fil = cen.map(([r, g2, b]) => { const m = (r + g2 + b) / 3; return [r, g2, b].map(v => Math.max(0, Math.min(255, (m + (v - m) * 1.5) * 1.06))); });
    // one extra fixed "black filament" for eyes, lashes and brows: anything really dark goes to it,
    // and the speckle filter never paints over it (eyes are only a few pixels in the texture)
    const INK = K, inkRGB = [38, 30, 34];
    fil.push(inkRGB);
    let lab = new Int8Array(N).fill(-1);
    for (const i of op) lab[i] = lum(i) < INK_LUM ? INK : near(i);
    const R = W > 1500 ? 1 : 2;
    for (let pass = 0; pass < 3; pass++) {             // majority filter: kill speckles, clean region edges
      const o = lab.slice();
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = y * W + x; if (lab[i] < 0 || lab[i] === INK) continue;
        const cnt = new Array(K + 1).fill(0);
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= H || xx >= W) continue; const l = lab[yy * W + xx]; if (l >= 0) cnt[l]++; }
        let b = lab[i]; for (let k = 0; k < K; k++) if (cnt[k] > cnt[b]) b = k;   // never spreads INK
        o[i] = b;
      }
      lab = o;
    }
    for (let i = 0; i < N; i++) { if (lab[i] < 0) continue; const f = fil[lab[i]]; d[i*4] = f[0]; d[i*4+1] = f[1]; d[i*4+2] = f[2]; }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  function addMatcapGlow(mat) {       // same print glow + layer lines, for the unlit matcap look
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, layerU);
      sh.vertexShader = 'varying float vWy;\n' + sh.vertexShader.replace('#include <fog_vertex>',
        '#include <fog_vertex>\n vWy = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = 'uniform float uLayerY; uniform float uGlow; varying float vWy;\n' + sh.fragmentShader
        .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.rgb *= 1.0 - uGlow * (0.03 - 0.03 * sin(vWy * 420.0));')
        .replace('#include <opaque_fragment>',
        `float gEdge = uLayerY - vWy;
         float glow = smoothstep(0.07, 0.0, gEdge) * step(0.0, gEdge) * uGlow;
         outgoingLight = mix(outgoingLight, vec3(1.0, 0.55, 0.25), glow);
         #include <opaque_fragment>`);
    };
    return mat;
  }

  const loadRelief = () => new THREE.TextureLoader().load('assets/me-bust.webp', tex0 => {
    const tex = posterize(tex0.image);
    const img = tex.image, w = BUST_H * img.width / img.height;
    const GW = 150, GH = Math.round(GW * img.height / img.width);
    const h = reliefHeights(img, GW, GH);
    const FRONT = 0.42, BACK = 0.22;
    const make = depth => {
      const geo = new THREE.PlaneGeometry(w, BUST_H, GW, GH);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, h[i] * depth);
      geo.translate(0, BUST_H / 2, 0);
      geo.computeVertexNormals();
      return geo;
    };
    const frontMat = addMatcapGlow(new THREE.MeshMatcapMaterial({
      map: tex, matcap: duckMatcap, alphaTest: 0.4, toneMapped: false, clippingPlanes: [clip],
    }));
    const backMat = addMatcapGlow(new THREE.MeshMatcapMaterial({
      map: tex, matcap: duckMatcap, alphaTest: 0.4, toneMapped: false, side: THREE.BackSide, clippingPlanes: [clip],
    }));
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.4, clippingPlanes: [clip], side: THREE.DoubleSide,
    });
    const front = new THREE.Mesh(make(FRONT), frontMat);
    const back = new THREE.Mesh(make(-BACK), backMat);
    for (const m of [front, back]) { m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = depthMat; bust.add(m); }
    // faint preview of the part that hasn't been printed yet
    const ghost = new THREE.Mesh(front.geometry, new THREE.MeshBasicMaterial({
      map: tex, color: 0xffffff, transparent: true, opacity: 0.12, alphaTest: 0.3, depthWrite: false, clippingPlanes: [ghostClip],
    }));
    bust.add(ghost);
  });


  // (older) a 3D model of me (Meshy image-to-3D, compressed with gltf-transform → assets/me-bust.glb),
  // squashed into flat filament colours. Falls back to the relief above if it can't load.
  const bubble = { obj: null, anchor: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), start: -99, poke: -99 };
  let bustModel = null;
  // what it prints: the Meshy 3D model of me (assets/me-bust-meshy.glb), kept as Meshy made it:
  // its own colour, normal and roughness/metal textures, lit by the scene (re-exported from the
  // original with gltf-transform: ~265k triangles, 2048px textures). Printed layer by layer.
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('assets/me-bust-meshy.glb', gltf => {
    const model = gltf.scene;
    let mesh = null; model.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const k = BUST_H / size.y;
    model.scale.setScalar(k);
    model.position.set(-ctr.x * k, -box.min.y * k, -ctr.z * k);
    const m = mesh.material;
    m.clippingPlanes = [clip]; m.clipShadows = true; m.side = THREE.FrontSide;
    addPrintGlow(m);
    // richer colours: the web lighting/tone mapping washes Meshy's texture out a bit, so push saturation back up
    const SAT = 1.45, glowCompile = m.onBeforeCompile;
    m.onBeforeCompile = sh => {
      glowCompile(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = max(mix(vec3(l), diffuseColor.rgb, ${SAT.toFixed(2)}), 0.0) * 0.96; }`);
    };
    const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, clippingPlanes: [clip] });
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.customDepthMaterial = depthMat;
    const ghost = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({
      map: m.map, transparent: true, opacity: 0.12, depthWrite: false, clippingPlanes: [ghostClip],
    }));
    mesh.add(ghost);
    bust.add(model);
    bustModel = model;
    // find the lips for the bubblegum bubble: shoot a ray at the face from the front, at mouth height
    bust.updateWorldMatrix(true, true);
    const rc = new THREE.Raycaster();
    rc.set(bust.localToWorld(new THREE.Vector3(0, BUST_H * MOUTH_Y, 5)), new THREE.Vector3(0, 0, -1).transformDirection(bust.matrixWorld));
    const hit = rc.intersectObject(mesh, false)[0];
    bubble.anchor.copy(hit ? bust.worldToLocal(hit.point.clone()) : new THREE.Vector3(0, BUST_H * MOUTH_Y, 0.5));
    makeBubble();
  }, undefined, () => loadRelief());
  const loadGLB = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('assets/me-bust.glb', gltf => {
    const model = gltf.scene;
    let mesh = null; model.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const k = BUST_H / size.y;
    model.scale.setScalar(k);
    model.position.set(-ctr.x * k, -box.min.y * k, -ctr.z * k);
    const tex = posterize(mesh.material.map.image, 7, 2048);
    tex.flipY = false;
    const mat = addMatcapGlow(new THREE.MeshMatcapMaterial({
      map: tex, matcap: duckMatcap, toneMapped: false, side: THREE.DoubleSide, clippingPlanes: [clip],
    }));
    const ghostMat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0.12, depthWrite: false, clippingPlanes: [ghostClip],
    });
    const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, clippingPlanes: [clip] });
    mesh.material = mat; mesh.castShadow = true; mesh.customDepthMaterial = depthMat;
    const ghost = new THREE.Mesh(mesh.geometry, ghostMat);
    mesh.add(ghost);
    bust.add(model);
    bustModel = model;
    // find the lips: shoot a ray at the face from the front, at mouth height
    bust.updateWorldMatrix(true, true);
    const rc = new THREE.Raycaster();
    const local = new THREE.Vector3(0, BUST_H * MOUTH_Y, 5);
    rc.set(bust.localToWorld(local.clone()), new THREE.Vector3(0, 0, -1).transformDirection(bust.matrixWorld));
    const hit = rc.intersectObject(mesh, false)[0];
    bubble.anchor.copy(hit ? bust.worldToLocal(hit.point.clone()) : new THREE.Vector3(0, BUST_H * MOUTH_Y, 0.5));
    makeBubble();
  }, undefined, () => loadRelief());;


  const MOUTH_Y = 0.64;          // lips, as a fraction of the bust height
  const BUBBLE_R = 0.34;
  function makeBubble() {
    // glossy bubblegum like the original picture: soft pink, darker towards the rim, big white highlights
    const gum = new THREE.MeshPhysicalMaterial({
      color: 0xff6fb0, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08,
      envMapIntensity: 0.55, transparent: true, opacity: 0.95,
    });
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), gum);
    const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.9 });
    const hi = (x, y, sx, sy, rot) => {             // flat white highlights sitting on the surface
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), hiMat);
      const n = new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)));
      m.position.copy(n).multiplyScalar(1.004);
      m.lookAt(n.clone().multiplyScalar(2));
      m.rotateZ(rot); m.scale.set(sx, sy, 1);
      b.add(m);
    };
    hi(0.34, 0.5, 0.2, 0.12, -0.6);
    hi(0.56, 0.24, 0.07, 0.07, 0);
    b.visible = false;
    bust.add(b);
    bubble.obj = b;
  }
  const GROW = 2.6;
  function updateBubble(t, ready) {
    const b = bubble.obj; if (!b) return;
    const k = t - bubble.start;
    if (!ready || k < 0) { b.visible = false; return; }
    // blow up (ease out), then just stay there and "breathe"; a tap gives it a little squish
    const e = Math.min(1, k / GROW);
    let s = BUBBLE_R * (0.06 + 0.94 * (1 - Math.pow(1 - e, 2.4)));
    s *= 1 + Math.sin(t * 2.2) * 0.015 * e;
    const pk = t - bubble.poke, sq = pk >= 0 && pk < 0.7 ? Math.sin(pk * 18) * 0.1 * (1 - pk / 0.7) : 0;
    const wob = 1 + Math.sin(k * 9) * 0.03 * e * (1 - e) * 4 + sq;
    b.visible = true;
    b.scale.set(s * wob, s / wob, s);
    b.position.copy(bubble.anchor).addScaledVector(bubble.dir, s * 0.85);
  }

  // ---------------------------------------------------------------- laptop with my work history
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1024; screenCanvas.height = 660;
  const sctx = screenCanvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;
  const ROLES = [
    ['Amazon / IMDb', 'UX / Visual Designer', '#3b6cff'],
    ['bbyan.com', 'Founder', '#ff4b8b'],
    ['Microsoft Bing', 'UX Designer', '#22c3bd'],
    ['Marketo', 'UX Designer', '#8f6bff'],
  ];
  const TOTAL_CHARS = ROLES.reduce((n, [a, b]) => n + a.length + b.length, 0);
  function drawScreen(chars, blink) {
    const c = sctx, W = screenCanvas.width, H = screenCanvas.height;
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#22295a'; c.fillRect(0, 0, W, 86);
    for (const [x, col] of [[44, '#ff4b4b'], [90, '#ffcf2e'], [136, '#3fcf6e']]) { c.fillStyle = col; c.beginPath(); c.arc(x, 43, 13, 0, 7); c.fill(); }
    c.fillStyle = '#ffffff'; c.font = '700 38px Satoshi, "Space Grotesk", sans-serif';
    c.fillText('work_history.txt', 190, 56);
    let left = chars, y = 172;
    for (const [a, b, col] of ROLES) {
      const ta = a.slice(0, Math.max(0, left)); left -= a.length;
      const tb = left > 0 ? b.slice(0, left) : ''; left -= b.length;
      if (ta) { c.fillStyle = col; c.beginPath(); c.arc(70, y - 22, 14, 0, 7); c.fill(); }
      c.fillStyle = '#1b1b26'; c.font = '900 62px Satoshi, "Space Grotesk", sans-serif';
      c.fillText(ta, 104, y);
      if (tb) { c.fillStyle = col; c.font = '700 44px Satoshi, "Space Grotesk", sans-serif'; c.fillText(tb, 104, y + 52); }
      y += 126;
      if (left <= 0) {
        if (blink) { c.fillStyle = '#1b1b26'; c.fillRect(tb ? 104 + c.measureText(tb).width + 8 : 120, tb ? y - 118 : y - 166, 26, 46); }
        break;
      }
    }
    screenTex.needsUpdate = true;
  }

  const laptop = new THREE.Group();
  {
    const LW = 2.5, LD = 1.65;
    const deck = box(LW, 0.12, LD, C.lilac, 0.05); deck.position.y = 0.06; laptop.add(deck);
    const kc = document.createElement('canvas'); kc.width = 512; kc.height = 340;
    const k = kc.getContext('2d');
    k.fillStyle = '#c9b8ff'; k.fillRect(0, 0, 512, 340);
    k.fillStyle = '#ffffff';
    const key = (x, y, w, h) => { k.beginPath(); k.roundRect(x, y, w, h, 6); k.fill(); };
    for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) key(34 + i * 37.5, 26 + r * 40, 31, 31);
    key(150, 196, 212, 31);
    k.fillStyle = '#b5a1fa'; k.beginPath(); k.roundRect(186, 246, 140, 76, 10); k.fill();
    const kt = new THREE.CanvasTexture(kc); kt.colorSpace = THREE.SRGBColorSpace; kt.anisotropy = 8;
    const keys = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.2, LD - 0.16), new THREE.MeshStandardMaterial({ map: kt, roughness: 0.6 }));
    keys.receiveShadow = true;
    keys.rotation.x = -Math.PI / 2; keys.position.y = 0.121; laptop.add(keys);
    const lid = new THREE.Group();
    lid.position.set(0, 0.12, -LD / 2);
    lid.rotation.x = -0.22;
    const shell = box(LW, 1.75, 0.08, C.purple, 0.035); shell.position.set(0, 0.875, 0); lid.add(shell);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.22, 1.75 - 0.24), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
    scr.position.set(0, 0.9, 0.042); lid.add(scr);
    laptop.add(lid);
    laptop.position.set(3.25, FLOOR_Y, -0.9);
    laptop.rotation.y = 0.3;
    laptop.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // root.add(laptop);   // laptop retired again
  }

  // ---------------------------------------------------------------- printed toys around the printer
  const toys = [];
  function place(fig, x, z, ry) {
    const g = fig.finish();
    g.position.set(x, FLOOR_Y, z);
    g.rotation.y = ry;
    g.scale.setScalar(0.86);
    root.add(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    toys.push({ obj: g, baseY: FLOOR_Y, ry, hop: -10 });
  }
  // his toys are 2D stickers on the page now (assets/doodles/color/*.png); the 3D versions stay unused:
  // place(giraffe(), -3.0, 0.4, 0.6); place(dino(), -1.45, 2.2, 0.5);
  // place(corn(), 1.2, 2.35, 0.4);    place(robot(), 3.0, 0.9, 0.25);

  // ---------------------------------------------------------------- sizing (fit the scene in the stage)
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const big = stage.closest('.scene-only');
    const needH = big ? 7.2 : 8.4, needW = big ? 9.4 : 10.6;
    const t2 = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(needH / t2, needW / (t2 * aspect));
    camera.aspect = aspect;
    camera.position.copy(target).addScaledVector(camDir, dist);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // ---------------------------------------------------------------- interaction: tilt with the mouse, drag to spin
  let px = 0, py = 0, yawVel = 0, dragYaw = 0, curYaw = 0, curPitch = 0;
  let dragging = false, lastX = 0, downX = 0, downY = 0;
  addEventListener('pointermove', e => {
    px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', e => {
    dragging = true; lastX = downX = e.clientX; downY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    stage.classList.add('grabbing');
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    yawVel = dx * 0.006; dragYaw += yawVel;
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function endDrag(e) {
    if (!dragging) return;
    dragging = false; stage.classList.remove('grabbing');
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 5) {
      const r = canvas.getBoundingClientRect();
      ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (bustModel && printDone && ray.intersectObjects([bustModel, bubble.obj], true).length) {
        bubble.poke = clock.getElapsedTime(); return;
      }
      const hit = ray.intersectObjects(toys.map(t => t.obj), true)[0];
      if (hit) {
        const t = toys.find(t => { let o = hit.object; while (o) { if (o === t.obj) return true; o = o.parent; } return false; });
        if (t) t.hop = clock.getElapsedTime();
      }
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ---------------------------------------------------------------- loop
  const clock = new THREE.Clock();
  const PRINT = 9, HOLD = 6.5, CYCLE = PRINT + HOLD + 0.8;
  let visible = true, printDone = false;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(stage);
  let fontsReady = false;
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fontsReady = true; });
  let lastChars = -1, lastBlink = null;

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = reduceMotion ? 4 : clock.getElapsedTime();

    if (!dragging) { dragYaw += yawVel; yawVel *= 0.92; dragYaw *= 0.985; }
    dragYaw = Math.max(-0.35, Math.min(0.35, dragYaw));
    const yaw = dragYaw + px * 0.12 + Math.sin(t * 0.45) * 0.03;
    curYaw += (yaw - curYaw) * 0.08;
    curPitch += (py * 0.04 - curPitch) * 0.06;
    root.rotation.set(curPitch, curYaw, 0);            // drag to spin (and a little mouse tilt)
    root.position.y = Math.sin(t * 1.1) * 0.04;

    // printing the bust: up over PRINT seconds, hold, then quickly "un-print" and go again
    const ct = t % CYCLE;
    let p = Math.min(1, ct / PRINT);
    if (ct > PRINT + HOLD) p = Math.max(0, 1 - (ct - PRINT - HOLD) / 0.6);
    const h = BUST_H;
    const layerY = BED_TOP + h * p;
    const printing = p < 1 && ct <= PRINT;
    const layerWorld = FLOOR_Y + root.position.y + layerY;
    clip.constant = p >= 1 ? 99 : layerWorld;
    ghostClip.constant = p >= 1 ? -99 : -layerWorld;
    layerU.uLayerY.value = layerWorld;
    layerU.uGlow.value = printing ? 1 : 0;
    const hx = printing ? Math.sin(t * 5.2) * 0.8 : 1.25;   // park at the side when done
    const hz = printing ? Math.cos(t * 3.1) * 0.12 : 0;
    const gy = printing ? Math.min(TOP - 0.3, layerY - NOZZLE + 0.02) : TOP - 0.3;
    gantry.position.y += (gy - gantry.position.y) * 0.2;
    head.position.x += (hx - head.position.x) * (printing ? 1 : 0.06);
    head.position.z = hz;
    updateFilament(hx, gantry.position.y);
    spool.rotation.x = t * 0.6;

    // once I'm printed, blow a bubblegum bubble and keep it (tap me to squish it)
    const done = ct > PRINT && ct <= PRINT + HOLD;
    if (done && !printDone) bubble.start = t + 0.5;
    printDone = done;
    updateBubble(t, done);

    // toys hop + spin when tapped
    for (const ty of toys) {
      const k = t - ty.hop;
      const on = k >= 0 && k < 0.9;
      ty.obj.position.y = ty.baseY + (on ? Math.sin(k / 0.9 * Math.PI) * 0.7 * (1 - k / 0.9 * 0.4) : 0);
      ty.obj.rotation.y = ty.ry + (on ? (1 - Math.cos(k / 0.9 * Math.PI)) * Math.PI : 0);
    }

    renderer.render(scene, camera);
  }
  updateFilament(0, 2);
  gantry.position.y = BED_TOP - NOZZLE;
  frame();
  stage.classList.add('ready');
}
