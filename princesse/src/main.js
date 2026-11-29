import * as THREE from 'three';
import { sm, lerp, rng, toon, outlineMat, outline, part, pathX, terrainY, groundY } from './common.js';
import { makeCharacter, animateCharacter } from './character.js';

const $ = id => document.getElementById(id);
const R = rng(2026);

// ---------- rendu ----------
const canvas = $('world');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { $('fallback').style.display = 'flex'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdff6ff, 60, 260);
const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 700);
const world = new THREE.Group(); scene.add(world);

// ---------- ciel ----------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 top;uniform vec3 bot;varying vec3 vP;void main(){float h=smoothstep(-0.05,0.75,vP.y);gl_FragColor=vec4(mix(bot,top,h),1.);\n#include <colorspace_fragment>\n}'
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 16), skyMat); sky.renderOrder = -10; scene.add(sky);
const sun = new THREE.Mesh(new THREE.SphereGeometry(14, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff3a0, fog: false }));
const moon = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 14), new THREE.MeshBasicMaterial({ color: 0xf4f0ff, fog: false }));
scene.add(sun, moon);

const hemi = new THREE.HemisphereLight(0xbfe8ff, 0x9be07a, 1.2); scene.add(hemi);
const dir = new THREE.DirectionalLight(0xfff2d6, 2.4); dir.castShadow = true;
dir.shadow.mapSize.set(2048, 2048);
Object.assign(dir.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 });
dir.shadow.bias = -0.0004; dir.shadow.normalBias = 0.04;
scene.add(dir, dir.target);

