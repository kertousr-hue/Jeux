import * as THREE from 'three';

export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// --- Style dessin animé : ombrage en paliers + contour ---
const gradData = new Uint8Array([120, 185, 230, 255]);
export const toonGradient = new THREE.DataTexture(gradData, 4, 1, THREE.RedFormat);
toonGradient.minFilter = toonGradient.magFilter = THREE.NearestFilter;
toonGradient.needsUpdate = true;

export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient, ...extra });
export const outlineMat = new THREE.MeshBasicMaterial({ color: 0x3a2152, side: THREE.BackSide });

// Contour : copie agrandie de la forme, dessinée à l'envers (comme les jeux "cel-shading").
export function outline(mesh, t = 0.05) {
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const size = new THREE.Vector3(); g.boundingBox.getSize(size);
  const c = new THREE.Vector3(); g.boundingBox.getCenter(c);
  const s = new THREE.Vector3(
    (size.x + 2 * t) / Math.max(size.x, 1e-3),
    (size.y + 2 * t) / Math.max(size.y, 1e-3),
    (size.z + 2 * t) / Math.max(size.z, 1e-3));
  const o = new THREE.Mesh(g, outlineMat);
  o.scale.copy(s);
  o.position.set(c.x - c.x * s.x, c.y - c.y * s.y, c.z - c.z * s.z);
  mesh.add(o);
  return mesh;
}

export function part(geo, color, { t = 0.05, shadow = true, line = true } = {}) {
  const m = new THREE.Mesh(geo, toon(color));
  m.castShadow = shadow; m.receiveShadow = true;
  if (line) outline(m, t);
  return m;
}

// --- Terrain : une vallée qui va de la forêt (sud) à la grande porte (nord) ---
export const pathX = z => 7 * Math.sin(z * 0.045) * sm(-70, -30, z);

export function terrainY(x, z) {
  const ax = Math.abs(x);
  let h = (Math.sin(x * 0.05 + 1) * Math.cos(z * 0.04) * 3 + Math.sin(x * 0.13) * Math.sin(z * 0.11) * 1.2) * sm(12, 60, ax)
        + Math.sin(x * 0.11) * Math.cos(z * 0.13) * 0.25;
  h += sm(52, 105, ax) * 26 + sm(62, 100, z) * 20 + sm(185, 215, -z) * 24;
  h -= Math.exp(-(((z + 30) / 5) ** 2)) * 2.4;
  const dx = Math.max(0, ax - 40), dz = Math.max(z + 58, -135 - z, 0);
  const w = (1 - sm(0, 14, dx)) * (1 - sm(0, 14, dz));
  return lerp(h, 0.5, w);
}
export function groundY(x, z) {
  let y = terrainY(x, z);
  if (Math.abs(x) < 2.8) {
    const d = Math.abs(z + 30);
    if (d < 7) y = Math.max(y, lerp(-9, 0.55, 1 - sm(5, 7, d)));
  }
  return y;
}
