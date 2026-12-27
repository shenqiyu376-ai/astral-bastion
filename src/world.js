import * as THREE from 'three';
import { GRID, TILE, CENTER } from './config.js';

const HALF = (GRID - 1) / 2;

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060a16);
    this.scene.fog = new THREE.FogExp2(0x060a16, 0.012);

    this.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.isMobile, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    this.azimuth = Math.PI / 4;
    this.radius = 26;
    this.elevation = 0.92;
    this.userZoomed = false;
    this.minRadius = 15;
    this.maxRadius = 38;
    this.target = new THREE.Vector3(0, 0, 0);
    this.resize();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.particles = [];
    this.beams = [];
    this.time = 0;

    this._setupLights();
    this._setupStars();
    this._setupIsland();
    this._setupHover();
  }

  _setupLights() {
    this.scene.add(new THREE.HemisphereLight(0x9dc4ff, 0x1a1230, 0.85));
    const dir = new THREE.DirectionalLight(0xfff2dc, 1.55);
    dir.position.set(14, 24, 10);
    dir.castShadow = true;
    dir.shadow.mapSize.set(this.isMobile ? 1024 : 2048, this.isMobile ? 1024 : 2048);
    dir.shadow.camera.left = -18;
    dir.shadow.camera.right = 18;
    dir.shadow.camera.top = 18;
    dir.shadow.camera.bottom = -18;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);
    this.coreLight = new THREE.PointLight(0x4da6ff, 2.2, 18);
    this.coreLight.position.set(0, 2.2, 0);
    this.scene.add(this.coreLight);
  }

  _setupStars() {
    const n = this.isMobile ? 420 : 900;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 55 + Math.random() * 85;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xbcd4ff, size: 0.45, transparent: true, opacity: 0.8 });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  _setupIsland() {
    const span = GRID * TILE;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(span + 1.2, 1.2, span + 1.2),
      new THREE.MeshStandardMaterial({ color: 0x1a2440, roughness: 0.85, metalness: 0.2 })
    );
    base.position.y = -0.75;
    base.receiveShadow = true;
    this.scene.add(base);

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(span * 0.62, 7, 4),
      new THREE.MeshStandardMaterial({ color: 0x111a30, roughness: 0.95, flatShading: true })
    );
    spire.rotation.y = Math.PI / 4;
    spire.rotation.x = Math.PI;
    spire.position.y = -4.8;
    this.scene.add(spire);

    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(span + 1.25, 1.25, span + 1.25)),
      new THREE.LineBasicMaterial({ color: 0x3d72c8, transparent: true, opacity: 0.65 })
    );
    edge.position.y = -0.75;
    this.scene.add(edge);

    const tileGeo = new THREE.BoxGeometry(TILE * 0.94, 0.16, TILE * 0.94);
    const matA = new THREE.MeshStandardMaterial({ color: 0x243352, roughness: 0.78, metalness: 0.15 });
    const matB = new THREE.MeshStandardMaterial({ color: 0x1e2c47, roughness: 0.78, metalness: 0.15 });
    const matCore = new THREE.MeshStandardMaterial({ color: 0x2c4b7a, roughness: 0.55, metalness: 0.35 });

    for (let gx = 0; gx < GRID; gx++) {
      for (let gz = 0; gz < GRID; gz++) {
        const mat = (gx === CENTER && gz === CENTER) ? matCore : ((gx + gz) % 2 === 0 ? matA : matB);
        const tile = new THREE.Mesh(tileGeo, mat);
        const p = this.gridToWorld(gx, gz);
        tile.position.set(p.x, 0, p.z);
        tile.receiveShadow = true;
        this.scene.add(tile);
      }
    }

    const pickGeo = new THREE.PlaneGeometry(span, span);
    this.pickPlane = new THREE.Mesh(pickGeo, new THREE.MeshBasicMaterial({ visible: false }));
    this.pickPlane.rotation.x = -Math.PI / 2;
    this.pickPlane.position.y = 0.09;
    this.scene.add(this.pickPlane);
  }

  _setupHover() {
    this.hover = new THREE.Mesh(
      new THREE.PlaneGeometry(TILE * 0.9, TILE * 0.9),
      new THREE.MeshBasicMaterial({ color: 0x5cd6a0, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
    );
    this.hover.rotation.x = -Math.PI / 2;
    this.hover.position.y = 0.11;
    this.hover.visible = false;
    this.scene.add(this.hover);

    this.rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1, 72),
      new THREE.MeshBasicMaterial({ color: 0x5cd6a0, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
    );
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.135;
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);

    this.rangeFill = new THREE.Mesh(
      new THREE.CircleGeometry(1, 72),
      new THREE.MeshBasicMaterial({ color: 0x5cd6a0, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })
    );
    this.rangeFill.rotation.x = -Math.PI / 2;
    this.rangeFill.position.y = 0.12;
    this.rangeFill.visible = false;
    this.scene.add(this.rangeFill);
  }

  gridToWorld(gx, gz) {
    return { x: (gx - HALF) * TILE, z: (gz - HALF) * TILE };
  }

  worldToGrid(x, z) {
    const gx = Math.round(x / TILE + HALF);
    const gz = Math.round(z / TILE + HALF);
    if (gx < 0 || gx >= GRID || gz < 0 || gz >= GRID) return null;
    return { gx, gz };
  }

  pickGrid(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.pickPlane);
    if (!hits.length) return null;
    return this.worldToGrid(hits[0].point.x, hits[0].point.z);
  }

  setHover(cell, color) {
    if (!cell) {
      this.hover.visible = false;
      return;
    }
    const p = this.gridToWorld(cell.gx, cell.gz);
    this.hover.position.set(p.x, 0.11, p.z);
    this.hover.material.color.setHex(color);
    this.hover.visible = true;
  }

  setRangeRing(cell, radius, color) {
    if (!cell || !radius || radius <= 0) {
      this.rangeRing.visible = false;
      this.rangeFill.visible = false;
      return;
    }
    const p = this.gridToWorld(cell.gx, cell.gz);
    const c = color ?? 0x5cd6a0;
    this.rangeRing.position.set(p.x, 0.135, p.z);
    this.rangeRing.scale.set(radius, radius, 1);
    this.rangeRing.material.color.setHex(c);
    this.rangeRing.visible = true;
    this.rangeFill.position.set(p.x, 0.12, p.z);
    this.rangeFill.scale.set(radius, radius, 1);
    this.rangeFill.material.color.setHex(c);
    this.rangeFill.visible = true;
  }

  createCoreMesh(color) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.9, 0.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x2b3d63, metalness: 0.6, roughness: 0.35 })
    );
    base.position.y = 0.3;
    base.castShadow = true;
    group.add(base);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.72, 0),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, metalness: 0.3, roughness: 0.15 })
    );
    crystal.position.y = 1.5;
    crystal.castShadow = true;
    group.add(crystal);
    group.userData.crystal = crystal;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.055, 8, 36),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.5;
    group.add(ring);
    group.userData.ring = ring;

    this.coreLight.color.setHex(color);
    return group;
  }

  createHealthBar(width = 1.2) {
    const bar = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x0b1020, transparent: true, opacity: 0.8, depthTest: false })
    );
    const fg = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.04, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x5cd6a0, depthTest: false })
    );
    fg.position.z = 0.005;
    bar.add(bg, fg);
    bar.userData.fg = fg;
    bar.userData.width = width - 0.04;
    bar.renderOrder = 10;
    return bar;
  }

  setHealthBar(bar, ratio, color) {
    if (!bar) return;
    const r = Math.max(0, Math.min(1, ratio));
    bar.userData.fg.scale.x = Math.max(0.001, r);
    bar.userData.fg.position.x = -bar.userData.width * (1 - r) / 2;
    if (color) bar.userData.fg.material.color.setHex(color);
    bar.visible = r > 0.001 && r < 0.999;
  }

  disposeObject(obj) {
    if (!obj) return;
    this.scene.remove(obj);
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) m.dispose();
      }
    });
  }

  createBuildingMesh(typeId, level, color) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.42 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a2440, metalness: 0.55, roughness: 0.45 });

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.28, 8), dark);
    pedestal.position.y = 0.22;
    pedestal.castShadow = pedestal.receiveShadow = true;
    group.add(pedestal);

    let turret = null;
    if (typeId === 'wall') {
      const block = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.5), mat);
      block.position.y = 0.85;
      block.castShadow = block.receiveShadow = true;
      group.add(block);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 1.6), dark);
      cap.position.y = 1.48;
      group.add(cap);
    } else if (typeId === 'mine') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.75, 6), mat);
      body.position.y = 0.72;
      body.castShadow = true;
      group.add(body);
      const drill = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 6), dark);
      drill.position.y = 1.4;
      group.add(drill);
      turret = drill;
    } else if (typeId === 'totem') {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 1.5, 6), mat);
      pillar.position.y = 1.0;
      pillar.castShadow = true;
      group.add(pillar);
      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38, 0),
        new THREE.MeshBasicMaterial({ color: 0xffb347 })
      );
      flame.position.y = 1.95;
      group.add(flame);
      turret = flame;
    } else if (typeId === 'prism') {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 0.9, 6), dark);
      stem.position.y = 0.78;
      group.add(stem);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.52, 0),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.65, metalness: 0.3, roughness: 0.15 })
      );
      gem.position.y = 1.65;
      gem.castShadow = true;
      group.add(gem);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.045, 8, 24), new THREE.MeshBasicMaterial({ color }));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 1.65;
      group.add(halo);
      turret = gem;
    } else {
      // arrow / cannon / bastion：底座 + 可旋转炮塔
      const bodyH = typeId === 'bastion' ? 1.0 : 0.8;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, bodyH, 0.9), mat);
      body.position.y = 0.28 + bodyH / 2;
      body.castShadow = true;
      group.add(body);
      turret = new THREE.Group();
      turret.position.y = 0.28 + bodyH + 0.08;
      const head = new THREE.Mesh(
        typeId === 'cannon' ? new THREE.SphereGeometry(0.42, 10, 8) : new THREE.CylinderGeometry(0.32, 0.4, 0.45, 8),
        mat
      );
      head.castShadow = true;
      turret.add(head);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(typeId === 'cannon' ? 0.16 : 0.09, typeId === 'cannon' ? 0.2 : 0.11, 0.95, 8),
        dark
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = 0.55;
      turret.add(barrel);
      group.add(turret);
    }

    // 等级指示环
    for (let i = 0; i < level; i++) {
      const pip = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd24d })
      );
      pip.position.set(-0.22 + i * 0.22, 0.42, 0.7);
      group.add(pip);
    }

    const bar = this.createHealthBar(1.25);
    bar.position.y = 2.35;
    group.add(bar);
    group.userData.turret = turret;
    group.userData.bar = bar;
    return group;
  }

  createEnemyMesh(typeId, color, size, flying) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.5, metalness: 0.2 });
    let body;
    if (typeId === 'flyer') {
      body = new THREE.Mesh(new THREE.OctahedronGeometry(size, 0), mat);
      body.scale.set(1.5, 0.55, 1.0);
    } else if (typeId === 'brute') {
      body = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), mat);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(size * 0.3, size * 0.9, 5), new THREE.MeshStandardMaterial({ color: 0xffd5a5 }));
      horn.position.set(0, size * 0.8, 0);
      group.add(horn);
    } else if (typeId === 'boss') {
      body = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), mat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 1.3, 0.07, 8, 28), new THREE.MeshBasicMaterial({ color: 0xff9999 }));
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      group.userData.ring = ring;
    } else {
      body = new THREE.Mesh(new THREE.ConeGeometry(size, size * 1.9, 5), mat);
      body.rotation.x = Math.PI;
    }
    body.castShadow = true;
    group.add(body);
    group.userData.body = body;

    const bar = this.createHealthBar(typeId === 'boss' ? 2.2 : 1.0);
    bar.position.y = size * 2.2 + 0.25;
    group.add(bar);
    group.userData.bar = bar;
    group.position.y = flying ? 1.85 : size;
    return group;
  }

  createGuardianMesh() {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xff8c5a, emissive: 0x551a00, emissiveIntensity: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.55), mat);
    body.position.y = 0.45;
    body.castShadow = true;
    group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), mat);
    head.position.y = 1.08;
    group.add(head);
    const bar = this.createHealthBar(0.8);
    bar.position.y = 1.55;
    group.add(bar);
    group.userData.bar = bar;
    return group;
  }

  createProjectileMesh(color, big = false) {
    return new THREE.Mesh(
      new THREE.SphereGeometry(big ? 0.2 : 0.11, 8, 6),
      new THREE.MeshBasicMaterial({ color })
    );
  }

  addBeam(from, to, color, life = 0.14) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(0.045, 0.045, len, 6);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    this.scene.add(mesh);
    this.beams.push({ mesh, life, maxLife: life });
  }

  spawnParticles(pos, color, count = 8, speed = 2.4) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 0.14),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
      );
      mesh.position.copy(pos);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const up = 0.5 + Math.random() * 1.4;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * speed * Math.random(), up * speed * 0.6, Math.sin(a) * speed * Math.random()),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  updateCamera(dt) {
    const x = this.target.x + this.radius * Math.cos(this.elevation) * Math.sin(this.azimuth);
    const y = this.target.y + this.radius * Math.sin(this.elevation);
    const z = this.target.z + this.radius * Math.cos(this.elevation) * Math.cos(this.azimuth);
    this.camera.position.lerp(new THREE.Vector3(x, y, z), Math.min(1, dt * 10));
    this.camera.lookAt(this.target);
  }

  update(dt) {
    this.time += dt;
    if (this.stars) this.stars.rotation.y += dt * 0.006;
    if (this.coreLight) this.coreLight.intensity = 1.9 + Math.sin(this.time * 2.2) * 0.35;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 5.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      b.mesh.material.opacity = Math.max(0, b.life / b.maxLife);
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        this.beams.splice(i, 1);
      }
    }

    // 所有血条朝向相机
    this.scene.traverse((obj) => {
      if (obj.userData && obj.userData.fg && obj.userData.width) {
        obj.quaternion.copy(this.camera.quaternion);
      }
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    // 根据屏幕宽高比自动调整相机距离，保证竖屏手机也能完整看到棋盘
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const tanH = tanV * this.camera.aspect;
    const rByWidth = 15.5 / (2 * tanH);
    const rByHeight = 13.5 / (2 * tanV);
    const fit = Math.max(rByWidth, rByHeight);
    this.minRadius = Math.max(14, fit * 0.58);
    this.maxRadius = Math.max(38, fit * 1.35);
    const ideal = Math.min(this.maxRadius, Math.max(24, fit * 1.02));
    if (!this.userZoomed) this.radius = ideal;
    else this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius));
  }
}