// ---------- terrain ----------
const colGrassA = new THREE.Color(0x92e070), colGrassB = new THREE.Color(0x6dcc62), colHill = new THREE.Color(0x58b85e),
  colPath = new THREE.Color(0xf0d9a2), colCobble = new THREE.Color(0xe3d5c8), colSand = new THREE.Color(0xf6e7ae), tmpC = new THREE.Color();
{
  const geo = new THREE.PlaneGeometry(270, 340, 216, 272);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -62);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = terrainY(x, z); pos.setY(i, y);
    const n = Math.sin(x * 0.21) * Math.cos(z * 0.19) * 0.5 + 0.5;
    tmpC.copy(colGrassA).lerp(colGrassB, n).lerp(colHill, sm(2, 14, y) * 0.9);
    const pd = Math.abs(x - pathX(z));
    const inCity = Math.abs(x) < 38 && z < -58 && z > -135;
    if (z < 62 && z > -176 && pd < 2.4) tmpC.lerp(colPath, 1 - sm(1.6, 2.4, pd));
    if (inCity) tmpC.lerp(colCobble, sm(0, 6, 38 - Math.abs(x)) * sm(0, 6, Math.min(z + 135, -58 - z)));
    tmpC.lerp(colSand, Math.exp(-(((z + 30) / 7) ** 2)) * 0.8 * (1 - sm(0, 1, y + 1.2)));
    cols.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, toon(0xffffff, { vertexColors: true })); ground.receiveShadow = true; world.add(ground);
}
// rivière
const water = new THREE.Mesh(new THREE.PlaneGeometry(220, 14), toon(0x5fcfff, { transparent: true, opacity: 0.88 }));
water.rotation.x = -Math.PI / 2; water.position.set(0, -0.6, -30); world.add(water);
const foam = [];
for (let i = 0; i < 40; i++) {
  const f = new THREE.Mesh(new THREE.CircleGeometry(0.5 + R() * 0.6, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
  f.rotation.x = -Math.PI / 2; f.position.set((R() - 0.5) * 120, -0.55, -30 + (R() - 0.5) * 6); f.userData.s = 0.5 + R(); world.add(f); foam.push(f);
}

// ---------- obstacles ----------
const colliders = [];
const addCol = (x, z, r) => colliders.push({ x, z, r });

// ---------- sites importants ----------
const RUNES = [
  { x: -26, z: 18, h: 3.2, name: 'la clairière enchantée', pedestal: true },
  { x: 33, z: -25, h: 3.2, name: 'le moulin', pedestal: true },
  { x: 0, z: -95, h: 6.6, name: 'la fontaine de la ville', pedestal: false },
];
const GATE = { x: 0, z: -172 };
const mill = { x: 22, z: -40 };
const nearSite = (x, z, r) => RUNES.some(s => Math.hypot(x - s.x, z - s.z) < r) || Math.hypot(x - mill.x, z - mill.z) < r + 4 || Math.hypot(x - GATE.x, z - GATE.z) < 22;

// ---------- arbres (instanciés) ----------
{
  const trees = [];
  let tries = 0;
  while (trees.length < 460 && tries++ < 9000) {
    const x = (R() - 0.5) * 190, z = -185 + R() * 245;
    if (Math.hypot(x, z - 40) < 7) continue;
    const pd = Math.abs(x - pathX(z)), ax = Math.abs(x);
    if (z > -70 && pd < 6 && z < 62) continue;
    if (Math.abs(z + 30) < 8 && ax < 90) continue;
    if (ax < 52 && z < -52 && z > -140) continue;
    if (nearSite(x, z, 11)) continue;
    let dens = z > -20 ? 1 : z > -55 ? 0.55 : z < -140 ? 0.22 : 0.3;
    if (ax > 60) dens = 0.95;
    if (R() > dens) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
    trees.push({ x, z, s: 1.1 + R() * 1.3, pine: R() < 0.33, c: R() });
  }
  const dummy = new THREE.Object3D();
  const mk = (geo, n, lineGeo, line = true) => {
    const m = new THREE.InstancedMesh(geo, toon(0xffffff), n); m.castShadow = true; m.receiveShadow = true; world.add(m);
    if (line) { const o = new THREE.InstancedMesh(lineGeo, outlineMat, n); o.instanceMatrix = m.instanceMatrix; world.add(o); }
    return m;
  };
  const grow = (g, k) => { const c = g.clone(); c.scale(k, k, k); return c; };
  const round = trees.filter(t => !t.pine), pine = trees.filter(t => t.pine);
  const trunkG = new THREE.CylinderGeometry(0.28, 0.42, 2.6, 8); trunkG.translate(0, 1.3, 0);
  const trunk = mk(trunkG, trees.length, grow(trunkG, 1.12));
  const crownG = new THREE.IcosahedronGeometry(1.9, 2), crownG2 = new THREE.IcosahedronGeometry(1.3, 2);
  const cA = mk(crownG, round.length, grow(crownG, 1.06)), cB = mk(crownG2, round.length, grow(crownG2, 1.07));
  const coneG1 = new THREE.ConeGeometry(1.9, 3.2, 9), coneG2 = new THREE.ConeGeometry(1.4, 2.6, 9);
  const pA = mk(coneG1, pine.length, grow(coneG1, 1.07)), pB = mk(coneG2, pine.length, grow(coneG2, 1.08));
  const roundCols = [0x7fe08a, 0x62d17c, 0x9be86f, 0x7fe08a, 0x62d17c, 0xffa9cf, 0xffd36e], pineCols = [0x3fbf9a, 0x4fcf9f, 0x5cc08a];
  const col = new THREE.Color();
  trees.forEach((t, i) => {
    const y = terrainY(t.x, t.z), s = t.s;
    dummy.position.set(t.x, y - 0.1, t.z); dummy.rotation.set(0, t.c * 6, 0); dummy.scale.set(s * 0.85, s, s * 0.85); dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix); trunk.setColorAt(i, col.set(0x9a6a48));
    addCol(t.x, t.z, 0.7 * s);
  });
  round.forEach((t, i) => {
    const y = terrainY(t.x, t.z), s = t.s; col.set(roundCols[Math.floor(t.c * 7)]);
    dummy.position.set(t.x, y + 3.9 * s, t.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(s, s * 0.92, s); dummy.updateMatrix(); cA.setMatrixAt(i, dummy.matrix); cA.setColorAt(i, col);
    dummy.position.set(t.x + 0.9 * s, y + 5.2 * s, t.z - 0.4 * s); dummy.scale.setScalar(s); dummy.updateMatrix(); cB.setMatrixAt(i, dummy.matrix); cB.setColorAt(i, col.clone().offsetHSL(0, 0, 0.05));
  });
  pine.forEach((t, i) => {
    const y = terrainY(t.x, t.z), s = t.s; col.set(pineCols[Math.floor(t.c * 3)]);
    dummy.position.set(t.x, y + 3.6 * s, t.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); pA.setMatrixAt(i, dummy.matrix); pA.setColorAt(i, col);
    dummy.position.set(t.x, y + 5.7 * s, t.z); dummy.updateMatrix(); pB.setMatrixAt(i, dummy.matrix); pB.setColorAt(i, col.clone().offsetHSL(0, 0, 0.06));
  });
  [trunk, cA, cB, pA, pB].forEach(m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
}

// ---------- fleurs, rochers, champignons ----------
{
  const n = 900, g = new THREE.SphereGeometry(0.17, 8, 6), m = new THREE.InstancedMesh(g, toon(0xffffff), n), d = new THREE.Object3D(), c = new THREE.Color();
  const pal = [0xff7eb6, 0xfff27a, 0xffffff, 0xb18bff, 0xff9d5c];
  let k = 0;
  while (k < n) {
    const x = (R() - 0.5) * 180, z = -180 + R() * 240;
    if (Math.abs(x - pathX(z)) < 3 || (Math.abs(x) < 40 && z < -58 && z > -135) || Math.abs(z + 30) < 7) continue;
    const y = terrainY(x, z); d.position.set(x, y + 0.18, z); d.scale.setScalar(0.7 + R() * 0.8); d.updateMatrix(); m.setMatrixAt(k, d.matrix); m.setColorAt(k, c.set(pal[Math.floor(R() * pal.length)])); k++;
  }
  world.add(m);
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 60; i++) {
    const x = (R() - 0.5) * 180, z = -180 + R() * 240;
    if (Math.abs(x - pathX(z)) < 4 || (Math.abs(x) < 46 && z < -52 && z > -140) || Math.abs(z + 30) < 8 || nearSite(x, z, 8)) continue;
    const s = 0.6 + R() * 1.4, r = part(rockG, 0xcfc7dc, { t: 0.06 }); r.position.set(x, terrainY(x, z) + s * 0.4, z); r.scale.set(s * 1.2, s * 0.8, s); r.rotation.y = R() * 6; world.add(r); addCol(x, z, s * 1.0);
  }
  // champignons magiques
  for (let i = 0; i < 26; i++) {
    const x = (R() - 0.5) * 120, z = -10 + R() * 60; if (Math.abs(x - pathX(z)) < 4 || nearSite(x, z, 8)) continue;
    const gr = new THREE.Group(); const y = terrainY(x, z);
    const st = part(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 8), 0xfff4e0, { t: 0.03 }); st.position.y = 0.25;
    const cap = part(new THREE.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? 0xff6b8b : 0xb18bff, { t: 0.03 }); cap.position.y = 0.5;
    gr.add(st, cap); gr.position.set(x, y, z); gr.scale.setScalar(0.8 + R() * 1.1); world.add(gr);
  }
}

// ---------- maisons ----------
const windowMat = toon(0xfff1b0, { emissive: 0xffc94d, emissiveIntensity: 0 });
const lampMat = toon(0xfff1b0, { emissive: 0xffc94d, emissiveIntensity: 0.3 });
function makeHouse({ w, d, h, wall, roof, rot, x, z, tall = 0 }) {
  const g = new THREE.Group();
  const body = part(new THREE.BoxGeometry(w, h, d), wall, { t: 0.1 }); body.position.y = h / 2; g.add(body);
  const rh = h * 0.75 + tall * 0.4, rr = w / Math.SQRT2 * 1.18;
  const rf = part(new THREE.ConeGeometry(rr, rh, 4), roof, { t: 0.1 }); rf.rotation.y = Math.PI / 4; rf.scale.z = d / w; rf.position.y = h + rh / 2 - 0.05; g.add(rf);
  const door = part(new THREE.BoxGeometry(1.2, 2.1, 0.18), 0x8a5a3c, { t: 0.04 }); door.position.set(0, 1.05, d / 2 + 0.05); g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd23f })); knob.position.set(0.4, 1.0, d / 2 + 0.17); g.add(knob);
  const step = part(new THREE.BoxGeometry(1.8, 0.2, 0.7), 0xd9cfc4, { t: 0.03 }); step.position.set(0, 0.1, d / 2 + 0.3); g.add(step);
  const cols = Math.max(1, Math.floor(w / 3.4));
  for (let r = 0; r < Math.max(1, Math.round(h / 4.5)); r++) for (let c = 0; c < cols; c++) {
    const wx = (c - (cols - 1) / 2) * (w / cols) * (cols > 1 ? 1 : 0) + (cols === 1 ? 1.9 : 0), wy = 2.6 + r * 3.3;
    if (r === 0 && Math.abs(wx) < 1.1) continue;
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.12), windowMat); win.position.set(wx, wy, d / 2 + 0.03); g.add(win);
    const fr = part(new THREE.BoxGeometry(1.5, 0.18, 0.2), 0xffffff, { t: 0.02, line: false }); fr.position.set(wx, wy - 0.7, d / 2 + 0.1); g.add(fr);
    for (let f = 0; f < 3; f++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: [0xff7eb6, 0xfff27a, 0xb18bff][f] })); fl.position.set(wx - 0.45 + f * 0.45, wy - 0.55, d / 2 + 0.12); g.add(fl); }
  }
  const ch = part(new THREE.BoxGeometry(0.8, 1.8, 0.8), 0xd98f7a, { t: 0.05 }); ch.position.set(w * 0.25, h + rh * 0.65, -d * 0.1); g.add(ch);
  g.position.set(x, groundY(x, z), z); g.rotation.y = rot; world.add(g);
  addCol(x, z, Math.max(w, d) * 0.58);
  return g;
}
const wallCols = [0xffe3ec, 0xfff1c9, 0xd9f0ff, 0xe6dcff, 0xdaf7dc, 0xffe0c7];
const roofCols = [0xff7e9d, 0x7a9bff, 0xb18bff, 0xff9d5c, 0x4fcf9f, 0xff6b8b];
for (const s of [-1, 1]) {
  [-64, -78, -112, -124].forEach((z, i) => {
    makeHouse({ w: 8 + R() * 3, d: 7 + R() * 2, h: 5 + R() * 3, wall: wallCols[(i * 2 + (s > 0 ? 1 : 0)) % 6], roof: roofCols[(i + (s > 0 ? 3 : 0)) % 6], rot: s > 0 ? -Math.PI / 2 : Math.PI / 2, x: s * (13 + R() * 1.5), z });
  });
  [-70, -88, -106, -122].forEach((z, i) => {
    makeHouse({ w: 8, d: 7, h: 5.5 + R() * 3.5, wall: wallCols[(i + 2 + (s > 0 ? 3 : 0)) % 6], roof: roofCols[(i + 2 + (s > 0 ? 1 : 0)) % 6], rot: s > 0 ? -Math.PI / 2 : Math.PI / 2, x: s * (29 + R() * 2), z });
  });
}
// tour de l'horloge
{
  const g = new THREE.Group();
  const b = part(new THREE.BoxGeometry(6, 16, 6), 0xfff1c9, { t: 0.12 }); b.position.y = 8; g.add(b);
  const top = part(new THREE.ConeGeometry(5, 8, 4), 0x7a9bff, { t: 0.12 }); top.rotation.y = Math.PI / 4; top.position.y = 20; g.add(top);
  const face = new THREE.Mesh(new THREE.CircleGeometry(2, 24), new THREE.MeshBasicMaterial({ color: 0xffffff })); face.position.set(0, 12.5, 3.05); g.add(face);
  const rim = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.1, 24), new THREE.MeshBasicMaterial({ color: 0xffc94d })); rim.position.set(0, 12.5, 3.07); g.add(rim);
  const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.4, 0.05), new THREE.MeshBasicMaterial({ color: 0x3a2152 })); hand1.position.set(0, 13.1, 3.1);
  const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.0, 0.05), new THREE.MeshBasicMaterial({ color: 0x3a2152 })); hand2.position.set(0.4, 12.5, 3.1); hand2.rotation.z = -1.2;
  g.add(hand1, hand2);
  g.position.set(-5, groundY(-5, -140), -140); world.add(g); addCol(-5, -140, 4.5);
}
// fontaine
const fountainWater = [];
{
  const g = new THREE.Group(); const y = groundY(0, -95);
  const basin = part(new THREE.CylinderGeometry(4.6, 5, 1.1, 28), 0xf1e6dc, { t: 0.1 }); basin.position.y = 0.55; g.add(basin);
  const wtr = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.2, 28), toon(0x6fd8ff)); wtr.position.y = 1.05; g.add(wtr);
  const col = part(new THREE.CylinderGeometry(0.6, 0.9, 3.2, 14), 0xf1e6dc, { t: 0.08 }); col.position.y = 2.4; g.add(col);
  const bowl = part(new THREE.CylinderGeometry(2, 1, 0.7, 20), 0xf1e6dc, { t: 0.08 }); bowl.position.y = 4; g.add(bowl);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const dr = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), toon(0x9fe6ff)); dr.userData.a = a; dr.userData.p = i / 12; g.add(dr); fountainWater.push(dr); }
  g.position.set(0, y, -95); world.add(g); addCol(0, -95, 5.4);
}
// lampadaires
const lampBulbs = [];
function makeLamp(x, z) {
  const g = new THREE.Group();
  const p = part(new THREE.CylinderGeometry(0.1, 0.14, 4, 8), 0x5a4a6a, { t: 0.04 }); p.position.y = 2; g.add(p);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), lampMat); b.position.y = 4.3; g.add(b);
  const cap = part(new THREE.ConeGeometry(0.5, 0.4, 8), 0x5a4a6a, { t: 0.03 }); cap.position.y = 4.8; g.add(cap);
  g.position.set(x, groundY(x, z), z); world.add(g); addCol(x, z, 0.4);
}
for (let z = -62; z > -170; z -= 12) { makeLamp(5.5, z); makeLamp(-5.5, z); }
for (let z = 52; z > -50; z -= 22) makeLamp(pathX(z) + 4, z);
// étals du marché
[[-9, -102, 0xff7e9d], [9, -102, 0x7a9bff], [-9, -85, 0xffc94d]].forEach(([x, z, c]) => {
  const g = new THREE.Group();
  const t = part(new THREE.BoxGeometry(3.4, 1.1, 1.6), 0xc99a6b, { t: 0.05 }); t.position.y = 0.55; g.add(t);
  for (let i = 0; i < 6; i++) { const s = part(new THREE.BoxGeometry(0.6, 0.12, 2.2), i % 2 ? 0xffffff : c, { t: 0.02, line: false }); s.position.set(-1.5 + i * 0.6, 2.6, 0); s.rotation.z = 0; g.add(s); }
  for (const sx of [-1.6, 1.6]) { const pl = part(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), 0x7a5a3a, { t: 0.02, line: false }); pl.position.set(sx, 1.3, 0.7); g.add(pl); }
  for (let i = 0; i < 6; i++) { const fr = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: [0xff5d5d, 0xffc94d, 0x8be06a][i % 3] })); fr.position.set(-1.2 + i * 0.5, 1.25, 0.1); g.add(fr); }
  g.position.set(x, groundY(x, z), z); g.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; world.add(g); addCol(x, z, 2);
});

