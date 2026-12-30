// 深渊行会 · 角色与怪物建模（程序化几何，共享几何体与材质缓存）
// 所有模型默认面向 +Z；世界层按阵营旋转到 +X（我方）或 -X（敌方）。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const matCache = new Map();
function M(color, { rough = 0.72, metal = 0.12, emissive = 0, emissiveIntensity = 1, basic = false, side = THREE.FrontSide, transparent = false, opacity = 1 } = {}) {
  const key = `${color}-${rough}-${metal}-${emissive}-${emissiveIntensity}-${basic}-${side}-${transparent}-${opacity}`;
  if (matCache.has(key)) return matCache.get(key);
  let m;
  if (basic) m = new THREE.MeshBasicMaterial({ color, side, transparent, opacity });
  else m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity, side, transparent, opacity });
  matCache.set(key, m);
  return m;
}

const geoCache = new Map();
function G(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}
const gBox = (w, h, d) => G(`box-${w}-${h}-${d}`, () => new THREE.BoxGeometry(w, h, d));
const gCyl = (rt, rb, h, seg = 8) => G(`cyl-${rt}-${rb}-${h}-${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const gSph = (r, ws = 10, hs = 8) => G(`sph-${r}-${ws}-${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
const gCone = (r, h, seg = 8) => G(`cone-${r}-${h}-${seg}`, () => new THREE.ConeGeometry(r, h, seg));
const gTor = (r, t, rs = 6, ts = 14, arc = Math.PI * 2) => G(`tor-${r}-${t}-${rs}-${ts}-${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
const gOct = (r) => G(`oct-${r}`, () => new THREE.OctahedronGeometry(r, 0));
const gIco = (r) => G(`ico-${r}`, () => new THREE.IcosahedronGeometry(r, 0));
const gPlane = (w, h, ws = 1, hs = 1) => G(`plane-${w}-${h}-${ws}-${hs}`, () => new THREE.PlaneGeometry(w, h, ws, hs));

function P(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = shadow;
  return m;
}

// ==================== 英雄（四族） ====================

function buildHuman(g, anim) {
  const armor = M(0xa9bddc, { rough: 0.38, metal: 0.55 });
  const armorLight = M(0xc7d6ee, { rough: 0.3, metal: 0.6 });
  const armorDark = M(0x3d4a66, { rough: 0.5, metal: 0.4 });
  const cloth = M(0x2f5fa8, { rough: 0.9 });
  const cloak = M(0x2f5fa8, { rough: 0.92, side: THREE.DoubleSide });
  const skin = M(0xe8c9a8, { rough: 0.8 });
  const boot = M(0x1f2937, { rough: 0.85 });
  const gold = M(0xd4a437, { rough: 0.38, metal: 0.7 });
  const eye = M(0x9be7ff, { basic: true });

  g.add(P(gCyl(0.13, 0.16, 0.42, 7), boot, -0.17, 0.21, 0));
  g.add(P(gCyl(0.13, 0.16, 0.42, 7), boot, 0.17, 0.21, 0));
  g.add(P(gSph(0.11), armorDark, -0.17, 0.44, 0.07));
  g.add(P(gSph(0.11), armorDark, 0.17, 0.44, 0.07));
  g.add(P(gCyl(0.30, 0.36, 0.74, 8), armor, 0, 0.94, 0));
  g.add(P(gBox(0.42, 0.28, 0.14), armorLight, 0, 1.04, 0.26));
  g.add(P(gCyl(0.345, 0.36, 0.1, 8), M(0x6b4b2a, { rough: 0.8 }), 0, 0.66, 0));
  g.add(P(gSph(0.18), armor, -0.42, 1.26, 0));
  g.add(P(gSph(0.18), armor, 0.42, 1.26, 0));
  g.add(P(gCyl(0.09, 0.11, 0.52, 7), cloth, -0.46, 0.98, 0.02, 0, 0, 0.12));
  g.add(P(gCyl(0.09, 0.11, 0.52, 7), cloth, 0.46, 0.98, 0.02, 0, 0, -0.12));
  g.add(P(gSph(0.24, 12, 10), skin, 0, 1.6, 0));
  g.add(P(G('helm', () => new THREE.SphereGeometry(0.265, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)), armor, 0, 1.63, 0));
  g.add(P(gBox(0.07, 0.14, 0.36), cloth, 0, 1.9, -0.02));
  g.add(P(gSph(0.035, 6, 6), eye, -0.09, 1.6, 0.21));
  g.add(P(gSph(0.035, 6, 6), eye, 0.09, 1.6, 0.21));

  const sword = new THREE.Group();
  sword.position.set(0.56, 1.0, 0.1);
  sword.rotation.z = -0.22;
  sword.add(P(gBox(0.075, 0.95, 0.035), M(0xdbeafe, { rough: 0.25, metal: 0.8 }), 0, 0.55, 0));
  sword.add(P(gBox(0.28, 0.06, 0.07), gold, 0, 0.06, 0));
  sword.add(P(gCyl(0.035, 0.035, 0.22, 6), M(0x4b3621, { rough: 0.8 }), 0, -0.07, 0));
  g.add(sword);
  anim.weapon = sword;

  const shield = new THREE.Group();
  shield.position.set(-0.52, 1.02, 0.2);
  shield.add(P(gCyl(0.31, 0.31, 0.07, 12), cloth, 0, 0, 0, Math.PI / 2));
  shield.add(P(gCyl(0.12, 0.12, 0.09, 8), gold, 0, 0, 0.01, Math.PI / 2));
  g.add(shield);
  anim.shield = shield;

  const cape = P(gPlane(0.7, 1.15, 4, 6), cloak, 0, 0.95, -0.3, 0.14, 0, 0, false);
  g.add(cape);
  anim.cape = cape;
}

function buildGoblin(g, anim) {
  const skin = M(0x86c45f, { rough: 0.8 });
  const skinDark = M(0x5e9a3f, { rough: 0.85 });
  const leather = M(0x5b3a24, { rough: 0.9 });
  const cloth = M(0x7a2e2e, { rough: 0.9 });
  const blade = M(0xcfd8e3, { rough: 0.3, metal: 0.75 });
  const eye = M(0xffe066, { basic: true });

  g.add(P(gCyl(0.11, 0.14, 0.36, 7), leather, -0.16, 0.18, 0));
  g.add(P(gCyl(0.11, 0.14, 0.36, 7), leather, 0.16, 0.18, 0));
  g.add(P(gCyl(0.26, 0.33, 0.62, 8), leather, 0, 0.78, 0.02, 0.12, 0, 0));
  g.add(P(gCyl(0.32, 0.33, 0.08, 8), M(0x2d1c12, { rough: 0.9 }), 0, 0.6, 0.03));
  g.add(P(gSph(0.14), skinDark, -0.34, 1.02, 0));
  g.add(P(gSph(0.14), skinDark, 0.34, 1.02, 0));
  g.add(P(gCyl(0.075, 0.09, 0.44, 6), skin, -0.38, 0.82, 0.04, 0.2, 0, 0.15));
  g.add(P(gCyl(0.075, 0.09, 0.44, 6), skin, 0.38, 0.82, 0.04, 0.2, 0, -0.15));
  g.add(P(gSph(0.26, 12, 10), skin, 0, 1.42, 0.05));
  g.add(P(gCone(0.1, 0.38, 6), skin, -0.32, 1.5, 0, 0, 0, 1.25));
  g.add(P(gCone(0.1, 0.38, 6), skin, 0.32, 1.5, 0, 0, 0, -1.25));
  g.add(P(gCone(0.055, 0.18, 6), skinDark, 0, 1.38, 0.28, Math.PI / 2, 0, 0));
  g.add(P(gSph(0.045, 6, 6), eye, -0.1, 1.46, 0.23));
  g.add(P(gSph(0.045, 6, 6), eye, 0.1, 1.46, 0.23));
  g.add(P(gCone(0.025, 0.09, 5), M(0xf5f0e1, { rough: 0.6 }), -0.06, 1.3, 0.25, Math.PI, 0, 0));
  g.add(P(gCone(0.025, 0.09, 5), M(0xf5f0e1, { rough: 0.6 }), 0.06, 1.3, 0.25, Math.PI, 0, 0));

  const dagger = new THREE.Group();
  dagger.position.set(0.48, 0.86, 0.18);
  dagger.rotation.z = -0.5;
  dagger.add(P(gBox(0.06, 0.52, 0.03), blade, 0, 0.32, 0));
  dagger.add(P(gBox(0.18, 0.05, 0.06), M(0x8a6a3a, { rough: 0.6 }), 0, 0.04, 0));
  dagger.add(P(gCyl(0.03, 0.03, 0.16, 6), leather, 0, -0.06, 0));
  g.add(dagger);
  anim.weapon = dagger;

  g.add(P(gSph(0.13), M(0x9a7b4f, { rough: 0.95 }), -0.05, 0.78, -0.26));
  g.add(P(gSph(0.09), M(0xfbbf24, { rough: 0.4, metal: 0.6 }), -0.08, 0.72, -0.36));
}

function buildElf(g, anim) {
  const cloak = M(0x2f7d5f, { rough: 0.92, side: THREE.DoubleSide });
  const skin = M(0xf0d4b8, { rough: 0.78 });
  const hair = M(0xe8d48a, { rough: 0.75 });
  const leather = M(0x6b4a2e, { rough: 0.85 });
  const wood = M(0x9b6b43, { rough: 0.7 });
  const eye = M(0x7ef0c8, { basic: true });

  g.add(P(gCyl(0.11, 0.14, 0.46, 7), leather, -0.15, 0.23, 0));
  g.add(P(gCyl(0.11, 0.14, 0.46, 7), leather, 0.15, 0.23, 0));
  g.add(P(gCyl(0.24, 0.30, 0.72, 8), M(0x2a4a3f, { rough: 0.9 }), 0, 0.92, 0));
  g.add(P(gBox(0.34, 0.4, 0.1), leather, 0, 0.98, 0.22));
  g.add(P(gCyl(0.2, 0.44, 0.24, 8), cloak, 0, 1.26, 0));
  g.add(P(gCyl(0.075, 0.09, 0.5, 6), cloak, -0.38, 0.96, 0.02, 0, 0, 0.14));
  g.add(P(gCyl(0.075, 0.09, 0.5, 6), cloak, 0.38, 0.96, 0.02, 0, 0, -0.14));
  g.add(P(gSph(0.23, 12, 10), skin, 0, 1.58, 0));
  g.add(P(G('hood', () => new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), cloak, 0, 1.62, -0.02));
  g.add(P(gCone(0.16, 0.32, 7), cloak, 0, 1.9, -0.12, -0.35, 0, 0));
  g.add(P(gCone(0.16, 0.5, 6), hair, 0, 1.36, -0.2, -0.2, 0, 0));
  g.add(P(gCone(0.06, 0.34, 5), skin, -0.27, 1.6, 0, 0, 0, 1.0));
  g.add(P(gCone(0.06, 0.34, 5), skin, 0.27, 1.6, 0, 0, 0, -1.0));
  g.add(P(gSph(0.035, 6, 6), eye, -0.085, 1.59, 0.2));
  g.add(P(gSph(0.035, 6, 6), eye, 0.085, 1.59, 0.2));

  const bow = new THREE.Group();
  bow.position.set(-0.46, 1.0, 0.12);
  bow.rotation.z = 0.15;
  bow.add(P(gTor(0.52, 0.028, 5, 16, Math.PI * 1.05), wood, 0, 0, 0, 0, 0, Math.PI / 2 - 0.5));
  bow.add(P(gCyl(0.008, 0.008, 0.98, 4), M(0xe5e7eb, { rough: 0.5 }), 0, 0, 0));
  g.add(bow);
  anim.weapon = bow;

  g.add(P(gCyl(0.09, 0.1, 0.55, 7), leather, 0.12, 1.08, -0.28, 0.25, 0, -0.2));
  for (let i = 0; i < 3; i++) g.add(P(gCone(0.03, 0.14, 5), M(0xe5e7eb, { rough: 0.5 }), 0.2 + i * 0.04, 1.4, -0.33 + i * 0.02));

  const cape = P(gPlane(0.62, 1.2, 4, 6), cloak, 0, 0.95, -0.28, 0.16, 0, 0, false);
  g.add(cape);
  anim.cape = cape;
}

function buildBeast(g, anim) {
  const fur = M(0x8a5a3c, { rough: 0.95 });
  const furDark = M(0x5c3a26, { rough: 0.95 });
  const skin = M(0xa8714f, { rough: 0.85 });
  const iron = M(0x4b5563, { rough: 0.5, metal: 0.5 });
  const bone = M(0xf3e2c7, { rough: 0.6 });
  const eye = M(0xff9a3d, { basic: true });

  g.add(P(gCyl(0.17, 0.2, 0.48, 7), furDark, -0.2, 0.24, 0));
  g.add(P(gCyl(0.17, 0.2, 0.48, 7), furDark, 0.2, 0.24, 0));
  g.add(P(gCyl(0.34, 0.44, 0.36, 8), furDark, 0, 0.62, 0));
  g.add(P(gCyl(0.36, 0.44, 0.78, 8), skin, 0, 1.04, 0));
  g.add(P(gCyl(0.26, 0.52, 0.26, 8), fur, 0, 1.36, 0));
  g.add(P(gSph(0.2), iron, -0.48, 1.38, 0));
  g.add(P(gSph(0.2), iron, 0.48, 1.38, 0));
  g.add(P(gCone(0.1, 0.22, 6), bone, -0.58, 1.58, 0, 0, 0, 0.5));
  g.add(P(gCone(0.1, 0.22, 6), bone, 0.58, 1.58, 0, 0, 0, -0.5));
  g.add(P(gCyl(0.11, 0.14, 0.56, 7), skin, -0.52, 1.06, 0.02, 0, 0, 0.16));
  g.add(P(gCyl(0.11, 0.14, 0.56, 7), skin, 0.52, 1.06, 0.02, 0, 0, -0.16));
  g.add(P(gSph(0.26, 12, 10), skin, 0, 1.66, 0.04));
  g.add(P(gBox(0.3, 0.16, 0.2), skin, 0, 1.52, 0.16));
  g.add(P(gCone(0.09, 0.4, 7), bone, -0.22, 1.92, 0.02, 0, 0, 0.55));
  g.add(P(gCone(0.09, 0.4, 7), bone, 0.22, 1.92, 0.02, 0, 0, -0.55));
  g.add(P(gCone(0.03, 0.12, 5), bone, -0.1, 1.5, 0.26, -0.3, 0, 0));
  g.add(P(gCone(0.03, 0.12, 5), bone, 0.1, 1.5, 0.26, -0.3, 0, 0));
  g.add(P(gSph(0.04, 6, 6), eye, -0.1, 1.7, 0.23));
  g.add(P(gSph(0.04, 6, 6), eye, 0.1, 1.7, 0.23));

  const axe = new THREE.Group();
  axe.position.set(0.64, 1.0, 0.08);
  axe.rotation.z = -0.28;
  axe.add(P(gCyl(0.045, 0.05, 1.35, 6), M(0x4b3621, { rough: 0.85 }), 0, 0.45, 0));
  axe.add(P(gBox(0.5, 0.42, 0.07), M(0xb9c3d1, { rough: 0.3, metal: 0.75 }), 0.26, 1.05, 0));
  axe.add(P(gBox(0.16, 0.2, 0.09), iron, -0.02, 1.05, 0));
  g.add(axe);
  anim.weapon = axe;
}

export function createHeroMesh(raceId, color) {
  const g = new THREE.Group();
  const anim = {};
  const scale = raceId === 'goblin' ? 0.86 : raceId === 'beast' ? 1.18 : raceId === 'elf' ? 0.98 : 1;
  if (raceId === 'goblin') buildGoblin(g, anim);
  else if (raceId === 'elf') buildElf(g, anim);
  else if (raceId === 'beast') buildBeast(g, anim);
  else buildHuman(g, anim);

  const ring = new THREE.Mesh(
    G('heroRing', () => new THREE.RingGeometry(0.42, 0.52, 24)),
    new THREE.MeshBasicMaterial({ color: color || 0x5aa9ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);

  g.scale.setScalar(scale);
  g.userData = { type: 'hero', raceId, anim, height: 2.05 * scale, ring };
  return g;
}

// ==================== 普通敌人 ====================

function buildRat(g, anim) {
  const fur = M(0x8b9099, { rough: 0.95 });
  const furDark = M(0x5f646e, { rough: 0.95 });
  const pink = M(0xd9a1a1, { rough: 0.8 });
  const eye = M(0xff4d4d, { basic: true });

  const body = P(gSph(0.42, 12, 10), fur, 0, 0.5, 0);
  body.scale.set(1.05, 0.78, 1.35);
  g.add(body);
  const head = P(gSph(0.26, 10, 8), fur, 0, 0.55, 0.55);
  head.scale.set(1.0, 0.9, 1.15);
  g.add(head);
  g.add(P(gSph(0.06, 6, 6), pink, 0, 0.5, 0.8));
  g.add(P(gCone(0.11, 0.2, 6), furDark, -0.17, 0.76, 0.48, 0, 0, 0.3));
  g.add(P(gCone(0.11, 0.2, 6), furDark, 0.17, 0.76, 0.48, 0, 0, -0.3));
  g.add(P(gSph(0.045, 6, 6), eye, -0.12, 0.64, 0.72));
  g.add(P(gSph(0.045, 6, 6), eye, 0.12, 0.64, 0.72));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(P(gCyl(0.055, 0.07, 0.24, 6), furDark, sx * 0.24, 0.16, sz * 0.28, sz * 0.25, 0, sx * 0.2));
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.45, -0.55);
  tail.add(P(gCyl(0.035, 0.05, 0.5, 6), pink, 0, 0.1, -0.22, -1.0, 0, 0));
  tail.add(P(gCyl(0.02, 0.035, 0.4, 6), pink, 0, 0.28, -0.56, -1.5, 0, 0));
  g.add(tail);
  anim.tail = tail;
}

function buildSkeleton(g, anim) {
  const bone = M(0xd8dde6, { rough: 0.7 });
  const boneDark = M(0x9aa3b2, { rough: 0.8 });
  const iron = M(0x6b7280, { rough: 0.55, metal: 0.55 });
  const rust = M(0x8a5a3c, { rough: 0.8, metal: 0.3 });
  const eye = M(0xff5a3c, { basic: true });

  g.add(P(gCyl(0.06, 0.07, 0.75, 6), bone, -0.15, 0.38, 0));
  g.add(P(gCyl(0.06, 0.07, 0.75, 6), bone, 0.15, 0.38, 0));
  g.add(P(gBox(0.34, 0.14, 0.2), bone, 0, 0.78, 0));
  g.add(P(gCyl(0.06, 0.06, 0.62, 6), boneDark, 0, 1.1, -0.04));
  for (let i = 0; i < 4; i++) {
    g.add(P(gTor(0.22 - i * 0.015, 0.03, 5, 12, Math.PI * 1.25), bone, 0, 0.94 + i * 0.13, 0, Math.PI / 2, 0, Math.PI * 0.375));
  }
  g.add(P(gBox(0.62, 0.08, 0.12), bone, 0, 1.48, 0));
  g.add(P(gCyl(0.05, 0.06, 0.62, 6), bone, -0.36, 1.16, 0.02, 0, 0, 0.16));
  g.add(P(gCyl(0.05, 0.06, 0.62, 6), bone, 0.36, 1.16, 0.02, 0, 0, -0.16));
  g.add(P(gSph(0.25, 12, 10), bone, 0, 1.72, 0));
  g.add(P(gBox(0.26, 0.14, 0.2), bone, 0, 1.58, 0.06));
  g.add(P(gSph(0.07, 6, 6), M(0x0a0a0a, { basic: true }), -0.1, 1.74, 0.2));
  g.add(P(gSph(0.07, 6, 6), M(0x0a0a0a, { basic: true }), 0.1, 1.74, 0.2));
  g.add(P(gSph(0.032, 6, 6), eye, -0.1, 1.74, 0.25));
  g.add(P(gSph(0.032, 6, 6), eye, 0.1, 1.74, 0.25));
  g.add(P(gBox(0.18, 0.02, 0.04), boneDark, 0, 1.54, 0.17));

  const sword = new THREE.Group();
  sword.position.set(0.46, 1.1, 0.1);
  sword.rotation.z = -0.25;
  sword.add(P(gBox(0.08, 0.85, 0.03), rust, 0, 0.5, 0));
  sword.add(P(gBox(0.24, 0.05, 0.06), iron, 0, 0.06, 0));
  sword.add(P(gCyl(0.03, 0.03, 0.16, 6), M(0x3b2a1a, { rough: 0.9 }), 0, -0.05, 0));
  g.add(sword);
  anim.weapon = sword;
  g.add(P(gCyl(0.26, 0.26, 0.05, 8), M(0x4b5563, { rough: 0.7, metal: 0.4 }), -0.42, 1.05, 0.16, Math.PI / 2));
}

function buildGoblinRaider(g, anim) {
  const skin = M(0x6aa84f, { rough: 0.8 });
  const skinDark = M(0x4c7a37, { rough: 0.85 });
  const leather = M(0x3f2a1a, { rough: 0.9 });
  const cloth = M(0x7a1f1f, { rough: 0.92 });
  const eye = M(0xff5a3c, { basic: true });

  g.add(P(gCyl(0.12, 0.15, 0.4, 7), leather, -0.17, 0.2, 0));
  g.add(P(gCyl(0.12, 0.15, 0.4, 7), leather, 0.17, 0.2, 0));
  g.add(P(gCyl(0.28, 0.35, 0.66, 8), cloth, 0, 0.82, 0.02, 0.1, 0, 0));
  g.add(P(gSph(0.15), leather, -0.36, 1.08, 0));
  g.add(P(gSph(0.15), leather, 0.36, 1.08, 0));
  g.add(P(gCyl(0.08, 0.1, 0.46, 6), skin, -0.4, 0.88, 0.04, 0.2, 0, 0.15));
  g.add(P(gCyl(0.08, 0.1, 0.46, 6), skin, 0.4, 0.88, 0.04, 0.2, 0, -0.15));
  g.add(P(gSph(0.27, 12, 10), skin, 0, 1.5, 0.06));
  g.add(P(gCone(0.1, 0.4, 6), skin, -0.33, 1.58, 0, 0, 0, 1.25));
  g.add(P(gCone(0.1, 0.4, 6), skin, 0.33, 1.58, 0, 0, 0, -1.25));
  g.add(P(gCone(0.055, 0.18, 6), skinDark, 0, 1.46, 0.29, Math.PI / 2, 0, 0));
  g.add(P(gSph(0.045, 6, 6), eye, -0.1, 1.54, 0.24));
  g.add(P(gSph(0.045, 6, 6), eye, 0.1, 1.54, 0.24));
  g.add(P(gCyl(0.27, 0.29, 0.12, 9), cloth, 0, 1.68, 0.02));

  const spear = new THREE.Group();
  spear.position.set(0.5, 0.95, 0.16);
  spear.rotation.z = -0.18;
  spear.add(P(gCyl(0.035, 0.04, 2.1, 6), M(0x4b3621, { rough: 0.85 }), 0, 0.45, 0));
  spear.add(P(gCone(0.08, 0.34, 5), M(0xb9c3d1, { rough: 0.3, metal: 0.75 }), 0, 1.62, 0));
  g.add(spear);
  anim.weapon = spear;
  g.add(P(gCyl(0.22, 0.22, 0.05, 9), leather, -0.46, 0.95, 0.18, Math.PI / 2));
}

function buildSpider(g, anim) {
  const chitin = M(0x3b1d5e, { rough: 0.55, metal: 0.15 });
  const chitin2 = M(0x6d28d9, { rough: 0.5, metal: 0.1 });
  const eye = M(0xff4d4d, { basic: true });
  const fang = M(0xe5e7eb, { rough: 0.5 });

  const abd = P(gSph(0.42, 12, 10), chitin, 0, 0.62, -0.35);
  abd.scale.set(1.15, 0.9, 1.3);
  g.add(abd);
  g.add(P(gSph(0.18, 8, 6), chitin2, 0, 0.86, -0.42));
  g.add(P(gSph(0.28, 10, 8), chitin, 0, 0.55, 0.3));
  g.add(P(gSph(0.2, 10, 8), chitin2, 0, 0.52, 0.6));
  for (const [x, y, r] of [[-0.1, 0.62, 0.045], [0.1, 0.62, 0.045], [-0.06, 0.68, 0.03], [0.06, 0.68, 0.03]]) {
    g.add(P(gSph(r, 6, 6), eye, x, y, 0.72));
  }
  g.add(P(gCone(0.035, 0.2, 5), fang, -0.07, 0.4, 0.76, 2.8, 0, 0));
  g.add(P(gCone(0.035, 0.2, 5), fang, 0.07, 0.4, 0.76, 2.8, 0, 0));

  const legs = new THREE.Group();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = 0.42 - i * 0.24;
      const leg = new THREE.Group();
      leg.position.set(side * 0.26, 0.55, z);
      leg.rotation.y = side * (-0.5 + i * 0.3);
      leg.add(P(gCyl(0.04, 0.055, 0.6, 6), chitin, side * 0.28, 0.2, 0, 0, 0, side * -1.05));
      leg.add(P(gCyl(0.025, 0.04, 0.62, 6), chitin, side * 0.58, 0.02, 0, 0, 0, side * 0.55));
      legs.add(leg);
    }
  }
  g.add(legs);
  anim.legs = legs;
}

function buildGargoyle(g, anim) {
  const stone = M(0x7c8798, { rough: 0.92, metal: 0.02 });
  const stoneDark = M(0x4b5563, { rough: 0.95 });
  const eye = M(0xff6b3d, { basic: true });
  const tooth = M(0xe5e7eb, { rough: 0.5 });

  const torso = P(gSph(0.46, 12, 10), stone, 0, 0.95, 0);
  torso.scale.set(1.05, 0.95, 0.9);
  g.add(torso);
  g.add(P(gSph(0.3, 10, 8), stoneDark, 0, 1.0, 0.3));
  g.add(P(gSph(0.28, 12, 10), stone, 0, 1.62, 0.1));
  g.add(P(gCone(0.08, 0.34, 6), stoneDark, -0.18, 1.9, 0.02, 0, 0, 0.45));
  g.add(P(gCone(0.08, 0.34, 6), stoneDark, 0.18, 1.9, 0.02, 0, 0, -0.45));
  g.add(P(gSph(0.045, 6, 6), eye, -0.1, 1.66, 0.34));
  g.add(P(gSph(0.045, 6, 6), eye, 0.1, 1.66, 0.34));
  g.add(P(gCone(0.03, 0.12, 5), tooth, -0.07, 1.5, 0.34, 0.2, 0, 0));
  g.add(P(gCone(0.03, 0.12, 5), tooth, 0.07, 1.5, 0.34, 0.2, 0, 0));

  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.3, 1.3, -0.25);
    wing.rotation.z = side * 0.35;
    wing.rotation.y = side * 0.35;
    const membrane = P(gCone(0.5, 0.95, 3), stoneDark, side * 0.42, 0.18, 0, 0, 0, side * -1.1);
    membrane.scale.set(1, 1, 0.18);
    wing.add(membrane);
    wing.add(P(gCyl(0.035, 0.05, 0.9, 5), stone, side * 0.25, 0.28, 0, 0, 0, side * -1.0));
    g.add(wing);
    if (side === 1) anim.wingR = wing; else anim.wingL = wing;
  }
  g.add(P(gCyl(0.14, 0.18, 0.42, 7), stoneDark, -0.26, 0.3, 0.14, 0.5, 0, 0.2));
  g.add(P(gCyl(0.14, 0.18, 0.42, 7), stoneDark, 0.26, 0.3, 0.14, 0.5, 0, -0.2));
  g.add(P(gCyl(0.09, 0.12, 0.4, 6), stone, -0.38, 0.78, 0.32, 0.9, 0, 0.4));
  g.add(P(gCyl(0.09, 0.12, 0.4, 6), stone, 0.38, 0.78, 0.32, 0.9, 0, -0.4));
  g.add(P(gCyl(0.04, 0.08, 0.7, 6), stoneDark, 0, 0.5, -0.55, -0.9, 0, 0));
}

function buildMage(g, anim) {
  const robe = M(0x3b1d6e, { rough: 0.92 });
  const robe2 = M(0x6d28d9, { rough: 0.85 });
  const dark = M(0x120a24, { rough: 0.95 });
  const glow = M(0xd8b4fe, { basic: true });
  const wood = M(0x4b3621, { rough: 0.85 });

  g.add(P(gCyl(0.28, 0.62, 1.45, 9), robe, 0, 0.72, 0));
  g.add(P(gCyl(0.62, 0.7, 0.12, 9), robe2, 0, 0.06, 0));
  g.add(P(gCyl(0.3, 0.42, 0.22, 8), robe2, 0, 1.4, 0));
  g.add(P(gCyl(0.09, 0.12, 0.5, 6), robe, -0.38, 1.12, 0.12, 0.5, 0, 0.35));
  g.add(P(gCyl(0.09, 0.12, 0.5, 6), robe, 0.38, 1.12, 0.12, 0.5, 0, -0.35));
  g.add(P(G('hood', () => new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), robe, 0, 1.62, 0));
  g.add(P(gCone(0.2, 0.42, 7), robe, 0, 1.92, -0.1, -0.3, 0, 0));
  g.add(P(gSph(0.19, 10, 8), dark, 0, 1.58, 0.06));
  g.add(P(gSph(0.04, 6, 6), glow, -0.075, 1.6, 0.22));
  g.add(P(gSph(0.04, 6, 6), glow, 0.075, 1.6, 0.22));

  const staff = new THREE.Group();
  staff.position.set(0.54, 0.95, 0.2);
  staff.rotation.z = -0.12;
  staff.add(P(gCyl(0.03, 0.04, 1.9, 6), wood, 0, 0.3, 0));
  staff.add(P(gOct(0.14), glow, 0, 1.32, 0));
  staff.add(P(gTor(0.2, 0.025, 5, 12), robe2, 0, 1.32, 0));
  g.add(staff);
  anim.weapon = staff;

  const orbs = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    orbs.add(P(gOct(0.06), glow, Math.cos(a) * 0.55, 1.2 + i * 0.15, Math.sin(a) * 0.55));
  }
  g.add(orbs);
  anim.orbit = orbs;
}

function buildKnight(g, anim) {
  const plate = M(0x3b1f27, { rough: 0.4, metal: 0.6 });
  const plate2 = M(0x5a2a33, { rough: 0.45, metal: 0.55 });
  const trim = M(0xd4a437, { rough: 0.35, metal: 0.75 });
  const glow = M(0xff4d4d, { basic: true });

  g.add(P(gCyl(0.15, 0.18, 0.55, 7), plate, -0.2, 0.28, 0));
  g.add(P(gCyl(0.15, 0.18, 0.55, 7), plate, 0.2, 0.28, 0));
  g.add(P(gSph(0.13), plate2, -0.2, 0.56, 0.06));
  g.add(P(gSph(0.13), plate2, 0.2, 0.56, 0.06));
  g.add(P(gCyl(0.36, 0.46, 0.3, 8), plate2, 0, 0.72, 0));
  g.add(P(gCyl(0.34, 0.4, 0.72, 8), plate, 0, 1.08, 0));
  g.add(P(gBox(0.46, 0.34, 0.12), plate2, 0, 1.16, 0.3));
  g.add(P(gBox(0.08, 0.26, 0.04), glow, 0, 1.16, 0.37));
  for (const side of [-1, 1]) {
    const pa = P(gSph(0.24, 10, 8), plate2, side * 0.5, 1.46, 0);
    pa.scale.set(1.1, 0.85, 1.0);
    g.add(pa);
    g.add(P(gCone(0.1, 0.26, 6), plate, side * 0.62, 1.66, 0, 0, 0, side * -0.5));
  }
  g.add(P(gCyl(0.11, 0.13, 0.58, 7), plate, -0.52, 1.12, 0.02, 0, 0, 0.14));
  g.add(P(gCyl(0.11, 0.13, 0.58, 7), plate, 0.52, 1.12, 0.02, 0, 0, -0.14));
  g.add(P(gCyl(0.25, 0.27, 0.42, 10), plate2, 0, 1.78, 0));
  g.add(P(G('helm2', () => new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), plate, 0, 1.86, 0));
  g.add(P(gBox(0.3, 0.045, 0.04), glow, 0, 1.8, 0.26));
  g.add(P(gBox(0.045, 0.16, 0.04), glow, 0, 1.72, 0.26));
  g.add(P(gCone(0.06, 0.3, 6), trim, -0.2, 2.08, 0, 0, 0, 0.5));
  g.add(P(gCone(0.06, 0.3, 6), trim, 0.2, 2.08, 0, 0, 0, -0.5));

  const sword = new THREE.Group();
  sword.position.set(0.62, 1.05, 0.12);
  sword.rotation.z = -0.22;
  sword.add(P(gBox(0.1, 1.35, 0.04), M(0x9aa7b8, { rough: 0.3, metal: 0.75 }), 0, 0.75, 0));
  sword.add(P(gBox(0.38, 0.07, 0.08), trim, 0, 0.08, 0));
  sword.add(P(gCyl(0.04, 0.04, 0.26, 6), M(0x2a1a1a, { rough: 0.9 }), 0, -0.08, 0));
  g.add(sword);
  anim.weapon = sword;

  g.add(P(gCyl(0.34, 0.34, 0.07, 10), plate2, -0.52, 1.08, 0.2, Math.PI / 2));
  g.add(P(gCyl(0.12, 0.12, 0.09, 8), glow, -0.52, 1.08, 0.21, Math.PI / 2));

  const cape = P(gPlane(0.78, 1.3, 4, 6), M(0x5a1414, { rough: 0.92, side: THREE.DoubleSide }), 0, 1.05, -0.34, 0.16, 0, 0, false);
  g.add(cape);
  anim.cape = cape;
}

function buildEntity(g, anim) {
  const core = M(0xf472b6, { rough: 0.3, metal: 0.2, emissive: 0xf472b6, emissiveIntensity: 0.55 });
  const dark = M(0x3b0a2e, { rough: 0.6, metal: 0.3 });
  const glow = M(0xffb3e0, { basic: true });

  const c = P(gIco(0.5), core, 0, 1.6, 0);
  g.add(c);
  anim.core = c;

  const orbit = new THREE.Group();
  orbit.position.y = 1.6;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI * 2 / 6;
    const shard = P(gOct(0.14), dark, Math.cos(a) * 0.95, Math.sin(i * 1.7) * 0.35, Math.sin(a) * 0.95);
    shard.rotation.set(i, i * 0.7, i * 1.3);
    orbit.add(shard);
  }
  g.add(orbit);
  anim.orbit = orbit;

  const ring = P(gTor(0.72, 0.035, 6, 24), dark, 0, 1.6, 0, Math.PI / 2, 0, 0);
  g.add(ring);
  anim.ring = ring;

  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.4;
    g.add(P(gCyl(0.035, 0.09, 0.9, 6), dark, Math.cos(a) * 0.32, 0.65, Math.sin(a) * 0.32, Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35));
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI * 2 / 6;
    g.add(P(gSph(0.05, 6, 6), glow, Math.cos(a) * 0.42, 1.6 + Math.sin(i * 2.1) * 0.3, Math.sin(a) * 0.42));
  }
}

// ==================== Boss（四类专属造型） ====================

function createBossMesh(enemy) {
  const g = new THREE.Group();
  const anim = {};
  const t = enemy.type;

  if (t === 'boneLord') {
    const bone = M(0xd8dde6, { rough: 0.7 });
    const boneDark = M(0x8a93a3, { rough: 0.8 });
    const gold = M(0xfbbf24, { rough: 0.35, metal: 0.7 });
    const eye = M(0x7dd3fc, { basic: true });
    g.add(P(gCyl(0.14, 0.16, 1.3, 7), bone, -0.32, 0.65, 0));
    g.add(P(gCyl(0.14, 0.16, 1.3, 7), bone, 0.32, 0.65, 0));
    g.add(P(gBox(0.72, 0.26, 0.4), bone, 0, 1.36, 0));
    g.add(P(gCyl(0.12, 0.12, 1.15, 7), boneDark, 0, 1.95, -0.08));
    for (let i = 0; i < 5; i++) {
      g.add(P(gTor(0.46 - i * 0.03, 0.06, 6, 14, Math.PI * 1.3), bone, 0, 1.62 + i * 0.2, 0, Math.PI / 2, 0, Math.PI * 0.35));
    }
    g.add(P(gBox(1.3, 0.16, 0.26), bone, 0, 2.72, 0));
    g.add(P(gCyl(0.1, 0.12, 1.25, 7), bone, -0.74, 2.12, 0.02, 0, 0, 0.16));
    g.add(P(gCyl(0.1, 0.12, 1.25, 7), bone, 0.74, 2.12, 0.02, 0, 0, -0.16));
    g.add(P(gSph(0.5, 14, 12), bone, 0, 3.12, 0));
    g.add(P(gBox(0.52, 0.26, 0.4), bone, 0, 2.86, 0.12));
    g.add(P(gSph(0.14, 8, 8), M(0x050505, { basic: true }), -0.2, 3.16, 0.4));
    g.add(P(gSph(0.14, 8, 8), M(0x050505, { basic: true }), 0.2, 3.16, 0.4));
    g.add(P(gSph(0.07, 6, 6), eye, -0.2, 3.16, 0.5));
    g.add(P(gSph(0.07, 6, 6), eye, 0.2, 3.16, 0.5));

    const crown = new THREE.Group();
    crown.position.y = 3.55;
    crown.add(P(gTor(0.38, 0.07, 6, 16), gold, 0, 0, 0, Math.PI / 2, 0, 0));
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      crown.add(P(gCone(0.08, 0.32, 5), gold, Math.cos(a) * 0.36, 0.2, Math.sin(a) * 0.36));
    }
    g.add(crown);

    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(side * 0.55, 2.6, -0.3);
      wing.rotation.z = side * 0.3;
      for (let i = 0; i < 4; i++) {
        wing.add(P(gCyl(0.05, 0.08, 1.5 - i * 0.18, 5), boneDark, side * (0.4 + i * 0.22), 0.35 + i * 0.12, 0, 0, 0, side * -(0.9 + i * 0.16)));
      }
      const mem = P(gCone(0.9, 1.6, 3), M(0x1e1b3a, { rough: 0.95, side: THREE.DoubleSide }), side * 0.75, 0.25, -0.1, 0, 0, side * -1.0, false);
      mem.scale.set(1, 1, 0.12);
      wing.add(mem);
      g.add(wing);
      if (side === 1) anim.wingR = wing; else anim.wingL = wing;
    }

    const weapon = new THREE.Group();
    weapon.position.set(1.15, 1.7, 0.2);
    weapon.rotation.z = -0.25;
    weapon.add(P(gCyl(0.07, 0.09, 2.8, 7), M(0x3b2a1a, { rough: 0.9 }), 0, 0.9, 0));
    weapon.add(P(gTor(0.72, 0.08, 6, 16, Math.PI * 1.15), M(0xc7d6ee, { rough: 0.3, metal: 0.75 }), 0.55, 2.3, 0, 0, 0, Math.PI * 0.5));
    g.add(weapon);
    anim.weapon = weapon;

    const cape = P(gPlane(1.5, 2.3, 4, 6), M(0x2a1a3e, { rough: 0.92, side: THREE.DoubleSide }), 0, 2.2, -0.5, 0.16, 0, 0, false);
    g.add(cape);
    anim.cape = cape;
    g.userData = { type: 'boss', anim, height: 4.0 };
  } else if (t === 'weaver') {
    buildSpider(g, anim);
    g.scale.setScalar(2.0);
    const gold = M(0xfbbf24, { rough: 0.35, metal: 0.7 });
    const glow = M(0xe9d5ff, { basic: true });
    const crown = new THREE.Group();
    crown.position.set(0, 0.98, 0.62);
    crown.add(P(gTor(0.22, 0.04, 5, 12), gold, 0, 0, 0, Math.PI / 2, 0, 0));
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      crown.add(P(gCone(0.045, 0.18, 5), gold, Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2));
    }
    g.add(crown);
    g.add(P(gSph(0.34, 10, 8), M(0xc084fc, { rough: 0.25, emissive: 0xc084fc, emissiveIntensity: 0.9 }), 0, 0.82, -0.55));
    const orbs = new THREE.Group();
    orbs.position.set(0, 0.9, 0);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      orbs.add(P(gSph(0.09, 8, 6), glow, Math.cos(a) * 0.9, 0.25, Math.sin(a) * 0.9));
    }
    g.add(orbs);
    anim.orbit = orbs;
    g.userData = { type: 'boss', anim, height: 3.4 };
  } else if (t === 'colossus') {
    const iron = M(0x6b7280, { rough: 0.45, metal: 0.65 });
    const ironDark = M(0x374151, { rough: 0.5, metal: 0.6 });
    const brass = M(0xd4a437, { rough: 0.35, metal: 0.75 });
    const glow = M(0xffb347, { basic: true });
    g.add(P(gCyl(0.3, 0.38, 1.2, 8), ironDark, -0.45, 0.6, 0));
    g.add(P(gCyl(0.3, 0.38, 1.2, 8), ironDark, 0.45, 0.6, 0));
    g.add(P(gBox(0.5, 0.3, 0.7), iron, -0.45, 0.15, 0.12));
    g.add(P(gBox(0.5, 0.3, 0.7), iron, 0.45, 0.15, 0.12));
    g.add(P(gBox(1.3, 1.3, 0.95), iron, 0, 1.9, 0));
    g.add(P(gBox(1.0, 0.9, 0.2), ironDark, 0, 1.95, 0.5));
    g.add(P(gSph(0.24, 10, 8), glow, 0, 2.0, 0.62));
    g.add(P(gTor(0.34, 0.06, 6, 16), brass, 0, 2.0, 0.62));
    for (const side of [-1, 1]) {
      g.add(P(gBox(0.6, 0.55, 0.8), ironDark, side * 1.0, 2.6, 0));
      g.add(P(gCyl(0.18, 0.22, 0.6, 8), brass, side * 1.0, 2.75, 0.5, Math.PI / 2, 0, 0));
      g.add(P(gSph(0.12, 8, 6), glow, side * 1.0, 2.75, 0.82));
    }
    g.add(P(gCyl(0.22, 0.26, 1.2, 8), iron, -1.15, 1.8, 0.1, 0, 0, 0.14));
    g.add(P(gCyl(0.22, 0.26, 1.2, 8), iron, 1.15, 1.8, 0.1, 0, 0, -0.14));
    g.add(P(gBox(0.6, 0.5, 0.6), ironDark, -1.35, 1.05, 0.2));
    const hammer = new THREE.Group();
    hammer.position.set(1.35, 1.05, 0.2);
    hammer.add(P(gCyl(0.12, 0.14, 1.5, 7), brass, 0, -0.2, 0.25, 0.8, 0, 0));
    hammer.add(P(gBox(0.55, 0.4, 0.5), ironDark, 0, -0.72, 0.62));
    g.add(hammer);
    anim.weapon = hammer;
    g.add(P(gBox(0.62, 0.5, 0.55), iron, 0, 3.0, 0.05));
    g.add(P(gBox(0.5, 0.14, 0.08), glow, 0, 3.05, 0.34));
    g.add(P(gTor(0.42, 0.08, 6, 16), brass, 0, 3.35, 0, Math.PI / 2, 0, 0));
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      g.add(P(gCone(0.09, 0.3, 5), brass, Math.cos(a) * 0.4, 3.55, Math.sin(a) * 0.4));
    }
    g.userData = { type: 'boss', anim, height: 4.1 };
  } else {
    const plate = M(0x1f1420, { rough: 0.4, metal: 0.65 });
    const plate2 = M(0x4c1d24, { rough: 0.42, metal: 0.6 });
    const gold = M(0xfbbf24, { rough: 0.3, metal: 0.8 });
    const glow = M(0xff3b3b, { basic: true });
    const wingM = M(0x2a0a12, { rough: 0.9, side: THREE.DoubleSide });
    g.add(P(gCyl(0.24, 0.3, 1.15, 8), plate, -0.34, 0.58, 0));
    g.add(P(gCyl(0.24, 0.3, 1.15, 8), plate, 0.34, 0.58, 0));
    g.add(P(gCyl(0.58, 0.74, 0.5, 9), plate2, 0, 1.35, 0));
    g.add(P(gCyl(0.55, 0.65, 1.2, 9), plate, 0, 2.15, 0));
    g.add(P(gBox(0.75, 0.55, 0.2), plate2, 0, 2.3, 0.5));
    g.add(P(gBox(0.16, 0.42, 0.06), glow, 0, 2.3, 0.61));
    for (const side of [-1, 1]) {
      const pa = P(gSph(0.42, 10, 8), plate2, side * 0.86, 2.86, 0);
      pa.scale.set(1.15, 0.85, 1.0);
      g.add(pa);
      g.add(P(gCone(0.16, 0.5, 6), gold, side * 1.05, 3.2, 0, 0, 0, side * -0.55));
    }
    g.add(P(gCyl(0.17, 0.2, 1.15, 8), plate, -0.92, 2.1, 0.02, 0, 0, 0.14));
    g.add(P(gCyl(0.17, 0.2, 1.15, 8), plate, 0.92, 2.1, 0.02, 0, 0, -0.14));
    g.add(P(gCyl(0.34, 0.38, 0.55, 10), plate2, 0, 3.3, 0));
    g.add(P(G('helm3', () => new THREE.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), plate, 0, 3.42, 0));
    g.add(P(gBox(0.44, 0.07, 0.06), glow, 0, 3.34, 0.36));
    g.add(P(gBox(0.07, 0.22, 0.06), glow, 0, 3.24, 0.36));
    g.add(P(gCone(0.12, 0.8, 7), gold, -0.34, 3.95, 0, 0, 0, 0.55));
    g.add(P(gCone(0.12, 0.8, 7), gold, 0.34, 3.95, 0, 0, 0, -0.55));
    g.add(P(gTor(0.36, 0.06, 6, 16), gold, 0, 3.78, 0, Math.PI / 2, 0, 0));
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(side * 0.6, 2.75, -0.45);
      wing.rotation.z = side * 0.35;
      const mem = P(gCone(1.15, 2.2, 3), wingM, side * 0.95, 0.35, -0.1, 0, 0, side * -1.05, false);
      mem.scale.set(1, 1, 0.1);
      wing.add(mem);
      for (let i = 0; i < 3; i++) {
        wing.add(P(gCyl(0.05, 0.08, 1.6 - i * 0.25, 5), plate, side * (0.55 + i * 0.28), 0.42 + i * 0.1, 0, 0, 0, side * -(0.95 + i * 0.14)));
      }
      g.add(wing);
      if (side === 1) anim.wingR = wing; else anim.wingL = wing;
    }
    const sword = new THREE.Group();
    sword.position.set(1.12, 1.9, 0.18);
    sword.rotation.z = -0.24;
    sword.add(P(gBox(0.16, 2.4, 0.07), M(0x8b93a6, { rough: 0.3, metal: 0.78 }), 0, 1.3, 0));
    sword.add(P(gBox(0.66, 0.12, 0.12), gold, 0, 0.12, 0));
    sword.add(P(gCyl(0.07, 0.07, 0.45, 7), M(0x1a1010, { rough: 0.9 }), 0, -0.14, 0));
    g.add(sword);
    anim.weapon = sword;
    const cape = P(gPlane(1.4, 2.5, 4, 6), M(0x3b0a0a, { rough: 0.92, side: THREE.DoubleSide }), 0, 2.25, -0.62, 0.16, 0, 0, false);
    g.add(cape);
    anim.cape = cape;
    g.userData = { type: 'boss', anim, height: 4.6 };
  }
  return g;
}

export function createEnemyMesh(enemy) {
  if (enemy.boss) return createBossMesh(enemy);
  const g = new THREE.Group();
  const anim = {};
  let height = 2.0;
  switch (enemy.type) {
    case 'rat': buildRat(g, anim); height = 1.05; g.scale.setScalar(1.1); break;
    case 'skeleton': buildSkeleton(g, anim); height = 2.05; break;
    case 'goblin': buildGoblinRaider(g, anim); height = 1.8; g.scale.setScalar(1.05); break;
    case 'spider': buildSpider(g, anim); height = 1.25; g.scale.setScalar(1.15); break;
    case 'gargoyle': buildGargoyle(g, anim); height = 2.15; break;
    case 'mage': buildMage(g, anim); height = 2.1; break;
    case 'knight': buildKnight(g, anim); height = 2.3; break;
    case 'entity': buildEntity(g, anim); height = 2.5; break;
    default: buildSkeleton(g, anim);
  }
  const ring = new THREE.Mesh(
    G('enemyRing', () => new THREE.RingGeometry(0.44, 0.56, 24)),
    new THREE.MeshBasicMaterial({
      color: enemy.elite ? 0xfbbf24 : 0xf87171, transparent: true,
      opacity: enemy.elite ? 0.5 : 0.32, side: THREE.DoubleSide, depthWrite: false
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.035;
  g.add(ring);
  const scale = g.scale.x || 1;
  g.userData = { type: 'enemy', anim, height: height * scale, ring };
  return g;
}
