// 深渊行会 · 3D 地牢回合制舞台（Three.js）
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RACES } from './config.js';

const TILE = 2;

export class World {
  constructor(canvas, fxLayer) {
    this.canvas = canvas;
    this.fxLayer = fxLayer;
    this.isMobile = window.innerWidth <= 820 || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 220);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.isMobile, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.azimuth = Math.PI * 0.22;
    this.radius = 20;
    this.minRadius = 12;
    this.maxRadius = 30;
    this.elevation = 0.72;
    this.target = new THREE.Vector3(0, 0.8, 0);
    this.actors = new Map(); // uid -> { group, side, base, hitTimer, lungeTimer }
    this.time = 0;
    this.shakeTimer = 0;
    this._buildEnvironment();
    this._bindCamera();
    this.resize();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x0b0f1a);
    this.scene.fog = new THREE.FogExp2(0x0b0f1a, 0.028);

    this.ambient = new THREE.AmbientLight(0x9fb4ff, 0.55);
    this.scene.add(this.ambient);

    this.dir = new THREE.DirectionalLight(0xdce8ff, 1.1);
    this.dir.position.set(8, 16, 10);
    this.dir.castShadow = true;
    this.dir.shadow.mapSize.set(this.isMobile ? 1024 : 2048, this.isMobile ? 1024 : 2048);
    this.dir.shadow.camera.left = -14; this.dir.shadow.camera.right = 14;
    this.dir.shadow.camera.top = 14; this.dir.shadow.camera.bottom = -14;
    this.scene.add(this.dir);

    // 地牢地板
    this.floorMat = new THREE.MeshStandardMaterial({ color: 0x222b3d, roughness: 0.92, metalness: 0.05 });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), this.floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // 地砖网格线
    const grid = new THREE.GridHelper(26, 13, 0x3a4a68, 0x2a354c);
    grid.position.y = 0.01;
    grid.material.transparent = true;
    grid.material.opacity = 0.45;
    this.scene.add(grid);
    this.grid = grid;

    // 两侧石墙与立柱
    this.wallMat = new THREE.MeshStandardMaterial({ color: 0x1b2231, roughness: 0.95 });
    for (const z of [-8.5, 8.5]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(26, 4.2, 0.8), this.wallMat);
      wall.position.set(0, 2.1, z);
      wall.receiveShadow = true;
      this.scene.add(wall);
    }
    for (const x of [-11.5, -5.5, 0.5, 6.5, 11.5]) {
      for (const z of [-7.9, 7.9]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5, 0.9), this.wallMat);
        col.position.set(x, 2.5, z);
        col.castShadow = true;
        this.scene.add(col);
      }
    }

    // 火把点光
    this.torches = [];
    for (const x of [-8, 0, 8]) {
      for (const z of [-7.2, 7.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.3, 6),
          new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.9 }));
        post.position.set(x, 1.0, z);
        this.scene.add(post);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6),
          new THREE.MeshBasicMaterial({ color: 0xffb04d }));
        flame.position.set(x, 1.85, z);
        this.scene.add(flame);
        const light = new THREE.PointLight(0xffa64d, 1.3, 11, 2);
        light.position.set(x, 2.1, z);
        this.scene.add(light);
        this.torches.push({ flame, light, phase: Math.random() * 6 });
      }
    }

    // 中央符文台（回合制分界）
    this.rune = new THREE.Mesh(
      new THREE.RingGeometry(1.45, 1.7, 36),
      new THREE.MeshBasicMaterial({ color: 0x5cd6a0, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    this.rune.rotation.x = -Math.PI / 2;
    this.rune.position.y = 0.02;
    this.scene.add(this.rune);

    // 星尘粒子
    const n = this.isMobile ? 380 : 760;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 32;
      pos[i * 3 + 1] = Math.random() * 10 + 0.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9db8ff, size: 0.07, transparent: true, opacity: 0.6 }));
    this.scene.add(this.dust);
  }

  setTheme(depth, mode = 'dungeon') {
    if (mode === 'surface') {
      this.scene.background.setHex(0x182c3f);
      this.scene.fog.color.setHex(0x182c3f);
      this.floorMat.color.setHex(0x3a4a52);
      this.rune.material.color.setHex(0x7ee0ff);
      this.torches.forEach(t => t.light.color.setHex(0x9be7ff));
      return;
    }
    const palettes = [
      { bg: 0x0b0f1a, floor: 0x222b3d, torch: 0xffa64d },
      { bg: 0x140f1a, floor: 0x2d2238, torch: 0xd977ff },
      { bg: 0x0e1a18, floor: 0x1d332e, torch: 0x5ce0a8 },
      { bg: 0x1c1010, floor: 0x3a2020, torch: 0xff6b4a }
    ];
    const p = palettes[Math.floor((depth - 1) / 4) % palettes.length];
    this.scene.background.setHex(p.bg);
    this.scene.fog.color.setHex(p.bg);
    this.floorMat.color.setHex(p.floor);
    this.rune.material.color.setHex(p.torch);
    this.torches.forEach(t => t.light.color.setHex(p.torch));
  }

  _bindCamera() {
    const c = this.canvas;
    let dragging = false, moved = false, lastX = 0, lastY = 0;
    const pointers = new Map();
    let pinchDist = 0;

    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) { dragging = true; moved = false; lastX = e.clientX; lastY = e.clientY; }
      else if (pointers.size === 2) {
        dragging = false;
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    c.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius - (d - pinchDist) * 0.05));
        pinchDist = d;
        return;
      }
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        this.azimuth -= dx * 0.006;
        this.elevation = Math.max(0.42, Math.min(1.18, this.elevation + dy * 0.004));
        lastX = e.clientX; lastY = e.clientY;
      }
    });
    const end = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
      if (pointers.size === 0) dragging = false;
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius + Math.sign(e.deltaY) * 1.4));
    }, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    this._wasDrag = () => moved;
  }

  orbit(delta) { this.azimuth += delta; }
  zoom(delta) { this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius + delta)); }
  resetCamera() { this.azimuth = Math.PI * 0.22; this.elevation = 0.72; this.radius = this.isMobile ? 24 : 20; }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    // 竖屏拉远，保证双方站位完整入镜
    if (h > w * 1.2) this.minRadius = 18;
    else this.minRadius = 12;
  }

  updateCamera(dt) {
    const r = this.radius;
    const x = Math.sin(this.azimuth) * Math.cos(this.elevation) * r;
    const y = Math.sin(this.elevation) * r + 1.2;
    const z = Math.cos(this.azimuth) * Math.cos(this.elevation) * r;
    const shake = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeTimer * 0.35 : 0;
    this.camera.position.set(x + shake, y + shake, z);
    this.camera.lookAt(this.target);
  }

  // ---- 角色模型 ----
  _heroMesh(raceId, color) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe8c9a8, roughness: 0.8 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a3345, roughness: 0.8 });
    const scale = raceId === 'goblin' ? 0.82 : raceId === 'beast' ? 1.18 : raceId === 'elf' ? 0.96 : 1;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.05, 8), mat);
    body.position.y = 0.92; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), skin);
    head.position.y = 1.68; head.castShadow = true; g.add(head);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.45, 8), dark);
    legs.position.y = 0.25; legs.castShadow = true; g.add(legs);

    if (raceId === 'goblin') {
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 5), skin);
        ear.position.set(s * 0.28, 1.72, 0); ear.rotation.z = -s * 1.1; g.add(ear);
      }
    } else if (raceId === 'elf') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 6, 14, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x9b6b43 }));
      bow.position.set(0.42, 1.0, 0); bow.rotation.y = Math.PI / 2; g.add(bow);
    } else if (raceId === 'beast') {
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 6),
          new THREE.MeshStandardMaterial({ color: 0xf3e2c7 }));
        horn.position.set(s * 0.18, 1.94, 0); horn.rotation.z = -s * 0.35; g.add(horn);
      }
      const axe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), dark);
      axe.position.set(0.45, 1.05, 0); axe.rotation.z = -0.25; g.add(axe);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.32, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7 }));
      blade.position.set(0.56, 1.38, 0); g.add(blade);
    } else {
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.9, 0.07),
        new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.7 }));
      sword.position.set(0.42, 1.0, 0.1); sword.rotation.z = -0.2; g.add(sword);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 10), mat);
      shield.rotation.x = Math.PI / 2; shield.position.set(-0.4, 1.05, 0.15); g.add(shield);
    }
    g.scale.setScalar(scale);
    return g;
  }

  _enemyMesh(enemy) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: enemy.color, roughness: 0.65, metalness: 0.15 });
    const s = enemy.boss ? 1.85 : enemy.elite ? 1.28 : 1;
    if (['rat', 'spider'].includes(enemy.type)) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mat);
      b.scale.set(1.25, 0.7, 0.9); b.position.y = 0.42; b.castShadow = true; g.add(b);
      for (let i = 0; i < 4; i++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 5), mat);
        leg.position.set(-0.3 + i * 0.2, 0.2, 0.32); leg.rotation.x = 0.6; g.add(leg);
      }
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.1, 7), mat);
      body.position.y = 0.85; body.castShadow = true; g.add(body);
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mat);
      head.position.y = 1.65; head.castShadow = true; g.add(head);
      if (enemy.boss) {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 6, 12),
          new THREE.MeshBasicMaterial({ color: 0xffd166 }));
        crown.rotation.x = Math.PI / 2; crown.position.y = 1.95; g.add(crown);
        const aura = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 32),
          new THREE.MeshBasicMaterial({ color: enemy.color, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
        aura.rotation.x = -Math.PI / 2; aura.position.y = 0.03; g.add(aura);
      }
    }
    g.scale.setScalar(s);
    return g;
  }

  _slotPosition(side, index, count) {
    const spread = 1.75;
    const z = (index - (count - 1) / 2) * spread;
    const x = side === 'party' ? -3.1 : 3.1;
    return new THREE.Vector3(x, 0, z);
  }

  syncUnits(party, enemies) {
    const keep = new Set();
    const place = (list, side) => {
      list.forEach((u, i) => {
        if (!u || u.hp <= 0) return;
        keep.add(u.uid);
        let a = this.actors.get(u.uid);
        if (!a || a.side !== side || a.kind !== u.type) {
          if (a) { this.scene.remove(a.group); this.disposeObject(a.group); }
          const group = side === 'party' ? this._heroMesh(u.raceId, RACES[u.raceId]?.color || 0x5aa9ff) : this._enemyMesh(u);
          this.scene.add(group);
          a = { group, side, base: new THREE.Vector3(), hitTimer: 0, lungeTimer: 0,
                kind: u.type, baseScale: group.scale.x || 1 };
          this.actors.set(u.uid, a);
        }
        a.base.copy(this._slotPosition(side, i, list.filter(x => x && x.hp > 0).length));
        a.group.position.copy(a.base);
        a.group.visible = true;
        // 血条
        let bar = a.group.userData.bar;
        if (!bar) {
          bar = new THREE.Group();
          const bg = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.11),
            new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide }));
          const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.075),
            new THREE.MeshBasicMaterial({ color: side === 'party' ? 0x4ade80 : 0xf87171, side: THREE.DoubleSide }));
          fg.position.z = 0.005;
          bar.add(bg, fg);
          bar.userData = { fg, width: 1.0 };
          bar.position.y = (a.kind === 'boss' ? 2.6 : 2.15);
          a.group.add(bar);
          a.group.userData.bar = bar;
        }
        const r = Math.max(0, Math.min(1, u.hp / u.maxHp));
        bar.userData.fg.scale.x = Math.max(0.001, r);
        bar.userData.fg.position.x = -bar.userData.width * (1 - r) / 2;
        bar.visible = r < 0.999;
      });
    };
    place(party.filter(Boolean), 'party');
    place(enemies.filter(Boolean), 'enemy');
    for (const [uid, a] of this.actors) {
      if (!keep.has(uid)) { this.scene.remove(a.group); this.disposeObject(a.group); this.actors.delete(uid); }
    }
  }

  playAction(uid, targetUid, kind = 'attack') {
    const a = this.actors.get(uid);
    if (a) a.lungeTimer = 0.32;
    const t = this.actors.get(targetUid);
    if (t) {
      t.hitTimer = 0.3;
      if (kind === 'attack' || kind === 'skill') this.shakeTimer = Math.max(this.shakeTimer, kind === 'skill' ? 0.45 : 0.22);
    }
  }

  floatText(text, uid, color = '#ffffff') {
    const a = this.actors.get(uid);
    if (!a || !this.fxLayer) return;
    const v = a.group.position.clone().add(new THREE.Vector3(0, 2.2, 0));
    v.project(this.camera);
    const x = (v.x * 0.5 + 0.5) * this.canvas.clientWidth;
    const y = (-v.y * 0.5 + 0.5) * this.canvas.clientHeight;
    const el = document.createElement('div');
    el.className = 'float-text';
    el.textContent = text;
    el.style.cssText = `left:${x}px;top:${y}px;color:${color}`;
    this.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  update(dt) {
    this.time += dt;
    this.updateCamera(dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt * 1.6);
    for (const t of this.torches) {
      const f = 0.85 + Math.sin(this.time * 9 + t.phase) * 0.18 + Math.random() * 0.08;
      t.light.intensity = 1.25 * f;
      t.flame.scale.y = f;
    }
    this.dust.rotation.y += dt * 0.015;
    this.rune.rotation.z += dt * 0.25;
    for (const a of this.actors.values()) {
      // 血条面向相机
      const bar = a.group.userData.bar;
      if (bar) bar.quaternion.copy(this.camera.quaternion);
      // 呼吸悬浮
      a.group.position.y = Math.sin(this.time * 2 + a.base.z) * 0.04;
      // 受击缩放反馈
      if (a.hitTimer > 0) {
        a.hitTimer = Math.max(0, a.hitTimer - dt);
        a.group.scale.setScalar(a.baseScale * (1 + a.hitTimer * 0.15));
      } else {
        a.group.scale.setScalar(a.baseScale);
      }
      // 攻击前冲（朝对方）
      if (a.lungeTimer > 0) {
        a.lungeTimer = Math.max(0, a.lungeTimer - dt);
        const dir = a.side === 'party' ? 1 : -1;
        a.group.position.x = a.base.x + dir * Math.sin((a.lungeTimer / 0.32) * Math.PI) * 1.1;
      } else {
        a.group.position.x = a.base.x;
      }
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }

  disposeObject(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => m.dispose());
      }
    });
  }
}