// ---------- pont ----------
{
  const g = new THREE.Group();
  const deck = part(new THREE.BoxGeometry(5.6, 0.4, 14), 0xc99a6b, { t: 0.06 }); deck.position.y = 0.4; g.add(deck);
  for (let i = -6; i <= 6; i += 1.2) { const pl = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.06, 0.08), new THREE.MeshBasicMaterial({ color: 0x9a6a48 })); pl.position.set(0, 0.62, i); g.add(pl); }
  for (const sx of [-1, 1]) {
    const rail = part(new THREE.BoxGeometry(0.2, 0.2, 13), 0xffffff, { t: 0.04 }); rail.position.set(sx * 2.8, 1.5, 0); g.add(rail);
    for (let i = -6; i <= 6; i += 2) { const po = part(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 8), 0xffffff, { t: 0.03, line: false }); po.position.set(sx * 2.8, 0.9, i); g.add(po); }
    for (let z = -29.5 - 6; z <= -29.5 + 6; z += 1.4) addCol(sx * 3.1, z, 0.55);
  }
  g.position.set(0, 0, -30); world.add(g);
}

// ---------- moulin ----------
let wheel;
{
  const g = new THREE.Group();
  const b = part(new THREE.BoxGeometry(8, 7, 8), 0xffe9d0, { t: 0.1 }); b.position.y = 3.5; g.add(b);
  const r = part(new THREE.ConeGeometry(7, 5, 4), 0xc9786a, { t: 0.1 }); r.rotation.y = Math.PI / 4; r.position.y = 9.4; g.add(r);
  const door = part(new THREE.BoxGeometry(1.4, 2.3, 0.2), 0x8a5a3c, { t: 0.04 }); door.position.set(0, 1.15, 4.05); g.add(door);
  const w1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.12), windowMat); w1.position.set(-2.4, 4, 4.03); g.add(w1);
  const w2 = w1.clone(); w2.position.x = 2.4; g.add(w2);
  wheel = new THREE.Group();
  const rim = part(new THREE.TorusGeometry(3, 0.25, 8, 28), 0x9a6a48, { t: 0.05 }); rim.rotation.y = Math.PI / 2; wheel.add(rim);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI; const sp = part(new THREE.BoxGeometry(0.2, 6, 0.25), 0x9a6a48, { t: 0.03, line: false }); sp.rotation.x = a; wheel.add(sp); const pad = part(new THREE.BoxGeometry(0.5, 0.8, 0.2), 0xc99a6b, { t: 0.03, line: false }); pad.position.set(0, Math.cos(a * 2 + 0) * 3, Math.sin(a * 2) * 3); wheel.add(pad); }
  wheel.position.set(4.6, 1.4, 0); wheel.rotation.z = 0; g.add(wheel); wheel.position.set(4.9, 1.8, 3.2);
  wheel.rotation.order = 'XYZ';
  g.position.set(mill.x, groundY(mill.x, mill.z), mill.z); world.add(g); addCol(mill.x, mill.z, 5);
}

