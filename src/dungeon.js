// 深渊行会 · 地牢舞台（五大主题：石墓 / 紫晶洞 / 苔藓遗迹 / 熔岩深渊 / 地面营地）
// 负责场景基底、主题切换、动态装饰、粒子与灯光；角色与战斗逻辑在 world.js。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {
  createStoneMaterial, createRuneMaterial, createPortalMaterial, createFlameMaterial,
  createLightShaftMaterial, createLavaMaterial, createWaterMaterial, createCrystalMaterial,
  createMistMaterial, createDustMaterial, createEmberMaterial, createSkyMaterial,
  createClothMaterial, getGlowSpriteMaterial
} from './shaders.js';

export const THEMES = {
  crypt: {
    name: '石墓回廊',
    bg: 0x060a14, fog: 0x081020, fogDensity: 0.022,
    floor: { color: 0x3a4866, color2: 0x232d47, grout: 0x0a1120, scale: 0.6, wet: 0.45, glowColor: 0x5cd6a0, glow: 0.35 },
    wall: { color: 0x2c3754, color2: 0x1a2338, grout: 0x080d18, scale: 0.5, wet: 0.22, glowColor: 0x5cd6a0, glow: 0.12 },
    arena: { color: 0x3d4a6a, color2: 0x27324c, grout: 0x151d32, scale: 0.7, wet: 0.5, glowColor: 0x5cd6a0, glow: 0.45 },
    accent: 0xffa64d, rune: 0x5cd6a0, crystal: 0x7fe7c8, crystalDeep: 0x1f6b5a, water: 0x3b82f6,
    ambient: 0x8ea8e8, ambientI: 0.85, hemiSky: 0x93b4ff, hemiGround: 0x1b2034, hemiI: 0.85,
    dir: 0xd6e4ff, dirI: 2.2,
    flameCore: 0xffd98a, flameEdge: 0xff6a1f,
    dust: 0xa8c4ff, dustOpacity: 0.34, mist: 0x6f8fd0, mistOpacity: 0.14,
    shaft: 0x9bd4ff, shaftOpacity: 0.22,
    sky: { top: 0x0a1226, bottom: 0x01030a, stars: 0.0, cloud: 0.55 },
    portal: [0x6ee7ff, 0x8b5cf6]
  },
  crystal: {
    name: '紫晶洞窟',
    bg: 0x0c0718, fog: 0x110a22, fogDensity: 0.02,
    floor: { color: 0x453a66, color2: 0x2c2447, grout: 0x0d081a, scale: 0.55, wet: 0.55, glowColor: 0xc084fc, glow: 0.32 },
    wall: { color: 0x3a2f5c, color2: 0x221a3a, grout: 0x0a0614, scale: 0.5, wet: 0.25, glowColor: 0xb388ff, glow: 0.18 },
    arena: { color: 0x4a3d72, color2: 0x2f254e, grout: 0x181030, scale: 0.7, wet: 0.6, glowColor: 0xd8b4fe, glow: 0.45 },
    accent: 0xc084fc, rune: 0xd8b4fe, crystal: 0xd8b4fe, crystalDeep: 0x5b21b6, water: 0x6366f1,
    ambient: 0x9d8fe0, ambientI: 0.8, hemiSky: 0xc4b5fd, hemiGround: 0x1a1430, hemiI: 0.8,
    dir: 0xdcd0ff, dirI: 2.0,
    flameCore: 0xe9d0ff, flameEdge: 0x9b5cff,
    dust: 0xd8b4fe, dustOpacity: 0.36, mist: 0x9b7fe0, mistOpacity: 0.17,
    shaft: 0xd8b4fe, shaftOpacity: 0.24,
    sky: { top: 0x140a2c, bottom: 0x04020a, stars: 0.35, cloud: 0.6 },
    portal: [0xd8b4fe, 0x38bdf8]
  },
  moss: {
    name: '苔藓遗迹',
    bg: 0x06120d, fog: 0x091a14, fogDensity: 0.022,
    floor: { color: 0x3a5045, color2: 0x22382f, grout: 0x0b1612, scale: 0.55, wet: 0.6, glowColor: 0x4ade80, glow: 0.28 },
    wall: { color: 0x2f443a, color2: 0x1c2f28, grout: 0x07110d, scale: 0.5, wet: 0.3, glowColor: 0x4ade80, glow: 0.12 },
    arena: { color: 0x3d5349, color2: 0x283c34, grout: 0x15241e, scale: 0.7, wet: 0.6, glowColor: 0x86efac, glow: 0.4 },
    accent: 0x86efac, rune: 0x5cd6a0, crystal: 0x9cf0b0, crystalDeep: 0x1f6b3a, water: 0x2dd4bf,
    ambient: 0x8fc8b0, ambientI: 0.85, hemiSky: 0xa7f3d0, hemiGround: 0x152a22, hemiI: 0.85,
    dir: 0xd8ffe8, dirI: 2.1,
    flameCore: 0xd8ffb0, flameEdge: 0x5ccf68,
    dust: 0x9df5b8, dustOpacity: 0.32, mist: 0x7fd6a8, mistOpacity: 0.17,
    shaft: 0xa7f3d0, shaftOpacity: 0.2,
    sky: { top: 0x0a1e18, bottom: 0x020806, stars: 0.0, cloud: 0.55 },
    portal: [0x7ef0c8, 0x3b82f6]
  },
  inferno: {
    name: '熔岩深渊',
    bg: 0x140705, fog: 0x1c0a07, fogDensity: 0.024,
    floor: { color: 0x4a2f2c, color2: 0x2e1d1c, grout: 0x120807, scale: 0.6, wet: 0.2, glowColor: 0xff6b2b, glow: 0.9 },
    wall: { color: 0x3a2320, color2: 0x231413, grout: 0x0e0605, scale: 0.5, wet: 0.1, glowColor: 0xff5a1f, glow: 0.45 },
    arena: { color: 0x4a2f2a, color2: 0x2f1d1a, grout: 0x1f0d0b, scale: 0.7, wet: 0.25, glowColor: 0xffb04d, glow: 0.7 },
    accent: 0xff7a3d, rune: 0xffb04d, crystal: 0xff9a5c, crystalDeep: 0x7a1f0a, water: 0xff5a1f,
    ambient: 0xd89a86, ambientI: 0.8, hemiSky: 0xffb08a, hemiGround: 0x2a1210, hemiI: 0.8,
    dir: 0xffd2b8, dirI: 2.0,
    flameCore: 0xffd98a, flameEdge: 0xff4a1a,
    dust: 0xffb27a, dustOpacity: 0.3, mist: 0xff7a4d, mistOpacity: 0.13,
    shaft: 0xffb27a, shaftOpacity: 0.16,
    sky: { top: 0x2a0d08, bottom: 0x080202, stars: 0.0, cloud: 0.7 },
    portal: [0xffb347, 0xff3b3b]
  },
  surface: {
    name: '深渊入口营地',
    bg: 0x081828, fog: 0x0a1c30, fogDensity: 0.012,
    floor: { color: 0x355e4a, color2: 0x1c3529, grout: 0x12251c, scale: 0.55, wet: 0.5, glowColor: 0x000000, glow: 0 },
    wall: { color: 0x2c3a4a, color2: 0x1a2432, grout: 0x0a1018, scale: 0.5, wet: 0.2, glowColor: 0x000000, glow: 0 },
    arena: { color: 0x4a5464, color2: 0x323b48, grout: 0x1e2632, scale: 0.7, wet: 0.35, glowColor: 0x000000, glow: 0 },
    accent: 0xffb86b, rune: 0x7ee0ff, crystal: 0x9cf0d8, crystalDeep: 0x1f6b5a, water: 0x38bdf8,
    ambient: 0x9fb8e0, ambientI: 0.95, hemiSky: 0xa8c8ff, hemiGround: 0x203020, hemiI: 0.95,
    dir: 0xdce8ff, dirI: 2.3,
    flameCore: 0xffd98a, flameEdge: 0xff7a2f,
    dust: 0xffe6a8, dustOpacity: 0.3, mist: 0x8fb8d8, mistOpacity: 0.06,
    shaft: 0xa8d8ff, shaftOpacity: 0.1,
    sky: { top: 0x0a1c3a, bottom: 0x16324a, stars: 1.0, cloud: 0.25 },
    portal: [0x7ee0ff, 0x8b5cf6]
  }
};

function mesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = shadow;
  return m;
}

export class DungeonStage {
  constructor(scene, quality = 'high') {
    this.scene = scene;
    this.quality = quality;
    this.key = null;
    this.time = 0;
    this.animated = [];      // 带 uTime 的材质
    this.billboards = [];    // 火焰等需要面向相机的平面
    this.floaters = [];      // 上下浮动的物体
    this.spinners = [];      // 持续旋转的物体
    this.portalVisible = false;
    this.throneVisible = false;
    this.runePulse = 0;
    this.decor = {};
    this.pointLights = [];
    this.themeMats = {};
    this._buildMaterials();
    this._buildBase();
    this._buildPortalAndThrone();
    this._buildThemes();
  }

  _track(mat) { if (mat) this.animated.push(mat); return mat; }

  _buildMaterials() {
    const std = (color, rough = 0.85, metal = 0.1, extra = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
    this.mats = {
      iron: std(0x2b2f3a, 0.45, 0.7),
      wood: std(0x4a3524, 0.88, 0.05),
      bone: std(0xd8dde6, 0.72, 0.05),
      boneDark: std(0x9aa3b2, 0.8, 0.05),
      stoneDark: std(0x1c2438, 0.92, 0.04),
      gold: std(0xd4a437, 0.38, 0.7),
      black: new THREE.MeshBasicMaterial({ color: 0x050508 }),
      clothRed: std(0x7f1d1d, 0.92, 0.02, { side: THREE.DoubleSide }),
      clothBlue: std(0x1e3a8a, 0.92, 0.02, { side: THREE.DoubleSide }),
      moss: std(0x3f6b4a, 0.95, 0.02),
      obsidian: std(0x16121e, 0.25, 0.55),
      canvas: std(0x8a7a5a, 0.95, 0.02, { side: THREE.DoubleSide }),
      pine: std(0x1f4a36, 0.95, 0.02),
      mountain: std(0x14243a, 0.98, 0.0),
      leaf: std(0x3f8f5a, 0.9, 0.02, { side: THREE.DoubleSide })
    };
  }

  // ==================== 通用基底 ====================
  _buildBase() {
    const q = this.quality;

    // 天空穹顶
    this.skyMat = this._track(createSkyMaterial());
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 16), this.skyMat);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);

    // 石材（程序化石砖 / 鹅卵石 / 草地）
    this.floorMat = this._track(createStoneMaterial({ ...THEMES.crypt.floor }));
    this.wallMat = this._track(createStoneMaterial({ ...THEMES.crypt.wall }));
    this.arenaMat = this._track(createStoneMaterial({ ...THEMES.crypt.arena, pattern: 'cobble' }));
    this.grassMat = this._track(createStoneMaterial({ ...THEMES.surface.floor, pattern: 'grass' }));
    this.surfaceArenaMat = this._track(createStoneMaterial({ ...THEMES.surface.arena, pattern: 'cobble' }));

    // 地面
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 28), this.floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // 中央竞技石台
    this.arena = new THREE.Mesh(new THREE.CircleGeometry(4.8, 56), this.arenaMat);
    this.arena.rotation.x = -Math.PI / 2;
    this.arena.position.y = 0.018;
    this.arena.receiveShadow = true;
    this.scene.add(this.arena);

    // 法阵
    this.runeMat = this._track(createRuneMaterial());
    this.rune = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 9.4), this.runeMat);
    this.rune.rotation.x = -Math.PI / 2;
    this.rune.position.y = 0.045;
    this.scene.add(this.rune);

    // 围墙（地面主题隐藏）
    this.wallsGroup = new THREE.Group();
    this.scene.add(this.wallsGroup);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1c2438, roughness: 0.9 });
    for (const z of [-12.3, 12.3]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(35, 6.6, 1.3), this.wallMat);
      w.position.set(0, 3.3, z);
      w.receiveShadow = true;
      this.wallsGroup.add(w);
      const cap = mesh(new THREE.BoxGeometry(35.4, 0.4, 1.8), capMat, 0, 6.7, z, 0, 0, 0, false);
      this.wallsGroup.add(cap);
    }
    for (const x of [-17.3, 17.3]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.6, 27.2), this.wallMat);
      w.position.set(x, 3.3, 0);
      w.receiveShadow = true;
      this.wallsGroup.add(w);
      const cap = mesh(new THREE.BoxGeometry(1.8, 0.4, 27.6), capMat, x, 6.7, 0, 0, 0, 0, false);
      this.wallsGroup.add(cap);
    }

    // 壁柱（实例化）
    const pilGeo = new THREE.BoxGeometry(1.0, 6.6, 1.15);
    const pil = new THREE.InstancedMesh(pilGeo, this.wallMat, 16);
    const dummy = new THREE.Object3D();
    let pi = 0;
    for (let i = 0; i < 8; i++) {
      const x = -14.7 + i * 4.2;
      for (const z of [-11.75, 11.75]) {
        dummy.position.set(x, 3.3, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pil.setMatrixAt(pi++, dummy.matrix);
      }
    }
    pil.castShadow = false;
    pil.receiveShadow = true;
    this.wallsGroup.add(pil);

    // 四角巨柱
    for (const [x, z] of [[-12.2, -8.2], [12.2, -8.2], [-12.2, 8.2], [12.2, 8.2]]) {
      const col = new THREE.Group();
      col.position.set(x, 0, z);
      col.add(mesh(new THREE.BoxGeometry(1.9, 0.55, 1.9), this.mats.stoneDark, 0, 0.27, 0));
      col.add(mesh(new THREE.CylinderGeometry(0.62, 0.78, 6.4, 10), this.wallMat, 0, 3.2, 0));
      col.add(mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), this.mats.stoneDark, 0, 6.2, 0));
      this.wallsGroup.add(col);
    }

    // 后墙中央拱门
    const arch = new THREE.Group();
    arch.position.set(0, 0, -11.55);
    arch.add(mesh(new THREE.BoxGeometry(0.95, 4.4, 1.1), this.mats.stoneDark, -2.3, 2.2, 0));
    arch.add(mesh(new THREE.BoxGeometry(0.95, 4.4, 1.1), this.mats.stoneDark, 2.3, 2.2, 0));
    arch.add(mesh(new THREE.TorusGeometry(2.3, 0.42, 8, 24, Math.PI), this.mats.stoneDark, 0, 4.3, 0));
    arch.add(mesh(new THREE.PlaneGeometry(4.0, 4.6), this.mats.black, 0, 2.3, 0.35, 0, 0, 0, false));
    this.wallsGroup.add(arch);

    // 边缘碎石（实例化）
    const rockGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const rocks = new THREE.InstancedMesh(rockGeo, this.floorMat, 34);
    for (let i = 0; i < 34; i++) {
      let x, z;
      do { x = (Math.random() - 0.5) * 30; z = (Math.random() - 0.5) * 22; } while (Math.abs(x) < 6.5 && Math.abs(z) < 4.5);
      const s = 0.5 + Math.random() * 1.1;
      dummy.position.set(x, 0.1 * s, z);
      dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      dummy.scale.set(s, s * 0.7, s);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.castShadow = false;
    rocks.receiveShadow = true;
    this.scene.add(rocks);
    this.rocks = rocks;

    // 尘埃粒子
    const dn = q === 'low' ? 320 : 720;
    const dpos = new Float32Array(dn * 3);
    const dphase = new Float32Array(dn);
    const dsize = new Float32Array(dn);
    for (let i = 0; i < dn; i++) {
      dpos[i * 3] = (Math.random() - 0.5) * 32;
      dpos[i * 3 + 1] = 0.3 + Math.random() * 9;
      dpos[i * 3 + 2] = (Math.random() - 0.5) * 24;
      dphase[i] = Math.random();
      dsize[i] = 0.5 + Math.random() * 1.3;
    }
    const dgeo = new THREE.BufferGeometry();
    dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
    dgeo.setAttribute('aPhase', new THREE.BufferAttribute(dphase, 1));
    dgeo.setAttribute('aSize', new THREE.BufferAttribute(dsize, 1));
    this.dustMat = this._track(createDustMaterial());
    this.dust = new THREE.Points(dgeo, this.dustMat);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);

    // 地面薄雾
    this.mistMat = this._track(createMistMaterial());
    this.mistGroup = new THREE.Group();
    for (const [x, y, z, w, d, ry] of [[0, 0.55, 0, 18, 10, 0], [3, 0.95, -2, 14, 8, 0.5]]) {
      const m = mesh(new THREE.PlaneGeometry(w, d), this.mistMat, x, y, z, -Math.PI / 2, 0, ry, false);
      this.mistGroup.add(m);
    }
    this.scene.add(this.mistGroup);

    // 光柱（十字交叉面片）
    this.shaftMat = this._track(createLightShaftMaterial());
    this.shaftGroup = new THREE.Group();
    for (const [x, z, w, h, rz] of [[-7.5, -6.5, 3.2, 8.5, 0.18], [7.5, -4.5, 2.6, 8.5, -0.14]]) {
      for (const ry of [0, Math.PI / 2]) {
        const p = mesh(new THREE.PlaneGeometry(w, h), this.shaftMat, x, h / 2 + 0.2, z, 0, ry, rz, false);
        this.shaftGroup.add(p);
      }
    }
    this.scene.add(this.shaftGroup);

    // 灯光
    this.ambient = new THREE.AmbientLight(0x8ea8e8, 0.5);
    this.scene.add(this.ambient);
    this.hemi = new THREE.HemisphereLight(0x93b4ff, 0x1b2034, 0.55);
    this.scene.add(this.hemi);
    this.dir = new THREE.DirectionalLight(0xd6e4ff, 1.35);
    this.dir.position.set(9, 19, 12);
    this.dir.castShadow = true;
    this.dir.shadow.mapSize.set(q === 'low' ? 1024 : 2048, q === 'low' ? 1024 : 2048);
    this.dir.shadow.camera.left = -16;
    this.dir.shadow.camera.right = 16;
    this.dir.shadow.camera.top = 14;
    this.dir.shadow.camera.bottom = -14;
    this.dir.shadow.camera.near = 1;
    this.dir.shadow.camera.far = 55;
    this.dir.shadow.bias = -0.0006;
    this.scene.add(this.dir);
    this.scene.add(this.dir.target);

    // 主题点光（固定 4 盏，随主题改色）
    const lightPos = [[-8.5, 2.5, 6.8], [8.5, 2.5, 6.8], [-8.2, 3.0, -8.6], [8.2, 3.0, -8.6]];
    for (const [x, y, z] of lightPos) {
      const l = new THREE.PointLight(0xffa64d, 1.1, 17, 2);
      l.position.set(x, y, z);
      this.scene.add(l);
      this.pointLights.push(l);
    }
  }

  // ==================== 传送门与王座（通用） ====================
  _buildPortalAndThrone() {
    // 传送门
    const pg = new THREE.Group();
    pg.position.set(-8.6, 0, -10.3);
    pg.add(mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.35, 18), this.mats.stoneDark, 0, 0.17, 0));
    pg.add(mesh(new THREE.TorusGeometry(1.58, 0.17, 8, 36), this.mats.iron, 0, 2.35, 0));
    pg.add(mesh(new THREE.TorusGeometry(1.24, 0.055, 6, 32), this.mats.gold, 0, 2.35, 0.02));
    for (const side of [-1, 1]) {
      pg.add(mesh(new THREE.CylinderGeometry(0.18, 0.26, 3.9, 7), this.mats.stoneDark, side * 1.95, 1.95, 0));
      pg.add(mesh(new THREE.ConeGeometry(0.22, 0.5, 6), this.mats.gold, side * 1.95, 4.15, 0));
    }
    this.portalMat = this._track(createPortalMaterial());
    const swirl = mesh(new THREE.CircleGeometry(1.45, 40), this.portalMat, 0, 2.35, 0.03, 0, 0, 0, false);
    pg.add(swirl);
    this.portalGlow = new THREE.Sprite(getGlowSpriteMaterial(0x6ee7ff, 0.42));
    this.portalGlow.position.set(0, 2.35, 0.3);
    this.portalGlow.scale.set(5.5, 5.5, 1);
    pg.add(this.portalGlow);
    this.portalGroup = pg;
    this.portalGroup.visible = false;
    this.scene.add(pg);

    // Boss 王座
    const tg = new THREE.Group();
    tg.position.set(0, 0, -10.4);
    for (let i = 0; i < 3; i++) {
      tg.add(mesh(new THREE.BoxGeometry(4.6 - i * 0.7, 0.24, 2.4 - i * 0.45), this.mats.stoneDark, 0, 0.12 + i * 0.24, 0.3 + i * 0.2));
    }
    tg.add(mesh(new THREE.BoxGeometry(2.0, 2.5, 1.3), this.mats.stoneDark, 0, 1.95, 0));
    tg.add(mesh(new THREE.BoxGeometry(2.0, 2.8, 0.36), this.mats.stoneDark, 0, 2.75, -0.55));
    tg.add(mesh(new THREE.BoxGeometry(1.6, 0.24, 1.1), this.mats.clothRed, 0, 3.24, 0.02));
    tg.add(mesh(new THREE.BoxGeometry(1.6, 2.1, 0.16), this.mats.clothRed, 0, 2.55, -0.34));
    for (const side of [-1, 1]) {
      tg.add(mesh(new THREE.BoxGeometry(0.34, 1.2, 1.3), this.mats.stoneDark, side * 1.16, 2.0, 0.02));
      tg.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), this.mats.bone, side * 1.36, 3.42, -0.55));
      tg.add(mesh(new THREE.ConeGeometry(0.09, 0.4, 5), this.mats.bone, side * 1.48, 3.7, -0.55, 0, 0, side * -0.5));
      tg.add(mesh(new THREE.ConeGeometry(0.09, 0.4, 5), this.mats.bone, side * 1.24, 3.7, -0.55, 0, 0, side * 0.5));
    }
    this.throneGroup = tg;
    this.throneGroup.visible = false;
    this.scene.add(tg);
  }

  // ==================== 装饰工具 ====================
  _addFlame(parent, x, y, z, scale, matOuter, matInner) {
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.15), matOuter);
    outer.position.set(x, y + 0.52 * scale, z);
    outer.scale.setScalar(scale);
    parent.add(outer);
    this.billboards.push(outer);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.72), matInner);
    inner.position.set(x, y + 0.4 * scale, z + 0.012);
    inner.scale.setScalar(scale);
    parent.add(inner);
    this.billboards.push(inner);
  }

  _addGlow(parent, x, y, z, color, scale, opacity = 0.6) {
    const s = new THREE.Sprite(getGlowSpriteMaterial(color, opacity));
    s.position.set(x, y, z);
    s.scale.set(scale, scale, 1);
    parent.add(s);
    return s;
  }

  _addTorch(parent, x, y, z, flameOuter, flameInner, accent) {
    parent.add(mesh(new THREE.BoxGeometry(0.22, 0.52, 0.22), this.mats.iron, x, y - 0.32, z));
    parent.add(mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.38, 6), this.mats.wood, x, y, z));
    this._addFlame(parent, x, y + 0.2, z, 0.85, flameOuter, flameInner);
    this._addGlow(parent, x, y + 0.45, z, accent, 2.2, 0.55);
  }

  _addBones(parent, x, z, s = 1, ry = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    g.add(mesh(new THREE.SphereGeometry(0.22 * s, 10, 8), this.mats.bone, 0, 0.2 * s, 0));
    g.add(mesh(new THREE.BoxGeometry(0.2 * s, 0.12 * s, 0.18 * s), this.mats.bone, 0, 0.08 * s, 0.08 * s));
    g.add(mesh(new THREE.SphereGeometry(0.055 * s, 6, 6), this.mats.black, -0.075 * s, 0.22 * s, 0.17 * s, 0, 0, 0, false));
    g.add(mesh(new THREE.SphereGeometry(0.055 * s, 6, 6), this.mats.black, 0.075 * s, 0.22 * s, 0.17 * s, 0, 0, 0, false));
    g.add(mesh(new THREE.CylinderGeometry(0.03 * s, 0.035 * s, 0.62 * s, 5), this.mats.bone, 0.32 * s, 0.06 * s, 0.1 * s, 0, 0, 1.4, false));
    g.add(mesh(new THREE.CylinderGeometry(0.03 * s, 0.035 * s, 0.5 * s, 5), this.mats.bone, -0.26 * s, 0.05 * s, -0.12 * s, 1.3, 0, 0.3, false));
    parent.add(g);
    return g;
  }

  _makeWeb(radius = 3, spokes = 8) {
    const pts = [];
    for (let i = 0; i < spokes; i++) {
      const a = i / spokes * Math.PI * 2;
      const a2 = (i + 1) / spokes * Math.PI * 2;
      pts.push(0, 0, 0, Math.cos(a) * radius, Math.sin(a) * radius, 0);
      for (let r = 0.32; r <= 1.0; r += 0.32) {
        const rr = r * radius;
        pts.push(Math.cos(a) * rr, Math.sin(a) * rr, 0, Math.cos(a2) * rr, Math.sin(a2) * rr, 0);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: 0.3 }));
  }

  _addCrystal(parent, x, z, h, r, mat, tilt = 0, ry = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.set(tilt, ry, tilt * 0.6);
    grp.add(mesh(new THREE.CylinderGeometry(r * 0.72, r, h, 6), mat, 0, h / 2, 0));
    grp.add(mesh(new THREE.ConeGeometry(r * 0.72, h * 0.34, 6), mat, 0, h + h * 0.17, 0));
    parent.add(grp);
    return grp;
  }

  _addMushroom(parent, x, z, s, mat) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.add(mesh(new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 0.45 * s, 6), this.mats.bone, 0, 0.22 * s, 0));
    grp.add(mesh(new THREE.SphereGeometry(0.3 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mat, 0, 0.48 * s, 0));
    parent.add(grp);
    this._addGlow(parent, x, 0.5 * s, z, 0x86efac, 1.3 * s, 0.22);
  }

  // ==================== 石墓回廊 ====================
  _buildCrypt() {
    const g = new THREE.Group();
    const t = THEMES.crypt;
    const iron = this.mats.iron;
    const flameOuter = this._track(createFlameMaterial({ core: t.flameCore, edge: t.flameEdge, intensity: 0.85 }));
    const flameInner = this._track(createFlameMaterial({ core: 0xffe2a0, edge: t.flameCore, intensity: 0.9 }));

    // 火把
    for (const [x, y, z] of [
      [-9, 2.7, -11.45], [-3, 2.7, -11.45], [3, 2.7, -11.45], [9, 2.7, -11.45],
      [-16.45, 2.7, -5], [-16.45, 2.7, 5], [16.45, 2.7, -5], [16.45, 2.7, 5]
    ]) this._addTorch(g, x, y, z, flameOuter, flameInner, t.accent);

    // 火盆
    for (const x of [-8.5, 8.5]) {
      g.add(mesh(new THREE.CylinderGeometry(0.38, 0.55, 1.1, 8), this.mats.stoneDark, x, 0.55, 6.8));
      g.add(mesh(new THREE.CylinderGeometry(0.72, 0.48, 0.34, 10), iron, x, 1.22, 6.8));
      this._addFlame(g, x, 1.55, 6.8, 1.5, flameOuter, flameInner);
      this._addGlow(g, x, 1.75, 6.8, t.accent, 3.0, 0.4);
    }

    // 石棺
    for (const [x, z, ry] of [[-12.6, -8.4, 0.35], [12.6, -8.4, -0.35]]) {
      const s = new THREE.Group();
      s.position.set(x, 0, z);
      s.rotation.y = ry;
      s.add(mesh(new THREE.BoxGeometry(1.3, 0.85, 2.5), this.mats.stoneDark, 0, 0.42, 0));
      s.add(mesh(new THREE.BoxGeometry(1.52, 0.2, 2.72), this.mats.stoneDark, 0, 0.95, 0));
      s.add(mesh(new THREE.BoxGeometry(0.5, 0.14, 1.5), this.mats.stoneDark, 0, 1.1, 0));
      s.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 0.95), this.mats.gold, 0, 1.16, 0, 0, 0, 0, false));
      s.add(mesh(new THREE.BoxGeometry(0.62, 0.16, 0.16), this.mats.gold, 0, 1.16, 0, 0, 0, 0, false));
      g.add(s);
    }

    // 骸骨堆
    this._addBones(g, -7.2, -9.2, 1.1, 0.4);
    this._addBones(g, 7.6, 8.6, 1.0, 2.1);
    this._addBones(g, -13.2, 3.8, 0.9, 4.2);

    // 断柱
    for (const [x, z, ry] of [[-9.6, 5.4, 0.3], [9.6, -6.6, -0.4]]) {
      const b = new THREE.Group();
      b.position.set(x, 0, z);
      b.rotation.y = ry;
      b.add(mesh(new THREE.BoxGeometry(1.5, 0.4, 1.5), this.mats.stoneDark, 0, 0.2, 0));
      b.add(mesh(new THREE.CylinderGeometry(0.5, 0.55, 1.5, 10), this.mats.stoneDark, 0, 1.1, 0));
      b.add(mesh(new THREE.CylinderGeometry(0.45, 0.5, 1.5, 10), this.mats.stoneDark, 1.7, 0.28, 0.7, Math.PI / 2, 0, 0.2));
      g.add(b);
    }

    // 吊笼铁链
    for (const [x, z] of [[-12.6, -3], [12.6, 3]]) {
      const cage = new THREE.Group();
      cage.position.set(x, 0, z);
      for (let i = 0; i < 8; i++) {
        cage.add(mesh(new THREE.TorusGeometry(0.12, 0.035, 5, 10), iron, 0, 7.6 - i * 0.34, 0, i % 2 ? Math.PI / 2 : 0, 0, 0, false));
      }
      cage.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 12), iron, 0, 4.85, 0));
      cage.add(mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.1, 12), iron, 0, 3.2, 0));
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        cage.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.62, 5), iron, Math.cos(a) * 0.62, 4.02, Math.sin(a) * 0.62, 0, 0, 0, false));
      }
      cage.add(mesh(new THREE.SphereGeometry(0.18, 8, 6), this.mats.bone, 0, 3.56, 0, 0, 0, 0, false));
      g.add(cage);
    }

    // 蛛网
    const w1 = this._makeWeb(3.2, 9);
    w1.position.set(-16.2, 5.0, -11.2);
    w1.rotation.set(0, 0.75, 0.2);
    g.add(w1);
    const w2 = this._makeWeb(2.6, 8);
    w2.position.set(16.2, 5.2, 11.2);
    w2.rotation.set(0, -2.4, -0.2);
    g.add(w2);

    // 墙面旗帜
    const bannerMat = this._track(createClothMaterial({ color: '#1e3a8a', accent: '#fbbf24', base: '#0b1226', emblem: 'blade' }));
    for (const x of [-6.4, 6.4]) {
      g.add(mesh(new THREE.PlaneGeometry(1.5, 2.8, 6, 10), bannerMat, x, 4.5, -11.45, 0, 0, 0, false));
    }

    // 蜡烛
    for (const [x, z, n] of [[-11.2, -7.2, 4], [11.2, -7.2, 4], [-7.2, 7.6, 3], [7.2, 7.6, 3]]) {
      for (let i = 0; i < n; i++) {
        const cx = x + (Math.random() - 0.5) * 0.9;
        const cz = z + (Math.random() - 0.5) * 0.9;
        const h = 0.18 + Math.random() * 0.22;
        g.add(mesh(new THREE.CylinderGeometry(0.045, 0.055, h, 6), this.mats.bone, cx, h / 2, cz, 0, 0, 0, false));
        this._addGlow(g, cx, h + 0.08, cz, 0xffc66b, 0.7, 0.8);
      }
    }

    // 王座层骸骨装饰
    this._addBones(g, -3.4, -9.6, 0.8, 0.8);
    this._addBones(g, 3.4, -9.6, 0.8, 2.6);
    return g;
  }

  // ==================== 紫晶洞窟 ====================
  _buildCrystal() {
    const g = new THREE.Group();
    const t = THEMES.crystal;
    const crystalMat = this._track(createCrystalMaterial({ color: t.crystal, colorDeep: t.crystalDeep }));
    const crystalDim = this._track(createCrystalMaterial({ color: 0x8b5cf6, colorDeep: 0x2e1065, opacity: 0.88 }));

    // 水晶簇
    const clusters = [[-12.5, -7.2, 1.2], [11.8, -7.6, 1.1], [-12.8, 5.2, 1.0], [12.4, 5.8, 1.15]];
    for (const [cx, cz, sc] of clusters) {
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + Math.random();
        const r = 0.35 + Math.random() * 0.55;
        const h = (1.0 + Math.random() * 1.8) * sc;
        const rr = 0.14 + Math.random() * 0.12;
        this._addCrystal(g, cx + Math.cos(a) * r, cz + Math.sin(a) * r, h, rr, i % 3 === 0 ? crystalDim : crystalMat, (Math.random() - 0.5) * 0.5, Math.random() * 3);
      }
      this._addCrystal(g, cx, cz, 2.6 * sc, 0.3, crystalMat, 0.05, 0.4);
      this._addGlow(g, cx, 1.4 * sc, cz, 0xc084fc, 4.0 * sc, 0.3);
    }

    // 高大水晶柱（四角）
    for (const [x, z, h] of [[-10.2, -8.2, 3.7], [10.2, -8.2, 4.1], [-10.2, 8.2, 3.4], [10.2, 8.2, 3.8]]) {
      this._addCrystal(g, x, z, h, 0.42, crystalMat, 0.04, Math.random() * 3);
      this._addGlow(g, x, h * 0.6, z, 0xd8b4fe, 3.4, 0.24);
    }

    // 镜面水洼
    const waterMat = this._track(createWaterMaterial({ color: t.water, opacity: 0.52 }));
    for (const [x, z, r] of [[-8.4, 5.6, 2.4], [8.6, -5.6, 2.7], [-9.4, -8.2, 2.1]]) {
      g.add(mesh(new THREE.CircleGeometry(r, 28), waterMat, x, 0.055, z, -Math.PI / 2, 0, 0, false));
    }

    // 钟乳石
    for (const [x, z, h] of [[-6.5, -9.5, 2.4], [6.8, -9.2, 2.0], [-13.5, -1.5, 2.8], [13.5, 1.5, 2.5], [-4.5, 9.5, 1.8], [4.8, 9.8, 2.1], [14.5, -8.5, 1.6], [-14.5, 8.5, 1.9]]) {
      const c = mesh(new THREE.ConeGeometry(0.42, h, 6), crystalDim, x, 8.4 - h / 2, z, Math.PI, 0, 0, false);
      g.add(c);
    }

    // 浮空碎石
    for (let i = 0; i < 10; i++) {
      let x, z;
      do { x = (Math.random() - 0.5) * 27; z = (Math.random() - 0.5) * 19; } while (Math.abs(x) < 7 && Math.abs(z) < 5);
      const m = mesh(new THREE.DodecahedronGeometry(0.22 + Math.random() * 0.32, 0), this.mats.stoneDark, x, 1.7 + Math.random() * 2.6, z, 0, 0, 0, false);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      g.add(m);
      this.floaters.push({ obj: m, baseY: m.position.y, amp: 0.22 + Math.random() * 0.28, speed: 0.5 + Math.random() * 0.6, phase: Math.random() * 6, spin: 0.15 + Math.random() * 0.25 });
    }

    // 浮空符文碎片
    for (let i = 0; i < 3; i++) {
      const m = mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat, 0, 5.2 + i * 0.5, 0, 0, 0, 0, false);
      const holder = new THREE.Group();
      holder.position.set(0, 0, 0);
      holder.add(m);
      m.position.set(5.5 + i * 0.6, 0, 0);
      holder.rotation.y = i * 2.1;
      g.add(holder);
      this.spinners.push({ obj: holder, speed: 0.22 + i * 0.07, axis: 'y' });
      this._addGlow(holder, 5.5 + i * 0.6, 5.2 + i * 0.5, 0, 0xe9d5ff, 1.6, 0.5);
    }

    // 发光晶灯（悬浮于两侧）
    for (const [x, z] of [[-9.2, 1.8], [9.2, -1.8]]) {
      this._addCrystal(g, x, z, 2.2, 0.3, crystalMat, 0, 0);
      this._addGlow(g, x, 2.6, z, 0xe9d5ff, 2.8, 0.32);
    }
    return g;
  }

  // ==================== 苔藓遗迹 ====================
  _buildMoss() {
    const g = new THREE.Group();
    const t = THEMES.moss;
    const glowMat = this._track(createCrystalMaterial({ color: 0x9cf0b0, colorDeep: 0x1f6b3a }));
    const waterMat = this._track(createWaterMaterial({ color: t.water, opacity: 0.5 }));

    // 发光蘑菇
    for (const [cx, cz, n] of [[-8.6, -9.2, 5], [8.8, 8.4, 5], [-12.4, 3.2, 4], [12.6, -3.4, 4]]) {
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + Math.random();
        const r = 0.3 + Math.random() * 0.7;
        this._addMushroom(g, cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.7 + Math.random() * 0.8, glowMat);
      }
    }

    // 水洼
    for (const [x, z, r] of [[-8.8, 5.6, 2.6], [8.6, -5.8, 2.4], [9.4, 5.2, 1.9]]) {
      g.add(mesh(new THREE.CircleGeometry(r, 28), waterMat, x, 0.055, z, -Math.PI / 2, 0, 0, false));
    }

    // 树根
    const rootCurves = [
      [[-16.8, 0.2, -6], [-14.5, 0.12, -4.8], [-12.2, 0.1, -3.6], [-10.6, 0.06, -1.8]],
      [[16.8, 0.2, 5], [14.6, 0.12, 4.2], [12.6, 0.1, 3.4], [11.2, 0.06, 1.6]],
      [[-5, 0.15, -11.8], [-4.4, 0.1, -9.8], [-3.2, 0.08, -8.2], [-2.2, 0.05, -6.6]]
    ];
    for (const pts of rootCurves) {
      const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.22, 6, false), this.mats.wood);
      tube.castShadow = true;
      g.add(tube);
    }

    // 藤蔓（从墙顶垂落）
    for (const [x, z, len] of [[-14.5, -11.2, 4.2], [-10.8, -11.2, 3.0], [11.2, -11.2, 3.8], [15.2, -11.2, 2.8], [-16.8, -2.5, 3.4], [16.8, 2.5, 3.0]]) {
      const pts = [];
      for (let i = 0; i <= 5; i++) {
        pts.push(new THREE.Vector3(x + Math.sin(i * 1.3 + x) * 0.35, 6.6 - i * (len / 5), z + Math.cos(i * 1.1) * 0.2));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const vine = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.05, 5, false), this.mats.moss);
      g.add(vine);
      for (let i = 0; i < 4; i++) {
        const p = curve.getPoint(0.2 + i * 0.2);
        const leaf = mesh(new THREE.ConeGeometry(0.12, 0.3, 4), this.mats.leaf, p.x + (i % 2 ? 0.12 : -0.12), p.y, p.z, 0, 0, i % 2 ? 0.9 : -0.9, false);
        g.add(leaf);
      }
    }

    // 苔藓石像
    for (const [x, z, ry] of [[-10.4, 6.2, 0.6], [10.4, -6.6, -0.5]]) {
      const st = new THREE.Group();
      st.position.set(x, 0, z);
      st.rotation.y = ry;
      st.add(mesh(new THREE.BoxGeometry(1.5, 0.8, 1.5), this.mats.stoneDark, 0, 0.4, 0));
      st.add(mesh(new THREE.CylinderGeometry(0.38, 0.5, 1.9, 8), this.mats.stoneDark, 0, 1.75, 0));
      st.add(mesh(new THREE.SphereGeometry(0.32, 10, 8), this.mats.stoneDark, 0, 2.95, 0));
      st.add(mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), this.mats.stoneDark, 0.55, 2.0, 0.1, 0, 0, -0.12));
      st.add(mesh(new THREE.BoxGeometry(0.42, 0.7, 0.1), this.mats.stoneDark, -0.5, 1.9, 0.2));
      // 苔藓
      st.add(mesh(new THREE.SphereGeometry(0.36, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), this.mats.moss, 0, 3.05, 0));
      st.add(mesh(new THREE.SphereGeometry(0.52, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), this.mats.moss, 0, 1.0, 0));
      g.add(st);
    }

    // 断拱门
    const brokenArch = new THREE.Group();
    brokenArch.position.set(7.2, 0, -9.4);
    brokenArch.rotation.y = -0.35;
    brokenArch.add(mesh(new THREE.BoxGeometry(0.9, 3.8, 0.9), this.mats.stoneDark, -1.8, 1.9, 0));
    brokenArch.add(mesh(new THREE.BoxGeometry(0.9, 2.2, 0.9), this.mats.stoneDark, 1.8, 1.1, 0));
    brokenArch.add(mesh(new THREE.TorusGeometry(1.8, 0.38, 8, 18, Math.PI * 0.62), this.mats.stoneDark, 0, 3.75, 0, 0, 0, 0));
    brokenArch.add(mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), this.mats.stoneDark, 2.6, 0.3, 0.6, 0.4, 0.3, 0.2));
    brokenArch.add(mesh(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.4), this.mats.moss, -1.8, 3.85, 0));
    g.add(brokenArch);

    // 萤火虫
    const fn = this.quality === 'low' ? 50 : 90;
    const fpos = new Float32Array(fn * 3);
    const fphase = new Float32Array(fn);
    const fsize = new Float32Array(fn);
    for (let i = 0; i < fn; i++) {
      fpos[i * 3] = (Math.random() - 0.5) * 28;
      fpos[i * 3 + 1] = Math.random() * 7.5;
      fpos[i * 3 + 2] = (Math.random() - 0.5) * 20;
      fphase[i] = Math.random();
      fsize[i] = 0.5 + Math.random() * 0.9;
    }
    const fgeo = new THREE.BufferGeometry();
    fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
    fgeo.setAttribute('aPhase', new THREE.BufferAttribute(fphase, 1));
    fgeo.setAttribute('aSize', new THREE.BufferAttribute(fsize, 1));
    const emberMat = this._track(createEmberMaterial({ color: 0xa7f3a0, size: 0.75, opacity: 0.6, height: 8, speed: 0.12 }));
    const fireflies = new THREE.Points(fgeo, emberMat);
    fireflies.frustumCulled = false;
    g.add(fireflies);

    return g;
  }

  // ==================== 熔岩深渊 ====================
  _buildInferno() {
    const g = new THREE.Group();
    const t = THEMES.inferno;
    const lavaMat = this._track(createLavaMaterial());
    const flameOuter = this._track(createFlameMaterial({ core: t.flameCore, edge: t.flameEdge, intensity: 0.85 }));
    const flameInner = this._track(createFlameMaterial({ core: 0xffe2a0, edge: t.flameCore, intensity: 0.95 }));

    // 熔岩池 + 黑曜石围边
    for (const [x, z, r] of [[-9.4, 5.6, 2.5], [9.6, -5.6, 2.7], [-10.6, -8.2, 2.0]]) {
      g.add(mesh(new THREE.CircleGeometry(r, 32), lavaMat, x, 0.05, z, -Math.PI / 2, 0, 0, false));
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        const rock = mesh(new THREE.DodecahedronGeometry(0.28 + Math.random() * 0.16, 0), this.mats.obsidian, x + Math.cos(a) * (r + 0.22), 0.16, z + Math.sin(a) * (r + 0.22), Math.random() * 2, Math.random() * 3, Math.random() * 2);
        g.add(rock);
      }
      this._addGlow(g, x, 0.6, z, 0xff6b2b, r * 2.0, 0.2);
    }

    // 地面熔岩裂缝
    for (const [x, z, w, l, ry] of [[-6.8, 7.6, 0.9, 4.5, 0.5], [7.4, 7.4, 0.7, 4.0, -0.4], [0, -8.4, 0.8, 5.0, 0.1]]) {
      g.add(mesh(new THREE.PlaneGeometry(w, l), lavaMat, x, 0.042, z, -Math.PI / 2, 0, ry, false));
    }

    // 黑曜石柱
    for (const [x, z, h] of [[-11.4, -6.4, 5.2], [11.4, -6.4, 5.6], [-11.4, 6.4, 4.8], [11.4, 6.4, 5.0]]) {
      const c = mesh(new THREE.CylinderGeometry(0.42, 0.82, h, 5), this.mats.obsidian, x, h / 2, z, 0, Math.random() * 2, 0);
      g.add(c);
      g.add(mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), new THREE.MeshBasicMaterial({ color: 0xff7a3d }), x, h * 0.55, z + 0.38, 0, 0, 0, false));
      this._addGlow(g, x, h * 0.55, z, 0xff7a3d, 2.2, 0.4);
    }

    // 岩浆瀑布（后墙）
    for (const x of [-8.4, 8.4]) {
      g.add(mesh(new THREE.PlaneGeometry(1.9, 5.8), lavaMat, x, 3.1, -11.5, 0, 0, 0, false));
      this._addGlow(g, x, 0.6, -10.9, 0xff5a1f, 4.6, 0.3);
      this._addGlow(g, x, 3.0, -11.0, 0xff7a3d, 3.4, 0.2);
    }

    // 火盆（红焰）
    for (const x of [-8.5, 8.5]) {
      g.add(mesh(new THREE.CylinderGeometry(0.38, 0.55, 1.1, 8), this.mats.obsidian, x, 0.55, 6.8));
      g.add(mesh(new THREE.CylinderGeometry(0.72, 0.48, 0.34, 10), this.mats.iron, x, 1.22, 6.8));
      this._addFlame(g, x, 1.55, 6.8, 1.5, flameOuter, flameInner);
      this._addGlow(g, x, 1.75, 6.8, t.accent, 3.0, 0.4);
    }

    // 吊链
    for (const [x, z] of [[-13.2, -2.6], [13.2, 2.6]]) {
      for (let i = 0; i < 10; i++) {
        g.add(mesh(new THREE.TorusGeometry(0.14, 0.04, 5, 10), this.mats.iron, x, 7.8 - i * 0.4, z, i % 2 ? Math.PI / 2 : 0, 0, 0, false));
      }
      g.add(mesh(new THREE.ConeGeometry(0.28, 0.6, 6), this.mats.iron, x, 3.6, z, Math.PI, 0, 0, false));
    }

    // 巨兽骸骨
    const big = new THREE.Group();
    big.position.set(0, 0, -9.4);
    big.add(mesh(new THREE.SphereGeometry(0.62, 12, 10), this.mats.bone, 0, 0.55, 0));
    big.add(mesh(new THREE.BoxGeometry(0.6, 0.34, 0.5), this.mats.bone, 0, 0.22, 0.36));
    for (const side of [-1, 1]) {
      big.add(mesh(new THREE.ConeGeometry(0.16, 0.8, 6), this.mats.bone, side * 0.48, 1.05, -0.1, 0, 0, side * -0.6));
      big.add(mesh(new THREE.SphereGeometry(0.13, 6, 6), this.mats.black, side * 0.22, 0.62, 0.48, 0, 0, 0, false));
    }
    for (let i = 0; i < 5; i++) {
      big.add(mesh(new THREE.TorusGeometry(0.9 - i * 0.08, 0.08, 6, 14, Math.PI * 1.1), this.mats.bone, -0.9 - i * 0.6, 0.15, 0, Math.PI / 2, 0, Math.PI * 0.4));
      big.add(mesh(new THREE.TorusGeometry(0.9 - i * 0.08, 0.08, 6, 14, Math.PI * 1.1), this.mats.bone, 0.9 + i * 0.6, 0.15, 0, Math.PI / 2, 0, Math.PI * 0.4));
    }
    g.add(big);

    // 上升火星
    const en = this.quality === 'low' ? 60 : 120;
    const epos = new Float32Array(en * 3);
    const ephase = new Float32Array(en);
    const esize = new Float32Array(en);
    for (let i = 0; i < en; i++) {
      epos[i * 3] = (Math.random() - 0.5) * 30;
      epos[i * 3 + 1] = Math.random() * 8;
      epos[i * 3 + 2] = (Math.random() - 0.5) * 22;
      ephase[i] = Math.random();
      esize[i] = 0.5 + Math.random() * 1.2;
    }
    const egeo = new THREE.BufferGeometry();
    egeo.setAttribute('position', new THREE.BufferAttribute(epos, 3));
    egeo.setAttribute('aPhase', new THREE.BufferAttribute(ephase, 1));
    egeo.setAttribute('aSize', new THREE.BufferAttribute(esize, 1));
    const emberMat = this._track(createEmberMaterial({ color: 0xff7a3d, size: 1.3, opacity: 0.95, height: 8, speed: 0.85 }));
    const embers = new THREE.Points(egeo, emberMat);
    embers.frustumCulled = false;
    g.add(embers);

    return g;
  }

  // ==================== 地面营地 ====================
  _buildSurface() {
    const g = new THREE.Group();
    const t = THEMES.surface;
    const flameOuter = this._track(createFlameMaterial({ core: t.flameCore, edge: t.flameEdge, intensity: 0.85 }));
    const flameInner = this._track(createFlameMaterial({ core: 0xffe2a0, edge: t.flameCore, intensity: 0.9 }));

    // 篝火
    const fire = new THREE.Group();
    fire.position.set(-8.2, 0, 5.6);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      fire.add(mesh(new THREE.DodecahedronGeometry(0.22, 0), this.mats.stoneDark, Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72));
    }
    fire.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.3, 6), this.mats.wood, 0, 0.26, 0, 0.5, 0, 0.6));
    fire.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.3, 6), this.mats.wood, 0, 0.26, 0, -0.5, 0, -0.5));
    g.add(fire);
    this._addFlame(g, -8.2, 0.38, 5.6, 1.9, flameOuter, flameInner);
    this._addGlow(g, -8.2, 0.8, 5.6, 0xffb86b, 4.2, 0.42);

    // 帐篷
    for (const [x, z, ry, mat] of [[-11.2, -6.2, 0.4, this.mats.canvas], [11.2, -6.6, -0.4, this.mats.canvas]]) {
      const tent = new THREE.Group();
      tent.position.set(x, 0, z);
      tent.rotation.y = ry;
      tent.add(mesh(new THREE.ConeGeometry(2.3, 3.5, 6), mat, 0, 1.75, 0));
      tent.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.4, 5), this.mats.wood, 0, 2.2, 0));
      tent.add(mesh(new THREE.PlaneGeometry(0.95, 1.9), this.mats.clothRed, 0, 0.95, 1.55, 0, 0, 0, false));
      g.add(tent);
    }

    // 公会旗帜
    for (const [x, z, color, emblem] of [[-6.2, -8.6, '#1e3a8a', 'blade'], [6.2, -8.6, '#2f7d5f', 'leaf'], [13.6, 3.2, '#a16207', 'coin']]) {
      g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 6), this.mats.wood, x, 2.6, z));
      g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 6), this.mats.gold, x, 5.25, z));
      const mat = this._track(createClothMaterial({ color, accent: '#fbbf24', base: '#0f172a', emblem }));
      g.add(mesh(new THREE.PlaneGeometry(1.5, 2.4, 6, 10), mat, x + 0.8, 3.9, z, 0, 0, 0, false));
    }

    // 地牢入口
    const gate = new THREE.Group();
    gate.position.set(0, 0, -10.4);
    gate.add(mesh(new THREE.BoxGeometry(0.95, 4.6, 1.3), this.mats.stoneDark, -2.2, 2.3, 0));
    gate.add(mesh(new THREE.BoxGeometry(0.95, 4.6, 1.3), this.mats.stoneDark, 2.2, 2.3, 0));
    gate.add(mesh(new THREE.BoxGeometry(5.5, 0.95, 1.5), this.mats.stoneDark, 0, 5.05, 0));
    gate.add(mesh(new THREE.TorusGeometry(2.1, 0.32, 8, 22, Math.PI), this.mats.stoneDark, 0, 4.5, 0.05));
    gate.add(mesh(new THREE.PlaneGeometry(3.5, 4.3), this.mats.black, 0, 2.15, 0.14, 0, 0, 0, false));
    for (let i = 0; i < 3; i++) gate.add(mesh(new THREE.BoxGeometry(3.3 - i * 0.2, 0.18, 0.72), this.mats.stoneDark, 0, 0.09 - i * 0.18, 0.55 + i * 0.58));
    this._addGlow(gate, 0, 2.1, 0.4, 0x6ee7ff, 4.2, 0.32);
    this._addTorch(gate, -2.9, 2.8, 0.4, flameOuter, flameInner, t.accent);
    this._addTorch(gate, 2.9, 2.8, 0.4, flameOuter, flameInner, t.accent);
    g.add(gate);

    // 公告石碑
    const stele = new THREE.Group();
    stele.position.set(-4.6, 0, 8.4);
    stele.rotation.y = 0.3;
    stele.add(mesh(new THREE.BoxGeometry(1.6, 0.4, 1.0), this.mats.stoneDark, 0, 0.2, 0));
    stele.add(mesh(new THREE.BoxGeometry(1.1, 2.1, 0.4), this.mats.stoneDark, 0, 1.4, 0));
    stele.add(mesh(new THREE.BoxGeometry(0.9, 0.12, 0.44), this.mats.gold, 0, 2.0, 0, 0, 0, 0, false));
    stele.add(mesh(new THREE.BoxGeometry(0.7, 0.08, 0.44), this.mats.gold, 0, 1.6, 0, 0, 0, 0, false));
    stele.add(mesh(new THREE.BoxGeometry(0.5, 0.08, 0.44), this.mats.gold, 0, 1.25, 0, 0, 0, 0, false));
    g.add(stele);

    // 木箱、木桶、武器架
    for (const [x, z, ry, s] of [[-13.2, 2.6, 0.4, 1], [-12.4, 3.6, -0.3, 0.8], [13.0, -2.6, 0.2, 1]]) {
      const crate = mesh(new THREE.BoxGeometry(1.1 * s, 1.1 * s, 1.1 * s), this.mats.wood, x, 0.55 * s, z, 0, ry, 0);
      g.add(crate);
    }
    for (const [x, z] of [[-13.6, 0.8], [12.2, 4.6]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10), this.mats.wood, x, 0.55, z));
      g.add(mesh(new THREE.TorusGeometry(0.43, 0.05, 5, 12), this.mats.iron, x, 0.85, z, Math.PI / 2, 0, 0));
      g.add(mesh(new THREE.TorusGeometry(0.43, 0.05, 5, 12), this.mats.iron, x, 0.25, z, Math.PI / 2, 0, 0));
    }

    // 栅栏
    for (let i = 0; i < 6; i++) {
      g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.5, 5), this.mats.wood, -15 + i * 0.9, 0.75, 10.6, 0, 0, 0));
    }
    g.add(mesh(new THREE.BoxGeometry(5.2, 0.12, 0.12), this.mats.wood, -12.8, 1.05, 10.6));
    g.add(mesh(new THREE.BoxGeometry(5.2, 0.12, 0.12), this.mats.wood, -12.8, 0.55, 10.6));

    // 月亮
    const moon = new THREE.Sprite(getGlowSpriteMaterial(0xdbeafe, 0.95));
    moon.position.set(-28, 30, -48);
    moon.scale.set(24, 24, 1);
    g.add(moon);
    const moonCore = mesh(new THREE.SphereGeometry(2.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe8f2ff }), -28, 30, -48, 0, 0, 0, false);
    g.add(moonCore);

    // 远山
    for (const [x, z, r, h, ry] of [[-34, -40, 16, 17, 0.4], [0, -46, 23, 22, 1.1], [30, -38, 15, 14, 2.0], [-44, -14, 13, 11, 0.9], [44, -10, 14, 12, 1.6]]) {
      g.add(mesh(new THREE.ConeGeometry(r, h, 5), this.mats.mountain, x, h / 2 - 0.6, z, 0, ry, 0, false));
    }

    // 松树
    for (const [x, z, s] of [[-20, -17, 1.2], [20, -16, 1.0], [-23, 6, 1.1], [23, 8, 1.2], [-17, -20, 0.9], [17, -21, 1.1], [-24, -6, 1.3], [25, -1, 1.0]]) {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(s);
      tree.add(mesh(new THREE.CylinderGeometry(0.3, 0.42, 2.6, 6), this.mats.wood, 0, 1.3, 0, 0, 0, 0, false));
      for (let i = 0; i < 3; i++) {
        tree.add(mesh(new THREE.ConeGeometry(2.1 - i * 0.48, 2.7 - i * 0.3, 7), this.mats.pine, 0, 2.7 + i * 1.25, 0, 0, i * 0.5, 0, false));
      }
      g.add(tree);
    }

    // 萤火
    const fn = this.quality === 'low' ? 40 : 70;
    const fpos = new Float32Array(fn * 3);
    const fphase = new Float32Array(fn);
    const fsize = new Float32Array(fn);
    for (let i = 0; i < fn; i++) {
      fpos[i * 3] = (Math.random() - 0.5) * 30;
      fpos[i * 3 + 1] = Math.random() * 6;
      fpos[i * 3 + 2] = (Math.random() - 0.5) * 22;
      fphase[i] = Math.random();
      fsize[i] = 0.5 + Math.random() * 0.8;
    }
    const fgeo = new THREE.BufferGeometry();
    fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
    fgeo.setAttribute('aPhase', new THREE.BufferAttribute(fphase, 1));
    fgeo.setAttribute('aSize', new THREE.BufferAttribute(fsize, 1));
    const emberMat = this._track(createEmberMaterial({ color: 0xffe6a0, size: 0.75, opacity: 0.55, height: 6, speed: 0.15 }));
    const fireflies = new THREE.Points(fgeo, emberMat);
    fireflies.frustumCulled = false;
    g.add(fireflies);

    return g;
  }

  _buildThemes() {
    this.decor.crypt = this._buildCrypt();
    this.decor.crystal = this._buildCrystal();
    this.decor.moss = this._buildMoss();
    this.decor.inferno = this._buildInferno();
    this.decor.surface = this._buildSurface();
    for (const g of Object.values(this.decor)) {
      g.visible = false;
      this.scene.add(g);
    }
  }

  // ==================== 主题切换 ====================
  setTheme(depth, mode = 'dungeon') {
    let key;
    if (mode === 'surface') key = 'surface';
    else key = ['crypt', 'crystal', 'moss', 'inferno'][Math.floor(Math.max(0, depth - 1) / 4) % 4];
    this.portalVisible = mode !== 'surface' && (depth === 3 || (depth >= 5 && depth % 5 === 0));
    this.throneVisible = mode !== 'surface' && depth % 5 === 0;
    if (this.key !== key) {
      this.key = key;
      this._applyTheme(key);
    }
    this._updateExtras();
  }

  _applyStone(mat, cfg) {
    const u = mat.userData.uniforms;
    mat.color.setHex(cfg.color);
    u.uColor2.value.setHex(cfg.color2);
    u.uGrout.value.setHex(cfg.grout);
    u.uWet.value = cfg.wet;
    u.uGlowColor.value.setHex(cfg.glowColor);
    u.uGlow.value = cfg.glow;
  }

  _applyTheme(key) {
    const t = THEMES[key];
    this.scene.background = new THREE.Color(t.bg);
    if (!this.scene.fog) this.scene.fog = new THREE.FogExp2(t.fog, t.fogDensity);
    this.scene.fog.color.setHex(t.fog);
    this.scene.fog.density = t.fogDensity;

    // 天空
    this.skyMat.uniforms.uTop.value.setHex(t.sky.top);
    this.skyMat.uniforms.uBottom.value.setHex(t.sky.bottom);
    this.skyMat.uniforms.uStars.value = t.sky.stars;
    this.skyMat.uniforms.uCloud.value = t.sky.cloud;

    // 地面与墙面
    this._applyStone(this.floorMat, t.floor);
    this._applyStone(this.wallMat, t.wall);
    this._applyStone(this.arenaMat, t.arena);
    this._applyStone(this.grassMat, THEMES.surface.floor);
    this._applyStone(this.surfaceArenaMat, THEMES.surface.arena);
    const isSurface = key === 'surface';
    this.floor.material = isSurface ? this.grassMat : this.floorMat;
    this.arena.material = isSurface ? this.surfaceArenaMat : this.arenaMat;
    this.wallsGroup.visible = !isSurface;
    this.runeMat.uniforms.uColor.value.setHex(t.rune);

    // 灯光
    this.ambient.color.setHex(t.ambient);
    this.ambient.intensity = t.ambientI;
    this.hemi.color.setHex(t.hemiSky);
    this.hemi.groundColor.setHex(t.hemiGround);
    this.hemi.intensity = t.hemiI;
    this.dir.color.setHex(t.dir);
    this.dir.intensity = t.dirI;
    this.pointLights.forEach(l => { l.color.setHex(t.accent); l.intensity = isSurface ? 1.3 : 1.8; });

    // 氛围
    this.dustMat.uniforms.uColor.value.setHex(t.dust);
    this.dustMat.uniforms.uOpacity.value = t.dustOpacity;
    this.mistMat.uniforms.uColor.value.setHex(t.mist);
    this.mistMat.uniforms.uOpacity.value = t.mistOpacity;
    this.shaftMat.uniforms.uColor.value.setHex(t.shaft);
    this.shaftMat.uniforms.uOpacity.value = t.shaftOpacity;

    // 传送门配色
    this.portalMat.uniforms.uColorA.value.setHex(t.portal[0]);
    this.portalMat.uniforms.uColorB.value.setHex(t.portal[1]);
    this.portalGlow.material = getGlowSpriteMaterial(t.portal[0], 0.42);

    // 装饰组
    for (const [k, g] of Object.entries(this.decor)) g.visible = (k === key);
  }

  _updateExtras() {
    this.portalGroup.visible = !!this.portalVisible;
    this.throneGroup.visible = !!this.throneVisible;
  }

  pulseRune() { this.runePulse = 1; }

  update(dt, time, camera) {
    this.time = time;
    if (this.runePulse > 0) {
      this.runePulse = Math.max(0, this.runePulse - dt * 2.4);
    }
    this.runeMat.uniforms.uOpacity.value = 0.46 + this.runePulse * 0.5;
    for (const m of this.animated) {
      const u = m.userData?.uniforms || m.uniforms;
      if (u?.uTime) u.uTime.value = time;
    }
    for (const b of this.billboards) b.quaternion.copy(camera.quaternion);
    for (const f of this.floaters) {
      f.obj.position.y = f.baseY + Math.sin(time * f.speed + f.phase) * f.amp;
      f.obj.rotation.y += dt * f.spin;
      f.obj.rotation.x += dt * f.spin * 0.4;
    }
    for (const s of this.spinners) {
      s.obj.rotation[s.axis] += dt * s.speed;
    }
  }
}
