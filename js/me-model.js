// "Me" as a sweet-cool designer vinyl toy: big glossy head, candy-pink odango buns with
// very long curling twin tails, mirrored pink round sunglasses, blowing a bubblegum bubble.
// Tiny body in a pink gingham top with a baby-blue sailor collar and a big bow.
// createMe() -> THREE.Group standing on y = 0 (about 2.9 units tall), facing +z.
// animateMe(me, t) -> bubble inflates/pops, buns' gems twinkle, head sways.
import * as THREE from 'three';

const COL = {
  skin: 0xffe0d2, hair: 0xf27aae, hairDeep: 0xd9619a, lip: 0xff4f8e,
  gum: 0xff86c8, frame: 0xff7fb6, collar: 0x9fd3ff, bow: 0xff5f9e,
  gem: 0xff2f7a, gold: 0xffd27a, sock: 0xffffff, shoe: 0xff6fa8,
};

const vinyl = (color, o = {}) => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.32, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.12,
  sheen: 0.25, sheenColor: 0xffffff, ...o,
});

// ---------------------------------------------------------------- textures
function skinTexture() {          // blush only; front of the sphere is u = 0.25
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#ffe0d2'; g.fillRect(0, 0, W, H);
  const cx = W * 0.25;
  for (const s of [-1, 1]) {
    const x = cx + s * 92, y = 300;
    const gr = g.createRadialGradient(x, y, 0, x, y, 60);
    gr.addColorStop(0, 'rgba(255,120,150,0.55)'); gr.addColorStop(1, 'rgba(255,120,150,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 70, 46, 0, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function lensTexture() {          // mirrored lens: blue sky, a strip of trees, a star glint
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#2d7cff'); sky.addColorStop(0.55, '#8fd0ff'); sky.addColorStop(0.62, '#3c8a55'); sky.addColorStop(1, '#1d4a33');
  g.fillStyle = sky; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.ellipse(90, 70, 70, 26, -0.5, 0, 7); g.fill();
  const star = (x, y, r) => {
    g.fillStyle = '#fff'; g.beginPath();
    g.moveTo(x, y - r); g.quadraticCurveTo(x + 3, y - 3, x + r, y); g.quadraticCurveTo(x + 3, y + 3, x, y + r);
    g.quadraticCurveTo(x - 3, y + 3, x - r, y); g.quadraticCurveTo(x - 3, y - 3, x, y - r); g.fill();
  };
  star(150, 110, 40); star(150, 110, 14);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ginghamTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffd3e3'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,120,170,0.45)';
  for (let i = 0; i < 128; i += 32) { g.fillRect(i, 0, 16, 128); g.fillRect(0, i, 128, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3);
  return t;
}

// ---------------------------------------------------------------- geometry helpers
// round tube tapering r0 -> r1 with a soft pointed tip
function strandGeo(points, r0, r1, tipLen = 0.12) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const tub = 80, rad = 18;
  const geo = new THREE.TubeGeometry(curve, tub, 1, rad, false);
  const pos = geo.attributes.position, p = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= tub; i++) {
    const t = i / tub;
    curve.getPointAt(t, p);
    let r = THREE.MathUtils.lerp(r0, r1, t);
    if (t > 1 - tipLen) r *= Math.sqrt(Math.max(0, 1 - (t - (1 - tipLen)) / tipLen)) * 0.92 + 0.08;
    if (t < 0.04) r *= 0.6 + 0.4 * (t / 0.04);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(pos, k).sub(p);
      pos.setXYZ(k, p.x + v.x * r, p.y + v.y * r, p.z + v.z * r);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.9 * s);
  h.bezierCurveTo(-0.2 * s, -0.6 * s, -1 * s, -0.25 * s, -1 * s, 0.25 * s);
  h.bezierCurveTo(-1 * s, 0.75 * s, -0.4 * s, 0.95 * s, 0, 0.5 * s);
  h.bezierCurveTo(0.4 * s, 0.95 * s, 1 * s, 0.75 * s, 1 * s, 0.25 * s);
  h.bezierCurveTo(1 * s, -0.25 * s, 0.2 * s, -0.6 * s, 0, -0.9 * s);
  return h;
}
const gemGeo = s => {
  const g = new THREE.ExtrudeGeometry(heartShape(s), {
    depth: s * 0.3, bevelEnabled: true, bevelThickness: s * 0.25, bevelSize: s * 0.18, bevelSegments: 6, curveSegments: 24,
  });
  g.center();
  return g;
};

function limb(a, b, r, material) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, a.distanceTo(b), 10, 20), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