// ---------- autels des étoiles ----------
const shrines = RUNES.map(s => {
  const g = new THREE.Group(); const y = groundY(s.x, s.z);
  if (s.pedestal) {
    const base = part(new THREE.CylinderGeometry(1.6, 2, 0.6, 12), 0xf1e6dc, { t: 0.08 }); base.position.y = 0.3; g.add(base);
    const col = part(new THREE.CylinderGeometry(0.5, 0.7, 1.6, 10), 0xe3d5c8, { t: 0.06 }); col.position.y = 1.4; g.add(col);
    addCol(s.x, s.z, 1.3);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshToonMaterial({ color: 0xffd23f, emissive: 0xffa520, emissiveIntensity: 1.2, gradientMap: null }));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  beam.position.y = s.h + 28;
  const light = new THREE.PointLight(0xffd36e, 12, 22, 2);
  const holder = new THREE.Group(); holder.position.y = s.h; holder.add(star, halo, light); g.add(holder, beam);
  g.position.set(s.x, y, s.z); world.add(g);
  return { ...s, group: g, holder, star, halo, beam, light, got: false, y };
});

// ---------- grande porte ----------
const gate = (() => {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    const p = part(new THREE.CylinderGeometry(2, 2.4, 20, 14), 0xf6ecdf, { t: 0.14 }); p.position.set(sx * 9, 10, 0); g.add(p);
    const cap = part(new THREE.SphereGeometry(2.5, 16, 12), 0xffc94d, { t: 0.1 }); cap.position.set(sx * 9, 21, 0); g.add(cap);
  }
  const arch = part(new THREE.TorusGeometry(9, 1.5, 12, 32, Math.PI), 0xf6ecdf, { t: 0.14 }); arch.position.set(0, 20, 0); g.add(arch);
  const key = part(new THREE.OctahedronGeometry(2, 0), 0xff7eb6, { t: 0.1 }); key.position.set(0, 29.5, 0); g.add(key);
  const portal = new THREE.Mesh(new THREE.CircleGeometry(9, 40, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  portal.position.set(0, 20, 0); g.add(portal);
  const light = new THREE.PointLight(0xffd36e, 0, 60, 2); light.position.set(0, 14, 6); g.add(light);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), new THREE.MeshBasicMaterial({ color: 0xffd23f })); s.position.set(-3 + i * 3, 26, 0.5); s.userData.i = i; s.visible = false; g.add(s);
  }
  g.position.set(GATE.x, groundY(GATE.x, GATE.z), GATE.z); world.add(g);
  addCol(-9, GATE.z, 2.6); addCol(9, GATE.z, 2.6);
  return { g, key, portal, light, open: 0, opening: false };
})();

