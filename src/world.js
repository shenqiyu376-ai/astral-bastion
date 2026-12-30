// 深渊行会 · 3D 战斗舞台（Three.js r160）
// 负责：相机控制、角色编排、血条、战斗动作与一次性特效、自适应画质。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RACES } from './config.js';
import { DungeonStage } from './dungeon.js';
import { createHeroMesh, createEnemyMesh } from './models.js';
import { getGlowTexture, createSlashMaterial } from './shaders.js';

export class World {
  constructor(canvas, fxLayer) {
    this.canvas = canvas;
    this.fxLayer = fxLayer;
    this.isMobile = window.innerWidth <= 820 || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
    this.quality = this.isMobile ? 'low' : 'high';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 240);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.isMobile, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.azimuth = Math.PI * 0.22;
    this.radius = 20;
    this.minRadius = 12;
    this.maxRadius = 30;
    this.elevation = 0.72;
    this.target = new THREE.Vector3(0, 0.8, 0);
    this.actors = new Map(); // uid -> { holder, model, side, base, ... }
    this.fx = [];
    this.time = 0;
    this.shakeTimer = 0;
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    this._degraded = false;

    this.stage = new DungeonStage(this.scene, this.quality);
    this.stage.setTheme(1, 'dungeon');
    this._bindCamera();
    this.resize();
  }

  // ==================== 主题 ====================
  setTheme(depth, mode = 'dungeon') {
    this.stage.setTheme(depth, mode);
  }

  // ==================== 相机 ====================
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
    this.minRadius = h > w * 1.2 ? 18 : 12;
  }

  updateCamera() {
    const r = this.radius;
    const x = Math.sin(this.azimuth) * Math.cos(this.elevation) * r;
    const y = Math.sin(this.elevation) * r + 1.2;
    const z = Math.cos(this.azimuth) * Math.cos(this.elevation) * r;
    const shake = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeTimer * 0.4 : 0;
    this.camera.position.set(x + shake, y + shake, z);
    this.camera.lookAt(this.target);
  }

  // ==================== 角色编排 ====================
  _slotPosition(side, index, count) {
    const spread = 1.75;
    const z = (index - (count - 1) / 2) * spread;
    const x = side === 'party' ? -3.1 : 3.1;
    return new THREE.Vector3(x, 0, z);
  }

  _makeBar(side, { boss = false, elite = false } = {}) {
    const width = boss ? 2.8 : elite ? 1.5 : 1.15;
    const height = boss ? 0.2 : 0.12;
    const bar = new THREE.Group();
    const border = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.09, height + 0.08),
      new THREE.MeshBasicMaterial({ color: boss ? 0xfbbf24 : 0x94a3b8, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthTest: false })
    );
    border.renderOrder = 5;
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color: 0x0b1220, side: THREE.DoubleSide, depthTest: false })
    );
    bg.position.z = 0.002; bg.renderOrder = 6;
    const fg = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.04, height - 0.04),
      new THREE.MeshBasicMaterial({ color: side === 'party' ? 0x4ade80 : boss ? 0xfb7185 : 0xf87171, side: THREE.DoubleSide, depthTest: false })
    );
    fg.position.z = 0.004; fg.renderOrder = 7;
    bar.add(border, bg, fg);
    bar.userData = { fg, width: width - 0.04 };
    return bar;
  }

  syncUnits(party, enemies) {
    const keep = new Set();
    const place = (list, side) => {
      const alive = list.filter(x => x && x.hp > 0);
      alive.forEach((u, i) => {
        keep.add(u.uid);
        let a = this.actors.get(u.uid);
        if (!a || a.side !== side || a.kind !== u.type) {
          if (a) { this._removeActor(u.uid, a); }
          const model = side === 'party' ? createHeroMesh(u.raceId, RACES[u.raceId]?.color || 0x5aa9ff) : createEnemyMesh(u);
          model.rotation.y = side === 'party' ? Math.PI / 2 : -Math.PI / 2;
          const holder = new THREE.Group();
          holder.add(model);
          this.scene.add(holder);
          const height = model.userData.height || 2.2;
          a = {
            holder, model, side, base: new THREE.Vector3(), hitTimer: 0, lungeTimer: 0, swingTimer: 0,
            kind: u.type, height, unit: u, anim: model.userData.anim || null
          };
          this.actors.set(u.uid, a);
        }
        a.unit = u;
        a.base.copy(this._slotPosition(side, i, alive.length));
        a.holder.position.copy(a.base);
        a.holder.visible = true;
        // 血条
        let bar = a.holder.userData.bar;
        if (!bar) {
          bar = this._makeBar(side, { boss: !!u.boss, elite: !!u.elite });
          bar.position.y = a.height + 0.32;
          a.holder.add(bar);
          a.holder.userData.bar = bar;
        }
        const r = Math.max(0, Math.min(1, u.hp / u.maxHp));
        bar.userData.fg.scale.x = Math.max(0.001, r);
        bar.userData.fg.position.x = -bar.userData.width * (1 - r) / 2;
        bar.visible = !!u.boss || r < 0.999;
      });
    };
    place(party.filter(Boolean), 'party');
    place(enemies.filter(Boolean), 'enemy');
    for (const [uid, a] of [...this.actors]) {
      if (!keep.has(uid)) this._removeActor(uid, a);
    }
  }

  _removeActor(uid, a) {
    const died = a.unit && a.unit.hp <= 0;
    if (died && a.holder.position.lengthSq() < 400) {
      this._spawnBurst(a.holder.position, a.side === 'party' ? 0x86efac : 0xffb0a8);
    }
    this.scene.remove(a.holder);
    // 模型几何与材质由 models.js 全局共享缓存，这里不能 dispose，否则会破坏其他角色
    this.actors.delete(uid);
  }

  // ==================== 战斗表现 ====================
  playAction(uid, targetUid, kind = 'attack') {
    const a = this.actors.get(uid);
    const t = this.actors.get(targetUid);
    if (a) { a.lungeTimer = 0.34; a.swingTimer = 0.34; }
    if (t) t.hitTimer = 0.32;
    this.shakeTimer = Math.max(this.shakeTimer, kind === 'skill' ? 0.5 : 0.22);
    if (a && t) {
      const isSkill = kind === 'skill';
      this._spawnSlash(a, t, isSkill ? 0xffe08a : 0xdff3ff, isSkill ? 1.4 : 1);
      this._spawnImpact(t, isSkill ? 0xffd166 : 0xfff1f1, isSkill ? 1.5 : 1);
    }
    if (kind === 'skill') this.stage.pulseRune();
  }

  _spawnSlash(a, t, color, scale) {
    const mat = createSlashMaterial({ color, opacity: 0.95 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), mat);
    const from = a.holder.position;
    const to = t.holder.position;
    m.position.copy(from).lerp(to, 0.56);
    m.position.y = 1.15 + (t.height - 2) * 0.2;
    m.lookAt(to.x, m.position.y, to.z);
    m.rotateZ((Math.random() - 0.5) * 1.6);
    m.scale.setScalar(scale);
    this.scene.add(m);
    this.fx.push({ obj: m, mat, life: 0.26, maxLife: 0.26, type: 'slash', baseScale: scale });
  }

  _spawnImpact(t, color, scale) {
    const mat = new THREE.SpriteMaterial({
      map: getGlowTexture(), color, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const s = new THREE.Sprite(mat);
    s.position.copy(t.holder.position);
    s.position.y += t.height * 0.58;
    s.scale.setScalar(0.7 * scale);
    this.scene.add(s);
    this.fx.push({ obj: s, life: 0.28, maxLife: 0.28, type: 'impact', scale });
  }

  _spawnBurst(pos, color) {
    const ringMat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 26), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(pos);
    ring.position.y = 0.08;
    this.scene.add(ring);
    this.fx.push({ obj: ring, life: 0.48, maxLife: 0.48, type: 'ring' });

    const mat = new THREE.SpriteMaterial({
      map: getGlowTexture(), color, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.position.y += 1.0;
    s.scale.setScalar(0.9);
    this.scene.add(s);
    this.fx.push({ obj: s, life: 0.42, maxLife: 0.42, type: 'impact', scale: 1.7 });
  }

  floatText(text, uid, color = '#ffffff') {
    const a = this.actors.get(uid);
    if (!a || !this.fxLayer) return;
    const v = a.holder.position.clone().add(new THREE.Vector3(0, a.height * 0.85 + 0.45, 0));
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

  // ==================== 帧更新 ====================
  update(dt) {
    this.time += dt;
    this.updateCamera();
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt * 1.6);

    this.stage.update(dt, this.time, this.camera);

    for (const a of this.actors.values()) {
      const holder = a.holder;
      const bar = holder.userData.bar;
      if (bar) bar.quaternion.copy(this.camera.quaternion);

      // 浮空 / 呼吸
      const floatAmp = (a.kind === 'entity' || a.kind === 'mage' || a.kind === 'weaver') ? 0.12 : 0.035;
      holder.position.y = Math.sin(this.time * 2 + a.base.z * 1.7) * floatAmp;

      // 受击缩放
      if (a.hitTimer > 0) a.hitTimer = Math.max(0, a.hitTimer - dt);
      const hit = a.hitTimer / 0.32;
      holder.scale.setScalar(1 + hit * 0.12);

      // 前冲
      if (a.lungeTimer > 0) {
        a.lungeTimer = Math.max(0, a.lungeTimer - dt);
        const dir = a.side === 'party' ? 1 : -1;
        const k = Math.sin((a.lungeTimer / 0.34) * Math.PI);
        holder.position.x = a.base.x + dir * k * 1.25;
      } else {
        holder.position.x = a.base.x;
      }

      // 模型动画
      const anim = a.anim;
      if (anim) {
        if (a.swingTimer > 0) a.swingTimer = Math.max(0, a.swingTimer - dt);
        if (anim.weapon) {
          if (anim.weapon.userData.baseRotZ === undefined) anim.weapon.userData.baseRotZ = anim.weapon.rotation.z;
          const sw = a.swingTimer / 0.34;
          anim.weapon.rotation.z = anim.weapon.userData.baseRotZ - Math.sin(sw * Math.PI) * 1.15;
          anim.weapon.rotation.x = Math.sin(this.time * 1.6 + a.base.z) * 0.04;
        }
        if (anim.cape) anim.cape.rotation.x = 0.14 + Math.sin(this.time * 2.2 + a.base.z) * 0.06;
        if (anim.orbit) anim.orbit.rotation.y += dt * 0.9;
        if (anim.tail) anim.tail.rotation.y = Math.sin(this.time * 3 + a.base.z) * 0.25;
        if (anim.legs) anim.legs.position.y = Math.sin(this.time * 2.4 + a.base.z) * 0.03;
        if (anim.core) anim.core.rotation.y += dt * 0.4;
        if (anim.ring) anim.ring.rotation.z += dt * 0.7;
        if (anim.wingL && anim.wingR) {
          if (anim.wingL.userData.baseRotZ === undefined) {
            anim.wingL.userData.baseRotZ = anim.wingL.rotation.z;
            anim.wingR.userData.baseRotZ = anim.wingR.rotation.z;
          }
          const flap = Math.sin(this.time * 1.5 + a.base.z) * 0.14;
          anim.wingL.rotation.z = anim.wingL.userData.baseRotZ + flap;
          anim.wingR.rotation.z = anim.wingR.userData.baseRotZ - flap;
        }
      }
    }

    // 一次性特效
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.life -= dt;
      const k = Math.max(0, f.life / f.maxLife);
      if (f.type === 'slash') {
        f.obj.scale.setScalar(f.baseScale * (1 + (1 - k) * 0.45));
        f.mat.uniforms.uOpacity.value = k * 0.95;
      } else if (f.type === 'impact') {
        f.obj.scale.setScalar(0.7 * f.scale * (1 + (1 - k) * 1.7));
        f.obj.material.opacity = k * 0.95;
      } else if (f.type === 'ring') {
        f.obj.scale.setScalar(1 + (1 - k) * 2.8);
        f.obj.material.opacity = k * 0.85;
      }
      if (f.life <= 0) {
        this.scene.remove(f.obj);
        if (f.type === 'slash') {
          f.mat.dispose();
          f.obj.geometry.dispose();
        } else if (f.type === 'ring') {
          f.obj.geometry.dispose();
          f.obj.material.dispose();
        } else if (f.type === 'impact') {
          f.obj.material.dispose();
        }
        this.fx.splice(i, 1);
      }
    }

    // 自适应画质：持续低帧率时降低像素比
    this._fpsAcc += dt;
    this._fpsFrames++;
    if (this._fpsAcc >= 2.5) {
      const fps = this._fpsFrames / this._fpsAcc;
      if (!this._degraded && fps < 26 && this.renderer.getPixelRatio() > 1) {
        this._degraded = true;
        this.renderer.setPixelRatio(1);
        this.stage.dust.visible = false;
      }
      this._fpsAcc = 0;
      this._fpsFrames = 0;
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