// point on the head sphere: lat/lon in degrees, lon 0 = straight ahead (+z)
const sp = (lat, lon, r) => {
  const la = THREE.MathUtils.degToRad(lat), lo = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(r * Math.cos(la) * Math.sin(lo), r * Math.sin(la), r * Math.cos(la) * Math.cos(lo));
};

// ---------------------------------------------------------------- the figure
export function createMe({ materialHook } = {}) {
  const M = materialHook || (m => m);
  const me = new THREE.Group();
  const HEAD_Y = 1.7;

  const headGroup = new THREE.Group();
  headGroup.position.y = HEAD_Y;
  headGroup.rotation.set(0.06, 0, -0.05);
  me.add(headGroup);

  // head
  const skinMat = M(vinyl(COL.skin, { map: skinTexture(), roughness: 0.42, clearcoat: 0.35, sheen: 0.5, sheenColor: 0xffd6e0 }));
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), skinMat);
  head.scale.set(1, 0.98, 0.95);
  headGroup.add(head);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), skinMat);
  nose.position.copy(sp(-21, 0, 0.93)); nose.scale.set(0.9, 1, 0.8); headGroup.add(nose);

  // glossy pursed lips + bubblegum bubble
  const lipMat = M(vinyl(COL.lip, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const mouthPos = sp(-38, 0, 0.94), mouthDir = new THREE.Vector3(0, -0.28, 1).normalize();
  const lips = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.055, 24, 48), lipMat);
  lips.position.copy(mouthPos); lips.lookAt(mouthPos.clone().add(mouthDir)); lips.scale.set(1.15, 0.9, 1);
  headGroup.add(lips);
  const bubbleMat = M(new THREE.MeshPhysicalMaterial({
    color: COL.gum, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15,
    sheen: 0.8, sheenColor: 0xffd6ec, sheenRoughness: 0.5,
  }));
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), bubbleMat);
  headGroup.add(bubble);
  const bubbleShine = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
  bubble.add(bubbleShine);
  bubbleShine.position.set(-0.38, 0.45, 0.72); bubbleShine.scale.set(0.16, 0.09, 0.04); bubbleShine.rotation.z = 0.6;

  // big round mirrored sunglasses
  const frameMat = M(vinyl(COL.frame, { roughness: 0.2, clearcoat: 1 }));
  const lensMat = M(new THREE.MeshPhysicalMaterial({ map: lensTexture(), roughness: 0.04, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.02 }));
  const glasses = new THREE.Group(); headGroup.add(glasses);
  for (const s of [-1, 1]) {
    const c = sp(-5, s * 25, 1.0), n = c.clone().normalize();
    const at = c.clone().addScaledVector(n, 0.13);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.085, 28, 64), frameMat);
    ring.position.copy(at); ring.lookAt(at.clone().add(n.clone().lerp(new THREE.Vector3(0, 0, 1), 0.55)));
    glasses.add(ring);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.29, 48), lensMat);
    lens.position.copy(at).addScaledVector(n, -0.01); lens.quaternion.copy(ring.quaternion);
    if (s < 0) lens.scale.x = -1;
    glasses.add(lens);
    glasses.add(new THREE.Mesh(strandGeo([at.clone().add(new THREE.Vector3(s * 0.27, 0.02, -0.05)), sp(1, s * 62, 1.06), sp(-3, s * 92, 1.04)], 0.045, 0.04, 0.02), frameMat));
  }
  glasses.add(new THREE.Mesh(strandGeo([sp(-1, -9, 1.1), sp(2, 0, 1.12), sp(-1, 9, 1.1)], 0.045, 0.045, 0.01), frameMat));

  // hair
  const hairMat = M(vinyl(COL.hair, { roughness: 0.3, clearcoat: 0.7, sheen: 0.15, sheenColor: 0xffc4dc, envMapIntensity: 0.7 }));
  const hairDeep = M(vinyl(COL.hairDeep, { roughness: 0.32, clearcoat: 0.6, sheen: 0.1, sheenColor: 0xffb8d4, envMapIntensity: 0.7 }));
  headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.045, 96, 64, 0, Math.PI * 2, 0, 1.1), hairMat));
  headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 64, Math.PI, Math.PI, 0, 2.3), hairDeep));
  const strand = (pts, r0, r1, m = hairMat, tip) => headGroup.add(new THREE.Mesh(strandGeo(pts, r0, r1, tip), m));
  // pointed fringe
  for (const [lon, end] of [[-46, 18], [-30, 14], [-14, 12], [2, 11], [18, 13], [33, 15], [48, 19]]) {
    strand([sp(78, lon * 0.3, 1.04), sp(52, lon * 0.9, 1.1), sp(30, lon * 1.05, 1.12), sp(end, lon * 1.12, 1.08)], 0.2, 0.09, hairMat, 0.35);
  }
  // face-framing side locks
  for (const s of [-1, 1]) {
    strand([sp(40, s * 60, 1.06), sp(10, s * 70, 1.1), sp(-25, s * 72, 1.1), sp(-55, s * 66, 1.06)], 0.17, 0.08, hairMat, 0.3);
  }
  // odango buns with heart gems, then the very long twin tails
  const gemMat = M(new THREE.MeshPhysicalMaterial({ color: COL.gem, roughness: 0.05, clearcoat: 1, transmission: 0.25, thickness: 0.3, ior: 1.7 }));
  const goldMat = M(new THREE.MeshPhysicalMaterial({ color: COL.gold, roughness: 0.22, metalness: 1 }));
  const gems = [];
  for (const s of [-1, 1]) {
    const bc = sp(50, s * 50, 1.2);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.4, 64, 48), hairMat);
    bun.position.copy(bc); headGroup.add(bun);
    const swirlPts = [];
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * Math.PI * 3.2, r = 0.39 - i * 0.004;
      swirlPts.push(new THREE.Vector3(Math.cos(a) * r, 0.18 - i * 0.012, Math.sin(a) * r));
    }
    const swirl = new THREE.Mesh(strandGeo(swirlPts, 0.07, 0.04, 0.1), hairDeep);
    swirl.position.copy(bc); swirl.rotation.set(0.2, 0, s * 0.5); headGroup.add(swirl);
    const n = bc.clone().normalize().lerp(new THREE.Vector3(0, 0, 1), 0.55).normalize();
    const gpos = bc.clone().addScaledVector(n, 0.37);
    const gem = new THREE.Mesh(gemGeo(0.13), gemMat);
    gem.position.copy(gpos); gem.lookAt(gpos.clone().add(n)); headGroup.add(gem);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 12, 40), goldMat);
    rim.position.copy(gpos).addScaledVector(n, -0.03); rim.quaternion.copy(gem.quaternion); headGroup.add(rim);
    gems.push(gem);
    strand([
      sp(38, s * 60, 1.1), sp(30, s * 80, 1.3),
      new THREE.Vector3(s * 1.55, 0.05, -0.25), new THREE.Vector3(s * 1.78, -0.6, -0.12),
      new THREE.Vector3(s * 1.6, -1.2, 0.08), new THREE.Vector3(s * 1.78, -1.55, 0.16),
      new THREE.Vector3(s * 2.06, -1.5, 0.14), new THREE.Vector3(s * 2.12, -1.28, 0.08),
      new THREE.Vector3(s * 1.98, -1.18, 0.04),
    ], 0.3, 0.1, hairMat, 0.08);
    strand([
      sp(36, s * 66, 1.12), sp(26, s * 88, 1.3),
      new THREE.Vector3(s * 1.45, -0.05, -0.42), new THREE.Vector3(s * 1.6, -0.7, -0.3),
      new THREE.Vector3(s * 1.42, -1.15, -0.18), new THREE.Vector3(s * 1.52, -1.38, -0.1),
    ], 0.2, 0.06, hairDeep, 0.25);
  }

  // tiny body
  const body = new THREE.Group(); me.add(body);
  const top = M(vinyl(0xffffff, { map: ginghamTexture(), roughness: 0.6, clearcoat: 0.2 }));
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.34, 48, 32), top);
  torso.scale.set(1.05, 1, 0.85); torso.position.y = 0.52; body.add(torso);
  const collarMat = M(vinyl(COL.collar, { roughness: 0.4, clearcoat: 0.5 }));
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.09, 20, 48), collarMat);
  collar.rotation.x = Math.PI / 2 - 0.25; collar.scale.set(1.15, 1, 0.45); collar.position.set(0, 0.76, 0.02); body.add(collar);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.012, 8, 64), M(vinyl(0xffffff)));
  stripe.rotation.copy(collar.rotation); stripe.scale.copy(collar.scale); stripe.position.copy(collar.position).add(new THREE.Vector3(0, 0.01, 0)); body.add(stripe);
  const bowMat = M(vinyl(COL.bow, { roughness: 0.25 }));
  for (const s of [-1, 1]) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 24), bowMat);
    lobe.scale.set(1.2, 0.8, 0.45); lobe.position.set(s * 0.13, 0.62, 0.3); lobe.rotation.z = s * -0.35; body.add(lobe);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 24, 16), bowMat);
  knot.position.set(0, 0.62, 0.34); body.add(knot);
  const brooch = new THREE.Mesh(gemGeo(0.05), gemMat); brooch.position.set(0, 0.62, 0.4); body.add(brooch);
  const skin = M(vinyl(COL.skin, { roughness: 0.42, clearcoat: 0.35 }));
  const sockMat = M(vinyl(COL.sock, { roughness: 0.5 })), shoeMat = M(vinyl(COL.shoe, { roughness: 0.15, clearcoat: 1 }));
  for (const s of [-1, 1]) {
    body.add(limb(new THREE.Vector3(s * 0.33, 0.66, 0), new THREE.Vector3(s * 0.42, 0.42, 0.12), 0.08, top));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), skin); hand.position.set(s * 0.43, 0.37, 0.14); body.add(hand);
    body.add(limb(new THREE.Vector3(s * 0.13, 0.26, 0), new THREE.Vector3(s * 0.14, 0.1, 0.02), 0.085, sockMat));
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 20), shoeMat);
    shoe.scale.set(0.95, 0.6, 1.4); shoe.position.set(s * 0.15, 0.055, 0.07); body.add(shoe);
  }

  me.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  bubble.castShadow = false;
  me.userData = { headGroup, bubble, mouthPos, mouthDir, gems };
  setBubble(me, 0.45);
  return me;
}

function setBubble(me, r) {
  const { bubble, mouthPos, mouthDir } = me.userData;
  bubble.visible = r > 0.02;
  bubble.scale.setScalar(Math.max(r, 0.001));
  bubble.position.copy(mouthPos).addScaledVector(mouthDir, r * 0.92 + 0.02);
}

// bubble: slow inflate (with a wobble), hold, pop, short pause
export function animateMe(me, t) {
  const C = 5.5, k = t % C;
  let r;
  if (k < 3.6) r = 0.08 + (k / 3.6) ** 1.4 * 0.47 + Math.sin(k * 7) * 0.008;
  else if (k < 4.4) r = 0.55 + Math.sin(k * 11) * 0.012;
  else if (k < 4.55) r = 0.55 * (1 + (k - 4.4) / 0.15 * 0.25);
  else r = 0;
  setBubble(me, r);
  me.userData.headGroup.rotation.z = -0.05 + Math.sin(t * 0.8) * 0.025;
  for (const [i, g] of me.userData.gems.entries()) g.rotation.z = Math.sin(t * 2 + i) * 0.15;
}
