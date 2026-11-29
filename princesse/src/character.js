import * as THREE from 'three';
import { part, toon, outline } from './common.js';

// Personnage tout rond et mignon, fabriqué avec des formes simples.
export function makeCharacter({ dress = 0xff8fc4, top = 0xc79bff, hair = 0xffc94d, crown = true, skin = 0xffdcc2, scale = 1, shoe = 0xff5d9e } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);

  // jupe en cloche
  const pts = [[0.0, 0.0], [0.62, 0.02], [0.78, 0.1], [0.62, 0.55], [0.34, 1.05], [0.0, 1.05]].map(p => new THREE.Vector2(p[0], p[1]));
  const skirt = part(new THREE.LatheGeometry(pts, 28), dress, { t: 0.04 }); skirt.position.y = 0.32; body.add(skirt);
  const ruffle = part(new THREE.TorusGeometry(0.74, 0.07, 10, 32), 0xffffff, { t: 0.03, line: false }); ruffle.rotation.x = Math.PI / 2; ruffle.position.y = 0.42; body.add(ruffle);
  // haut
  const chest = part(new THREE.CapsuleGeometry(0.27, 0.32, 6, 14), top, { t: 0.04 }); chest.position.y = 1.52; body.add(chest);
  const belt = part(new THREE.TorusGeometry(0.3, 0.05, 8, 20), 0xffd36e, { t: 0.02, line: false }); belt.rotation.x = Math.PI / 2; belt.position.y = 1.3; body.add(belt);
  // pieds
  const footL = part(new THREE.SphereGeometry(0.16, 12, 10), shoe, { t: 0.03 }); footL.position.set(-0.2, 0.2, 0.14); body.add(footL);
  const footR = footL.clone(); footR.position.x = 0.2; body.add(footR);

  // bras
  const armL = new THREE.Group(); armL.position.set(-0.36, 1.68, 0);
  const aL = part(new THREE.CapsuleGeometry(0.09, 0.3, 4, 10), skin, { t: 0.03 }); aL.position.y = -0.2; armL.add(aL);
  const puff = part(new THREE.SphereGeometry(0.15, 12, 10), top, { t: 0.03 }); armL.add(puff);
  const armR = armL.clone(true); armR.position.x = 0.36; body.add(armL, armR);

  // tête
  const head = new THREE.Group(); head.position.y = 2.2; body.add(head);
  const face = part(new THREE.SphereGeometry(0.5, 28, 22), skin, { t: 0.05 }); head.add(face);
  const hairBack = part(new THREE.SphereGeometry(0.54, 24, 18), hair, { t: 0.04 }); hairBack.position.set(0, 0.04, -0.1); head.add(hairBack);
  const bangs = part(new THREE.SphereGeometry(0.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), hair, { t: 0.03 }); bangs.position.set(0, 0.07, 0.04); bangs.rotation.x = 0.35; head.add(bangs);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshBasicMaterial({ color: 0x2a1840 }));
    eye.scale.set(1, 1.35, 0.6); eye.position.set(sx * 0.17, -0.02, 0.45); head.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(sx * 0.17 + 0.025, 0.02, 0.5); head.add(glint);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: 0.55 }));
    cheek.scale.set(1.3, 0.8, 0.4); cheek.position.set(sx * 0.3, -0.14, 0.4); head.add(cheek);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI), new THREE.MeshBasicMaterial({ color: 0x8a3a5a }));
  smile.rotation.z = Math.PI; smile.position.set(0, -0.15, 0.48); head.add(smile);

  // tresse
  const braid = new THREE.Group(); braid.position.set(0, -0.05, -0.5); head.add(braid);
  for (let i = 0; i < 4; i++) { const b = part(new THREE.SphereGeometry(0.15 - i * 0.015, 10, 8), hair, { t: 0.03 }); b.position.set(0, -0.12 - i * 0.2, -0.03 * i); braid.add(b); }
  const bow = part(new THREE.SphereGeometry(0.09, 8, 6), 0xff5d9e, { t: 0.02 }); bow.position.set(0, -0.92, -0.1); braid.add(bow);

  if (crown) {
    const cr = new THREE.Group(); cr.position.y = 0.5; head.add(cr);
    const ring = part(new THREE.CylinderGeometry(0.27, 0.3, 0.14, 18, 1, true), 0xffd23f, { t: 0.02 }); ring.material.side = THREE.DoubleSide; cr.add(ring);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = part(new THREE.ConeGeometry(0.06, 0.18, 6), 0xffd23f, { t: 0.02 }); sp.position.set(Math.cos(a) * 0.28, 0.14, Math.sin(a) * 0.28); cr.add(sp);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff5d9e : 0x6fd3ff }));
      ball.position.set(Math.cos(a) * 0.28, 0.25, Math.sin(a) * 0.28); cr.add(ball);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: 0xff3d8a }));
    gem.position.set(0, 0.02, 0.3); cr.add(gem);
  }
  g.scale.setScalar(scale);
  return { group: g, body, skirt, armL, armR, footL, footR, head, braid };
}

export function animateCharacter(c, phase, move, t) {
  const sw = Math.sin(phase) * move;
  c.armL.rotation.x = sw * 0.9; c.armR.rotation.x = -sw * 0.9;
  c.footL.position.z = 0.14 + sw * 0.32; c.footR.position.z = 0.14 - sw * 0.32;
  c.footL.position.y = 0.2 + Math.max(0, Math.cos(phase)) * 0.12 * move; c.footR.position.y = 0.2 + Math.max(0, -Math.cos(phase)) * 0.12 * move;
  c.body.position.y = Math.abs(Math.sin(phase)) * 0.12 * move + Math.sin(t * 2) * 0.012;
  const k = 1 + Math.sin(phase * 2) * 0.03 * move;
  c.skirt.scale.set(k, 1, k);
  c.braid.rotation.x = 0.15 + Math.sin(phase * 2 + 1) * 0.2 * move;
  c.braid.rotation.z = Math.sin(phase) * 0.18 * move;
  c.head.rotation.z = Math.sin(phase) * 0.04 * move;
  c.body.rotation.x = 0.12 * move;
}