// ---------- nuages ----------
const clouds = [];
for (let i = 0; i < 16; i++) {
  const c = new THREE.Group(); const m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: null, fog: false });
  const n = 4 + Math.floor(R() * 3);
  for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(5 + R() * 5, 14, 10), m); s.position.set(k * 7 - n * 3.5, R() * 3, (R() - 0.5) * 5); s.scale.y = 0.7; c.add(s); }
  c.position.set((R() - 0.5) * 420, 75 + R() * 40, -60 + (R() - 0.5) * 360); scene.add(c); clouds.push(c);
}

// ---------- particules ----------
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
const glowTex = glowTexture();
const SPK = 160, spkGeo = new THREE.BufferGeometry(), spkPos = new Float32Array(SPK * 3), spkSeed = [];
for (let i = 0; i < SPK; i++) spkSeed.push({ x: (R() - 0.5) * 70, y: 0.8 + R() * 8, z: (R() - 0.5) * 70, p: R() * 6.3, s: 0.3 + R() });
spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
const spkMat = new THREE.PointsMaterial({ size: 1.1, map: glowTex, color: 0xfff3a0, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
const sparkles = new THREE.Points(spkGeo, spkMat); sparkles.frustumCulled = false; scene.add(sparkles);

const RAIN = 1400, rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(RAIN * 6), rainSeed = [];
for (let i = 0; i < RAIN; i++) rainSeed.push({ x: (R() - 0.5) * 60, y: R() * 36, z: (R() - 0.5) * 60 });
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xd8efff, transparent: true, opacity: 0.55 })); rain.frustumCulled = false; scene.add(rain);

// papillons
const butterflies = [];
for (let i = 0; i < 22; i++) {
  const g = new THREE.Group(); const c = [0xff7eb6, 0xffc94d, 0x7ad6ff, 0xb18bff][i % 4];
  const wm = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  const mkw = sx => { const w = new THREE.Mesh(new THREE.CircleGeometry(0.28, 8), wm); w.position.x = sx * 0.2; const p = new THREE.Group(); p.add(w); return p; };
  const l = mkw(-1), r = mkw(1); g.add(l, r);
  const cx = (R() - 0.5) * 110, cz = -10 + R() * 60;
  g.userData = { l, r, cx, cz, p: R() * 6, sp: 0.3 + R() * 0.5 }; scene.add(g); butterflies.push(g);
}

// ---------- princesse ----------
const hero = makeCharacter({});
const player = new THREE.Group(); player.add(hero.group); world.add(player);
hero.group.traverse(o => { if (o.isMesh) o.castShadow = o.material !== outlineMat; });
player.position.set(0, groundY(0, 48), 48);
const pv = { vx: 0, vz: 0, vy: 0, grounded: true, face: Math.PI, phase: 0, move: 0 };

// habitants
const npcs = [];
const npcLines = ['Bonjour, princesse !', 'Les étoiles brillent près de la fontaine !', 'Joli diadème, princesse !', 'La grande porte s\'ouvre avec trois étoiles.', 'Le meunier a vu une étoile près du moulin !', 'Les champignons de la forêt sont magiques.', 'Quel beau temps pour une aventure !'];
[[-6, -84, 0x7ad6ff, 0xb55a3a], [7, -92, 0xffc94d, 0x3a2a1a], [-8, -110, 0x9be86f, 0xd0d0d0], [10, -72, 0xff9d5c, 0x6a3a1a], [4, -118, 0xb18bff, 0xffc94d], [-12, -66, 0xff7eb6, 0x3a2a1a], [24, -34, 0x8fd0ff, 0x5a3a2a]].forEach(([x, z, dress, hair], i) => {
  const c = makeCharacter({ dress, top: i % 2 ? 0xfff1c9 : 0xd9f0ff, hair, crown: false, scale: 0.95 + (i % 3) * 0.06, shoe: 0x6a4a3a });
  c.group.traverse(o => { if (o.isMesh) o.castShadow = o.material !== outlineMat; });
  const holder = new THREE.Group(); holder.add(c.group); holder.position.set(x, groundY(x, z), z); holder.rotation.y = R() * 6; world.add(holder);
  addCol(x, z, 0.7); npcs.push({ c, holder, x, z, said: -99, i, phase: R() * 6 });
});

// ---------- entrées ----------
const keys = {}, mobile = { x: 0, y: 0, run: false, jump: false };
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
let yaw = 0, pitch = 0.36, camDist = 12.5, dragId = null, lx = 0, ly = 0;
canvas.addEventListener('pointerdown', e => { dragId = e.pointerId; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (e.pointerId !== dragId) return; yaw -= (e.clientX - lx) * 0.006; pitch = Math.min(1.2, Math.max(0.1, pitch + (e.clientY - ly) * 0.005)); lx = e.clientX; ly = e.clientY; });
const endDrag = e => { if (e.pointerId === dragId) dragId = null; };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', e => { camDist = Math.min(18, Math.max(5, camDist + e.deltaY * 0.01)); }, { passive: true });
{
  const joy = $('joy'), stick = joy.querySelector('.stick'); let jid = null;
  const upd = e => { const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / 50, dy = (e.clientY - cy) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } mobile.x = dx; mobile.y = dy; stick.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; };
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; joy.setPointerCapture(jid); upd(e); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === jid) upd(e); });
  const rel = e => { if (e.pointerId !== jid) return; jid = null; mobile.x = mobile.y = 0; stick.style.transform = ''; };
  joy.addEventListener('pointerup', rel); joy.addEventListener('pointercancel', rel);
  const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', e => { mobile[k] = true; b.setPointerCapture(e.pointerId); }); const u = () => { mobile[k] = false; }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); };
  hold('run', 'run'); hold('jump', 'jump');
}

// ---------- ambiance ----------
let night = 0, nightTarget = 0, wet = 0, wetTarget = 0;
$('bTime').onclick = () => { nightTarget = nightTarget ? 0 : 1; $('bTime').textContent = nightTarget ? '☀️' : '🌙'; };
$('bRain').onclick = () => { wetTarget = wetTarget ? 0 : 1; };
const cSkyTopD = new THREE.Color(0x4fb8ff), cSkyBotD = new THREE.Color(0xe6f8ff), cSkyTopN = new THREE.Color(0x120f45), cSkyBotN = new THREE.Color(0x4a4aa0),
  cSkyTopR = new THREE.Color(0x8aa3b8), cSkyBotR = new THREE.Color(0xcfd9e0), tA = new THREE.Color(), tB = new THREE.Color();
const sunDir = new THREE.Vector3(0.5, 0.8, 0.35).normalize(), moonDir = new THREE.Vector3(-0.4, 0.7, -0.5).normalize();
function updateEnv(dt, time) {
  night += (nightTarget - night) * (1 - Math.exp(-dt * 1.6)); wet += (wetTarget - wet) * (1 - Math.exp(-dt * 1.4));
  tA.copy(cSkyTopD).lerp(cSkyTopR, wet * 0.8).lerp(cSkyTopN, night); skyMat.uniforms.top.value.copy(tA);
  tB.copy(cSkyBotD).lerp(cSkyBotR, wet * 0.8).lerp(cSkyBotN, night); skyMat.uniforms.bot.value.copy(tB);
  scene.fog.color.copy(tB); scene.fog.near = lerp(lerp(70, 25, wet), 35, night); scene.fog.far = lerp(lerp(270, 140, wet), 190, night);
  hemi.intensity = lerp(1.25 - wet * 0.35, 0.55, night); hemi.color.set(0xbfe8ff).lerp(tmpC.set(0x7a7dff), night); hemi.groundColor.set(0x9be07a).lerp(tmpC.set(0x3a3a7a), night);
  dir.intensity = lerp(2.5 - wet * 1.3, 0.9, night); dir.color.set(0xfff2d6).lerp(tmpC.set(0x93a8ff), night);
  const l = sunDir.clone().lerp(moonDir, night).normalize();
  dir.position.copy(player.position).addScaledVector(l, 90); dir.target.position.copy(player.position);
  sun.position.copy(player.position).addScaledVector(sunDir, 380); sun.visible = night < 0.5 && wet < 0.6;
  moon.position.copy(player.position).addScaledVector(moonDir, 380); moon.visible = night > 0.5;
  windowMat.emissiveIntensity = night * 1.6 + wet * 0.4; lampMat.emissiveIntensity = 0.3 + night * 1.8 + wet * 0.5;
  sky.position.copy(player.position);
  spkMat.opacity = 0.35 + night * 0.65; spkMat.color.set(0xfff3a0).lerp(tmpC.set(0xc7ff9a), night);
  rain.visible = wet > 0.05; rain.material.opacity = 0.55 * wet;
  if (rain.visible) {
    const p = rainGeo.attributes.position.array;
    for (let i = 0; i < RAIN; i++) {
      const s = rainSeed[i]; s.y -= dt * 38; if (s.y < 0) s.y += 36;
      const x = player.position.x + s.x, y = player.position.y - 2 + s.y, z = player.position.z + s.z;
      p.set([x, y, z, x - 0.12, y + 0.9, z], i * 6);
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
}

// ---------- jeu ----------
let started = false, found = 0, audio, toastT = 0;
function toast(a, b, ms = 3200) { const t = $('toast'); t.querySelector('b').textContent = a; t.querySelector('span').textContent = b; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function chime(notes = [660, 880, 1320]) {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const t0 = audio.currentTime;
    notes.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + i * 0.11); g.gain.linearRampToValueAtTime(0.18, t0 + i * 0.11 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.11 + 0.7); o.connect(g).connect(audio.destination); o.start(t0 + i * 0.11); o.stop(t0 + i * 0.11 + 0.8); });
  } catch (e) { /* audio indisponible */ }
}
function targetPoint() {
  if (found >= 3) return { x: GATE.x, z: GATE.z, label: 'la grande porte' };
  let best = null, bd = 1e9; for (const s of shrines) if (!s.got) { const d = Math.hypot(s.x - player.position.x, s.z - player.position.z); if (d < bd) { bd = d; best = s; } }
  return { x: best.x, z: best.z, label: 'prochaine étoile' };
}
function collect(s) {
  s.got = true; found++; s.holder.visible = false; s.beam.visible = false; s.light.intensity = 0;
  document.querySelectorAll('#stars i')[found - 1].classList.add('on'); chime();
  if (found < 3) { toast('⭐ Étoile trouvée !', `Encore ${3 - found} à trouver. Cap sur ${RUNES.find(r => !shrines.find(x => x.x === r.x).got).name}…`); $('qText').textContent = `${found}/3 étoiles. Continue d'explorer !`; }
  else { toast('✨ Les 3 étoiles !', 'Cours vers la grande porte, tout au nord de la vallée.', 4500); $('qTitle').textContent = 'La grande porte'; $('qText').textContent = 'Va tout au nord, derrière la ville.'; gate.opening = true; gate.g.traverse(o => { if (o.userData.i !== undefined) o.visible = true; }); }
}
$('play').onclick = () => { started = true; document.body.classList.add('started'); $('intro').classList.add('hidden'); $('hud').classList.remove('hidden'); chime([523, 659, 784]); toast('👑 Bienvenue, princesse !', 'Trouve les 3 étoiles du soleil. Suis la flèche !', 4200); };

const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), camPos = new THREE.Vector3(), camGoal = new THREE.Vector3();
let last = performance.now(), time = 0;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function step(dt) {
  time += dt;
  // déplacement
  if (started) {
    const ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.KeyQ || keys.ArrowLeft ? 1 : 0) + mobile.x;
    const iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.KeyZ || keys.ArrowUp ? 1 : 0) + mobile.y;
    const len = Math.min(1, Math.hypot(ix, iz));
    fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); rgt.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const run = keys.ShiftLeft || keys.ShiftRight || mobile.run;
    const sp = (run ? 13 : 7.5) * len;
    let tx = 0, tz = 0;
    if (len > 0.05) { tx = (rgt.x * ix - fwd.x * iz) / Math.hypot(ix, iz) * sp; tz = (rgt.z * ix - fwd.z * iz) / Math.hypot(ix, iz) * sp; }
    const k = 1 - Math.exp(-dt * 11); pv.vx += (tx - pv.vx) * k; pv.vz += (tz - pv.vz) * k;
    const gy = groundY(player.position.x, player.position.z);
    if ((keys.Space || mobile.jump) && pv.grounded) { pv.vy = 9; pv.grounded = false; }
    pv.vy -= 24 * dt;
    player.position.x += pv.vx * dt; player.position.z += pv.vz * dt; player.position.y += pv.vy * dt;
    if (player.position.y <= gy) { player.position.y = gy; pv.vy = 0; pv.grounded = true; }
    for (const c of colliders) {
      const dx = player.position.x - c.x; if (Math.abs(dx) > c.r + 1) continue; const dz = player.position.z - c.z; if (Math.abs(dz) > c.r + 1) continue;
      const d = Math.hypot(dx, dz), m = c.r + 0.55; if (d < m && d > 1e-4) { player.position.x = c.x + dx / d * m; player.position.z = c.z + dz / d * m; }
    }
    player.position.x = Math.min(98, Math.max(-98, player.position.x)); player.position.z = Math.min(66, Math.max(-196, player.position.z));
    const spd = Math.hypot(pv.vx, pv.vz);
    if (spd > 0.4) { const want = Math.atan2(pv.vx, pv.vz); let dA = want - pv.face; dA = Math.atan2(Math.sin(dA), Math.cos(dA)); pv.face += dA * (1 - Math.exp(-dt * 12)); }
    pv.move += ((spd > 0.4 && pv.grounded ? Math.min(1, spd / 7) : 0) - pv.move) * (1 - Math.exp(-dt * 10));
    pv.phase += dt * (6 + spd * 0.9) * (spd > 0.4 ? 1 : 0);
    hero.group.rotation.y = pv.face;
    animateCharacter(hero, pv.phase, pv.move, time);
    if (!pv.grounded) { hero.armL.rotation.x = hero.armR.rotation.x = -2.4; }
    // étoiles
    for (const s of shrines) if (!s.got && Math.hypot(player.position.x - s.x, player.position.z - s.z) < 5 && player.position.y - s.y < s.h + 2) collect(s);
    // guidage
    const t = targetPoint(), dx = t.x - player.position.x, dz = t.z - player.position.z;
    const a = dx * rgt.x + dz * rgt.z, b = dx * fwd.x + dz * fwd.z;
    $('arrow').style.transform = `rotate(${Math.atan2(a, b)}rad)`; $('dist').textContent = `${t.label} · ${Math.round(Math.hypot(dx, dz))} m`;
    // victoire
    if (found >= 3 && !gate.won && Math.hypot(player.position.x - GATE.x, player.position.z - GATE.z) < 16) { gate.won = true; chime([523, 659, 784, 1047, 1319]); toast('🏰 Bravo, princesse !', 'La grande porte est ouverte. Le royaume t\'attend !', 8000); $('qTitle').textContent = 'Victoire !'; $('qText').textContent = 'Tu peux continuer à explorer la vallée.'; }
  }
  // habitants
  for (const n of npcs) {
    const d = Math.hypot(player.position.x - n.holder.position.x, player.position.z - n.holder.position.z);
    if (d < 9) { const a = Math.atan2(player.position.x - n.holder.position.x, player.position.z - n.holder.position.z); let dA = a - n.holder.rotation.y; dA = Math.atan2(Math.sin(dA), Math.cos(dA)); n.holder.rotation.y += dA * (1 - Math.exp(-dt * 5)); }
    if (started && d < 4.5 && time - n.said > 14) { n.said = time; toast('💬 Habitant', npcLines[(n.i + Math.floor(time / 14)) % npcLines.length], 3000); }
    animateCharacter(n.c, n.phase + time * 0.8, 0, time + n.phase); n.c.armR.rotation.z = d < 9 ? -2.4 + Math.sin(time * 6 + n.phase) * 0.3 : 0;
  }
  // décor animé
  for (const f of foam) { f.position.x += dt * 1.2 * f.userData.s; if (f.position.x > 60) f.position.x = -60; }
  water.material.opacity = 0.84 + Math.sin(time * 1.5) * 0.04;
  wheel.rotation.x += dt * 0.9;
  fountainWater.forEach(d => { const p = (time * 0.6 + d.userData.p) % 1, r = p * 3.2, y = 1.2 + Math.sin(p * Math.PI) * 3.6 + 2.3; d.position.set(Math.cos(d.userData.a) * r * 0.9, y - (p > 0.7 ? (p - 0.7) * 6 : 0), Math.sin(d.userData.a) * r * 0.9); d.position.y = Math.max(1.1, 3 + Math.sin(p * Math.PI) * 3 - p * 2); });
  clouds.forEach(c => { c.position.x += dt * 1.5; if (c.position.x > 230) c.position.x = -230; });
  for (const s of shrines) { s.holder.rotation.y += dt * 1.4; s.holder.position.y = s.h + Math.sin(time * 2 + s.x) * 0.3; s.halo.rotation.x = time * 1.2; s.halo.rotation.y = time * 0.7; }
  butterflies.forEach(b => { const u = b.userData; u.p += dt * u.sp; b.position.set(u.cx + Math.sin(u.p * 1.3) * 7, groundY(u.cx, u.cz) + 2 + Math.sin(u.p * 2.1) * 0.8, u.cz + Math.cos(u.p) * 7); b.rotation.y = u.p * 1.3 + Math.PI / 2; const f = Math.sin(time * 18 + u.p * 5) * 0.9; u.l.rotation.z = f; u.r.rotation.z = -f; });
  // porte
  if (gate.opening) gate.open = Math.min(1, gate.open + dt * 0.35);
  gate.portal.material.opacity = gate.open * (0.5 + Math.sin(time * 3) * 0.1); gate.light.intensity = gate.open * 60; gate.key.rotation.y += dt * (0.5 + gate.open * 2);
  gate.g.children.forEach(o => { if (o.userData.i !== undefined) { o.rotation.y += dt * 2; o.position.y = 26 + Math.sin(time * 2 + o.userData.i) * 0.5; } });
  // particules
  const sp = spkGeo.attributes.position.array;
  for (let i = 0; i < SPK; i++) { const s = spkSeed[i]; const x = Math.round((player.position.x - s.x) / 70) * 70 + s.x, z = Math.round((player.position.z - s.z) / 70) * 70 + s.z; sp[i * 3] = x + Math.sin(time * 0.5 * s.s + s.p) * 1.2; sp[i * 3 + 1] = groundY(x, z) + s.y + Math.sin(time * s.s + s.p) * 0.6; sp[i * 3 + 2] = z + Math.cos(time * 0.4 * s.s + s.p) * 1.2; }
  spkGeo.attributes.position.needsUpdate = true;
  updateEnv(dt, time);
  // caméra
  camGoal.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(camDist).add(player.position).add(new THREE.Vector3(0, 1.8, 0));
  // la caméra se rapproche si un arbre ou un mur se met entre elle et la princesse
  { const hx = player.position.x, hy = player.position.y + 1.8, hz = player.position.z, vx = camGoal.x - hx, vy = camGoal.y - hy, vz = camGoal.z - hz, L = Math.hypot(vx, vy, vz);
    let free = L;
    for (let d = 3.5; d <= L && free === L; d += 1) { const px = hx + vx / L * d, pz = hz + vz / L * d;
      for (const c of colliders) { if (Math.abs(px - c.x) > c.r + 1.4 || Math.abs(pz - c.z) > c.r + 1.4) continue; if (Math.hypot(px - c.x, pz - c.z) < c.r + 1.0) { free = Math.max(4.5, d - 1.2); break; } } }
    camGoal.set(hx + vx / L * free, hy + vy / L * free, hz + vz / L * free); }
  camGoal.y = Math.max(camGoal.y, groundY(camGoal.x, camGoal.z) + 1.2);
  camPos.lerp(camGoal, 1 - Math.exp(-dt * 9)); camera.position.copy(camPos);
  camera.lookAt(player.position.x, player.position.y + 3.3, player.position.z);
}
camPos.set(0, 8, 58);
(function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  step(dt); renderer.render(scene, camera); requestAnimationFrame(frame);
})(performance.now());
$('loading').textContent = 'Prête !';
window.__game = { player, camera, scene, shrines, gate, THREE, get found() { return found; }, setYaw: v => { yaw = v; }, setPitch: v => { pitch = v; }, setNight: v => { nightTarget = v; night = v; }, setWet: v => { wetTarget = v; wet = v; }, play: () => $('play').click(), collectAll: () => shrines.forEach(s => { if (!s.got) collect(s); }), teleport: (x, z) => { player.position.set(x, groundY(x, z), z); camPos.set(x, groundY(x, z) + 8, z + 10); } };

if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
