import * as THREE from 'three';
import {
  GRID, TILE, CENTER, MAX_WAVE, RACES, BUILDINGS, ENEMIES, RELICS,
  defaultMods, waveComposition, enemyScale
} from './config.js';

let nextId = 1;
const uid = () => nextId++;

export class Game {
  constructor(world) {
    this.world = world;
    this.ui = null;
    this.state = 'menu';
    this.paused = false;
    this.muted = false;
    this.audioCtx = null;
    this.time = 0;
    this.bestWave = Number(localStorage.getItem('astral_bastion_best') || 0);
    this.race = null;
    this.branch = null;
    this.buildings = [];
    this.enemies = [];
    this.guardians = [];
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.relics = [];
    this.selectedTool = null;
    this.selectedBuilding = null;
    this.hoverCell = null;
    this.orbitKeys = new Set();
    this._bindCameraKeys();
  }

  attachUI(ui) { this.ui = ui; }

  _bindCameraKeys() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'q' || k === 'e') this.orbitKeys.add(k);
      if (k === ' ') {
        if (this.state === 'build') { e.preventDefault(); this.startWave(); }
      }
      if (k === 'escape') {
        this.selectedTool = null;
        this.selectedBuilding = null;
        this.ui?.sync();
      }
      if (k === 'p' && (this.state === 'build' || this.state === 'battle')) {
        this.paused = !this.paused;
        this.ui?.sync();
      }
      const tool = Object.values(BUILDINGS).find(b => b.key === e.key && this.isBuildingAvailable(b.id));
      if (tool && (this.state === 'build' || this.state === 'battle')) {
        this.selectTool(tool.id);
      }
      if ((k === 'u' || k === 'delete' || k === 'backspace') && this.selectedBuilding) {
        if (k === 'u') this.upgradeSelected(); else this.sellSelected();
      }
    });
    window.addEventListener('keyup', (e) => this.orbitKeys.delete(e.key.toLowerCase()));
    this.world.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(Math.sign(e.deltaY) * 1.8);
    }, { passive: false });
  }

  orbitBy(dAzimuth, dElevation = 0) {
    this.world.azimuth += dAzimuth;
    this.world.elevation = Math.max(0.42, Math.min(1.32, this.world.elevation + dElevation));
  }

  zoomBy(delta) {
    this.world.radius = Math.max(this.world.minRadius, Math.min(this.world.maxRadius, this.world.radius + delta));
    this.world.userZoomed = true;
  }

  sfx(type) {
    if (this.muted) return;
    try {
      this.audioCtx = this.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      const map = {
        build: [440, 660, 0.1, 'triangle'],
        shoot: [720, 320, 0.05, 'square'],
        hit: [180, 90, 0.08, 'sawtooth'],
        kill: [520, 180, 0.1, 'triangle'],
        wave: [220, 440, 0.25, 'sine'],
        reward: [523, 880, 0.22, 'sine'],
        fail: [260, 80, 0.4, 'sawtooth']
      };
      const [f0, f1, dur, wave] = map[type] || map.shoot;
      osc.type = wave;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
      gain.gain.setValueAtTime(type === 'shoot' ? 0.025 : 0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch (_) { /* 忽略音频不可用 */ }
  }

  clearEntities() {
    for (const b of this.buildings) this.world.disposeObject(b.mesh);
    for (const e of this.enemies) this.world.disposeObject(e.mesh);
    for (const g of this.guardians) this.world.disposeObject(g.mesh);
    if (this.coreMesh) this.world.disposeObject(this.coreMesh);
    this.world.setHover(null);
    this.world.setRangeRing(null);
    this.buildings = [];
    this.enemies = [];
    this.guardians = [];
    this.spawnQueue = [];
    this.coreMesh = null;
    this.hoverCell = null;
    this.banishLeft = 0;
    this.win = false;
  }

  start(raceId) {
    this.clearEntities();
    this.race = RACES[raceId];
    this.branch = null;
    this.wave = 1;
    this.coreMax = this.race.coreHp;
    this.coreHp = this.coreMax;
    this.stardust = this.race.startStardust;
    this.kills = 0;
    this.relics = [];
    this.mods = defaultMods();
    this.selectedTool = null;
    this.selectedBuilding = null;
    this.paused = false;

    // 种族被动
    if (raceId === 'human') {
      this.mods.waveIncomeRate = 1.2;
    } else if (raceId === 'orc') {
      this.mods.dmg *= 1.15;
      this.mods.killBonus = 2;
    } else if (raceId === 'astral') {
      this.mods.slow = 0.2;
      this.mods.range *= 1.15;
    }

    this.coreMesh = this.world.createCoreMesh(this.race.color);
    this.coreMesh.position.set(0, 0.12, 0);
    this.world.scene.add(this.coreMesh);

    this.state = 'build';
    this.sfx('wave');
    this.ui?.sync();
  }

  backToMenu() {
    this.clearEntities();
    this.state = 'menu';
    this.ui?.sync();
  }

  isBuildingAvailable(id) {
    const b = BUILDINGS[id];
    return !!b && (!b.race || b.race === this.race?.id);
  }

  availableBuildings() {
    return Object.values(BUILDINGS).filter(b => this.isBuildingAvailable(b.id));
  }

  selectTool(id) {
    if (!this.isBuildingAvailable(id)) return;
    this.selectedTool = this.selectedTool === id ? null : id;
    this.selectedBuilding = null;
    this.world.setRangeRing(null);
    this.ui?.sync();
  }

  cellOccupied(gx, gz) {
    if (gx === CENTER && gz === CENTER) return true;
    return this.buildings.some(b => b.gx === gx && b.gz === gz);
  }

  onPointerMove(clientX, clientY) {
    if (this.state !== 'build' && this.state !== 'battle') return;
    const cell = this.world.pickGrid(clientX, clientY);
    this.hoverCell = cell;
    if (!cell) {
      this.world.setHover(null);
      if (!(this.selectedBuilding && this.buildings.includes(this.selectedBuilding))) this.world.setRangeRing(null);
      return;
    }
    if (this.selectedTool) {
      const ok = !this.cellOccupied(cell.gx, cell.gz) && this.stardust >= BUILDINGS[this.selectedTool].cost;
      this.world.setHover(cell, ok ? 0x5cd6a0 : 0xff5a5a);
      const r = this._previewRange(this.selectedTool);
      this.world.setRangeRing(r > 0 ? cell : null, r, ok ? 0x5cd6a0 : 0xff5a5a);
    } else if (this.selectedBuilding && this.buildings.includes(this.selectedBuilding)) {
      // 已选中建筑时，保持显示该建筑的作用范围，不被悬停覆盖
      this.world.setHover(cell, 0x4da6ff);
      this._showSelectionRange();
    } else {
      this.world.setHover(cell, 0x4da6ff);
      const b = this.buildings.find(x => x.gx === cell.gx && x.gz === cell.gz);
      const r = b ? this._buildingRange(b) : 0;
      this.world.setRangeRing(b && r > 0 ? cell : null, r, 0x4da6ff);
    }
  }

  onPointerClick(clientX, clientY) {
    if (this.state !== 'build' && this.state !== 'battle') return;
    const cell = this.world.pickGrid(clientX, clientY);
    if (!cell) return;
    const existing = this.buildings.find(b => b.gx === cell.gx && b.gz === cell.gz);
    if (this.selectedTool) {
      if (existing) { this.ui?.toast('该格已被占用'); return; }
      this.placeBuilding(this.selectedTool, cell.gx, cell.gz);
    } else {
      this.selectedBuilding = existing || null;
      this._showSelectionRange();
      this.ui?.sync();
    }
  }

  placeBuilding(typeId, gx, gz) {
    const def = BUILDINGS[typeId];
    if (!def || this.stardust < def.cost) { this.ui?.toast('星尘不足'); return; }
    if (this.cellOccupied(gx, gz)) { this.ui?.toast('该格已被占用'); return; }
    this.stardust -= def.cost;
    const maxHp = Math.round(def.hp * this.mods.buildingHp * (def.kind === 'wall' ? this.mods.wallHp : 1));
    const b = {
      id: uid(), type: typeId, gx, gz, level: 1,
      hp: maxHp, maxHp, cooldown: 0, shotCount: 0,
      mesh: null
    };
    this._buildMesh(b);
    this.buildings.push(b);
    this.selectedBuilding = b;
    this._showSelectionRange(true);
    this.sfx('build');
    const p = this.world.gridToWorld(gx, gz);
    this.world.spawnParticles(new THREE.Vector3(p.x, 0.5, p.z), def.color, 10, 2.2);
    this.ui?.sync();
  }

  _buildMesh(b) {
    if (b.mesh) this.world.disposeObject(b.mesh);
    const def = BUILDINGS[b.type];
    b.mesh = this.world.createBuildingMesh(b.type, b.level, def.color);
    const p = this.world.gridToWorld(b.gx, b.gz);
    b.mesh.position.set(p.x, 0.08, p.z);
    this.world.scene.add(b.mesh);
    this.world.setHealthBar(b.mesh.userData.bar, b.hp / b.maxHp, 0x5cd6a0);
  }

  upgradeCost(b) {
    return Math.round(BUILDINGS[b.type].cost * 0.75 * b.level);
  }

  upgradeSelected() {
    const b = this.selectedBuilding;
    if (!b) return;
    if (b.level >= 3) { this.ui?.toast('已达最高等级'); return; }
    const cost = this.upgradeCost(b);
    if (this.stardust < cost) { this.ui?.toast('星尘不足'); return; }
    this.stardust -= cost;
    const ratio = b.hp / b.maxHp;
    b.level++;
    b.maxHp = Math.round(b.maxHp * 1.35);
    b.hp = Math.min(b.maxHp, Math.round(b.maxHp * ratio + b.maxHp * 0.15));
    this._buildMesh(b);
    this._showSelectionRange(true);
    this.sfx('build');
    this.ui?.sync();
  }

  sellSelected() {
    const b = this.selectedBuilding;
    if (!b) return;
    const def = BUILDINGS[b.type];
    let refund = Math.round(def.cost * 0.5);
    for (let i = 1; i < b.level; i++) refund += Math.round(def.cost * 0.75 * i * 0.5);
    this.stardust += refund;
    this.world.disposeObject(b.mesh);
    this.buildings = this.buildings.filter(x => x !== b);
    this.selectedBuilding = null;
    this.world.setRangeRing(null);
    this.ui?.toast(`拆除返还 ${refund} 星尘`);
    this.ui?.sync();
  }

  startWave() {
    if (this.state !== 'build') return;
    this.state = 'battle';
    const reduce = this.mods.nextWaveReduce || 0;
    const comp = waveComposition(this.wave);
    const keep = Math.max(4, Math.round(comp.length * (1 - reduce)));
    this.spawnQueue = comp.slice(0, keep);
    this.spawnTimer = 0.4;
    this.mods.nextWaveReduce = 0;
    this.banishLeft = this.mods.banish;

    if (this.mods.guardians > 0) this._summonGuardians();

    this.sfx('wave');
    this.ui?.toast(`第 ${this.wave} 波来袭${this.wave % 5 === 0 ? ' · 警告：虚空巨兽出现！' : ''}`);
    this.ui?.sync();
  }

  _summonGuardians() {
    const spots = [
      [CENTER - 1, CENTER], [CENTER + 1, CENTER],
      [CENTER, CENTER - 1], [CENTER, CENTER + 1]
    ];
    for (let i = 0; i < this.mods.guardians; i++) {
      const [gx, gz] = spots[i % spots.length];
      const p = this.world.gridToWorld(gx, gz);
      const mesh = this.world.createGuardianMesh();
      mesh.position.set(p.x + (i >= 4 ? 0.5 : 0), 0.08, p.z);
      this.world.scene.add(mesh);
      this.guardians.push({ id: uid(), hp: 160, maxHp: 160, x: mesh.position.x, z: mesh.position.z, mesh, attackTimer: 0 });
    }
  }

  _spawnEnemy(typeId) {
    const def = ENEMIES[typeId];
    const scale = enemyScale(this.wave);
    const maxHp = Math.round(def.hp * scale);
    const edge = Math.floor(Math.random() * 4);
    const span = (GRID * TILE) / 2 + 1.6;
    let x, z;
    const t = (Math.random() - 0.5) * span * 1.6;
    if (edge === 0) { x = t; z = -span; }
    else if (edge === 1) { x = t; z = span; }
    else if (edge === 2) { x = -span; z = t; }
    else { x = span; z = t; }
    const mesh = this.world.createEnemyMesh(typeId, def.color, def.size, !!def.flying);
    mesh.position.set(x, mesh.position.y, z);
    this.world.scene.add(mesh);
    this.enemies.push({
      id: uid(), type: typeId, hp: maxHp, maxHp, x, z,
      speed: def.speed * this.mods.enemySpeed,
      dmg: def.dmg * (1 + (this.wave - 1) * 0.1),
      reward: def.reward,
      armor: def.armor || 0,
      flying: !!def.flying,
      boss: !!def.boss,
      attackTimer: 0,
      slow: 0,
      mesh
    });
  }

  _damageEnemy(e, amount, sourceColor) {
    const dmg = Math.max(1, amount - (e.armor || 0));
    e.hp -= dmg;
    const p = e.mesh.position;
    this.world.setHealthBar(e.mesh.userData.bar, e.hp / e.maxHp, e.boss ? 0xff5555 : 0xffa64d);
    this.world.spawnParticles(new THREE.Vector3(p.x, p.y, p.z), sourceColor || 0xffffff, 3, 1.2);
    if (e.hp <= 0) {
      this.kills++;
      this.stardust += e.reward + (this.mods.killBonus || 0);
      if (this.mods.lifesteal) this.coreHp = Math.min(this.coreMax, this.coreHp + this.mods.lifesteal);
      this.world.spawnParticles(new THREE.Vector3(p.x, p.y, p.z), e.boss ? 0xef4444 : 0xffd24d, e.boss ? 28 : 9, 3);
      this.world.disposeObject(e.mesh);
      this.enemies = this.enemies.filter(x => x !== e);
      this.sfx('kill');
    }
  }

  _auraBonus(b) {
    if (this.race?.id !== 'orc') return 1;
    const totems = this.buildings.filter(o => {
      if (o.type !== 'totem') return false;
      const p1 = this.world.gridToWorld(o.gx, o.gz);
      const p2 = this.world.gridToWorld(b.gx, b.gz);
      return Math.hypot(p1.x - p2.x, p1.z - p2.z) <= this._buildingRange(o);
    });
    return 1 + totems.reduce((s, t) => s + (1 + (t.level - 1) * 0.4) * BUILDINGS.totem.aura, 0);
  }

  _resonanceBonus(b) {
    if (!this.mods.resonance) return 1;
    const neighbors = this.buildings.filter(o => o !== b && Math.abs(o.gx - b.gx) <= 1 && Math.abs(o.gz - b.gz) <= 1);
    return neighbors.length > 0 ? 1.25 : 1;
  }

  _buildingDamage(b) {
    const def = BUILDINGS[b.type];
    return def.dmg * (1 + (b.level - 1) * 0.4) * this.mods.dmg * this._auraBonus(b) * this._resonanceBonus(b);
  }

  // 建筑的实际作用范围（战斗判定与范围显示共用同一来源）
  _buildingRange(b) {
    const def = BUILDINGS[b.type];
    if (def.aura) return def.auraRange * TILE;
    return def.range * this.mods.range;
  }

  _previewRange(typeId) {
    const def = BUILDINGS[typeId];
    if (!def) return 0;
    if (def.aura) return def.auraRange * TILE;
    return def.range * this.mods.range;
  }

  _showSelectionRange(force = false) {
    if (this.selectedTool && !force) return; // 建造预览时由悬停逻辑控制范围环
    const b = this.selectedBuilding;
    if (!b || !this.buildings.includes(b) || (this.state !== 'build' && this.state !== 'battle')) {
      this.world.setRangeRing(null);
      return;
    }
    const radius = this._buildingRange(b);
    this.world.setRangeRing(radius > 0 ? { gx: b.gx, gz: b.gz } : null, radius, this.race?.color || 0x5cd6a0);
  }

  _updateBuildings(dt) {
    if (this.race?.id === 'human') {
      for (const b of this.buildings) {
        if (b.hp < b.maxHp) {
          b.hp = Math.min(b.maxHp, b.hp + 1.5 * this.mods.regen * dt);
          this.world.setHealthBar(b.mesh.userData.bar, b.hp / b.maxHp, 0x5cd6a0);
        }
      }
    }

    for (const b of this.buildings) {
      const def = BUILDINGS[b.type];
      if (def.kind !== 'tower' || !def.dmg) continue;
      b.cooldown -= dt;
      if (b.cooldown > 0) continue;
      const p = this.world.gridToWorld(b.gx, b.gz);
      const range = this._buildingRange(b);
      const candidates = this.enemies.filter(e => Math.hypot(e.x - p.x, e.z - p.z) <= range);
      if (!candidates.length) continue;
      // 优先打最接近核心的敌人
      candidates.sort((a, c) => Math.hypot(a.x, a.z) - Math.hypot(c.x, c.z));
      const target = candidates[0];
      b.cooldown = def.rate / this.mods.rate;
      b.shotCount++;

      const dmg = this._buildingDamage(b);
      const color = def.color;
      const from = new THREE.Vector3(p.x, 1.4, p.z);
      const to = new THREE.Vector3(target.x, target.mesh.position.y, target.z);
      this.world.addBeam(from, to, color, def.id === 'prism' ? 0.22 : 0.13);

      // 炮口朝向目标
      const turret = b.mesh.userData.turret;
      if (turret && turret.isGroup) turret.rotation.y = Math.atan2(target.x - p.x, target.z - p.z);

      const splash = (def.splash ? def.splash * this.mods.splash : 0) + this.mods.globalSplash;
      if (splash > 0) {
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - target.x, e.z - target.z) <= splash) {
            this._damageEnemy(e, dmg * (e === target ? 1 : 0.65), color);
          }
        }
        this.world.spawnParticles(to, 0xffa64d, 10, 2.6);
      } else {
        const pierce = (def.pierce || 0) + this.mods.pierceBonus;
        const hits = [target];
        if (pierce > 0) {
          const dir = new THREE.Vector3(target.x - p.x, 0, target.z - p.z).normalize();
          for (const e of candidates) {
            if (hits.includes(e)) continue;
            const proj = (e.x - p.x) * dir.x + (e.z - p.z) * dir.z;
            const perp = Math.abs((e.x - p.x) * -dir.z + (e.z - p.z) * dir.x);
            if (proj > 0 && perp < 1.1) {
              hits.push(e);
              this.world.addBeam(to, new THREE.Vector3(e.x, e.mesh.position.y, e.z), color, 0.16);
              if (hits.length > pierce) break;
            }
          }
        }
        for (const e of hits) this._damageEnemy(e, dmg, color);

        if (this.mods.chain > 0 && (def.id === 'arrow' || def.id === 'bastion') && Math.random() < this.mods.chain) {
          const near = this.enemies.filter(e => !hits.includes(e) && Math.hypot(e.x - target.x, e.z - target.z) < 3.2);
          if (near.length) {
            this.world.addBeam(to, new THREE.Vector3(near[0].x, near[0].mesh.position.y, near[0].z), 0x7dd3fc, 0.15);
            this._damageEnemy(near[0], dmg * 0.6, 0x7dd3fc);
          }
        }
      }

      if (this.mods.slow) target.slow = Math.max(target.slow, this.mods.slow);
      if (this.mods.burstEvery && b.shotCount % this.mods.burstEvery === 0) {
        this.world.spawnParticles(to, 0xb47cff, 14, 3);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - target.x, e.z - target.z) < 3.0) this._damageEnemy(e, dmg * 1.2, 0xb47cff);
        }
      }
      this.sfx('shoot');
    }
  }

  _updateGuardians(dt) {
    for (const g of [...this.guardians]) {
      g.attackTimer -= dt;
      const near = this.enemies.find(e => !e.flying && Math.hypot(e.x - g.x, e.z - g.z) < 1.6);
      if (near && g.attackTimer <= 0) {
        g.attackTimer = 0.8;
        this._damageEnemy(near, 14 * this.mods.dmg, 0xff8c5a);
      }
      if (g.hp <= 0) {
        this.world.spawnParticles(new THREE.Vector3(g.x, 0.8, g.z), 0xff6b4a, 16, 2.8);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - g.x, e.z - g.z) < 2.6) this._damageEnemy(e, 28, 0xff6b4a);
        }
        this.world.disposeObject(g.mesh);
        this.guardians = this.guardians.filter(x => x !== g);
      } else {
        this.world.setHealthBar(g.mesh.userData.bar, g.hp / g.maxHp, 0xff8c5a);
      }
    }
  }

  _updateEnemies(dt) {
    for (const e of [...this.enemies]) {
      e.attackTimer -= dt;
      const dist = Math.hypot(e.x, e.z);

      // 虚空放逐
      if (this.banishLeft > 0 && dist < 3.0) {
        this.banishLeft--;
        const scale = 12 / Math.max(0.1, dist);
        e.x *= scale; e.z *= scale;
        this.world.spawnParticles(new THREE.Vector3(e.x, 1, e.z), 0xb47cff, 12, 2.5);
        this._damageEnemy(e, 45, 0xb47cff);
        this.ui?.toast('虚空放逐！');
        if (!this.enemies.includes(e)) continue;
      }

      // 优先攻击近处守卫
      const guardian = !e.flying && this.guardians.find(g => Math.hypot(e.x - g.x, e.z - g.z) < 1.15);
      const blocker = !e.flying && this.buildings.find(b => {
        const p = this.world.gridToWorld(b.gx, b.gz);
        return Math.hypot(e.x - p.x, e.z - p.z) < 1.15;
      });

      if (guardian || blocker || dist < 1.35) {
        if (e.attackTimer <= 0) {
          e.attackTimer = e.boss ? 1.1 : 0.9;
          if (guardian) {
            guardian.hp -= e.dmg;
            this.world.spawnParticles(new THREE.Vector3(guardian.x, 0.9, guardian.z), 0xff8c5a, 4, 1.2);
          } else if (blocker) {
            const red = 1 - this.mods.damageReduction;
            blocker.hp -= e.dmg * red;
            this.world.setHealthBar(blocker.mesh.userData.bar, blocker.hp / blocker.maxHp, 0xffa64d);
            this.world.spawnParticles(new THREE.Vector3(e.x, 0.7, e.z), 0xffa64d, 4, 1.2);
            if (blocker.hp <= 0) {
              this.world.spawnParticles(blocker.mesh.position, BUILDINGS[blocker.type].color, 16, 2.8);
              this.world.disposeObject(blocker.mesh);
              this.buildings = this.buildings.filter(x => x !== blocker);
              if (this.selectedBuilding === blocker) {
                this.selectedBuilding = null;
                this.world.setRangeRing(null);
              }
              this.ui?.sync();
            }
          } else {
            this.coreHp = Math.max(0, this.coreHp - e.dmg);
            this.world.spawnParticles(new THREE.Vector3(0, 1.4, 0), 0xff5555, 6, 1.8);
            this.sfx('hit');
          }
        }
      } else {
        const slowFactor = 1 - (e.slow || 0);
        e.slow = Math.max(0, (e.slow || 0) - dt * 0.6);
        const step = e.speed * slowFactor * dt;
        e.x -= (e.x / dist) * step;
        e.z -= (e.z / dist) * step;
      }

      e.mesh.position.x = e.x;
      e.mesh.position.z = e.z;
      if (e.flying) e.mesh.position.y = 1.85 + Math.sin(this.time * 4 + e.id) * 0.22;
      if (e.mesh.userData.ring) e.mesh.userData.ring.rotation.z += dt * 1.6;
      e.mesh.userData.body.rotation.y = Math.atan2(-e.x, -e.z);

      if (this.coreHp <= 0) {
        this._finish(false);
        return;
      }
    }
  }

  _endWave() {
    const mineIncome = this.buildings
      .filter(b => b.type === 'mine')
      .reduce((s, b) => s + BUILDINGS.mine.income * (1 + (b.level - 1) * 0.4), 0);
    const base = 16 + this.wave * 3;
    const gain = Math.round((base + mineIncome + this.mods.waveIncome) * (this.mods.waveIncomeRate || 1));
    this.stardust += gain;
    if (this.mods.waveHeal) this.coreHp = Math.min(this.coreMax, this.coreHp + this.mods.waveHeal);
    this.bestWave = Math.max(this.bestWave, this.wave);
    localStorage.setItem('astral_bastion_best', String(this.bestWave));

    if (this.wave >= MAX_WAVE) {
      this._finish(true);
      return;
    }

    this.ui?.toast(`第 ${this.wave} 波守住！获得 ${gain} 星尘`);
    this.sfx('reward');

    if (this.wave === 3 || this.wave === 7) {
      this.state = 'branch';
      this.pendingBranch = this.race.branches;
    } else {
      this._offerRelics();
    }
    this.ui?.sync();
  }

  _offerRelics() {
    const pool = [...RELICS].sort(() => Math.random() - 0.5);
    this.relicChoices = pool.slice(0, 3);
    this.state = 'reward';
    this.ui?.sync();
  }

  _syncBuildingBars() {
    for (const b of this.buildings) {
      this.world.setHealthBar(b.mesh.userData.bar, b.hp / b.maxHp, 0x5cd6a0);
    }
  }

  chooseBranch(branchId) {
    if (this.state !== 'branch') return;
    const branch = this.race.branches.find(b => b.id === branchId);
    if (!branch) return;
    this.branch = branch;
    branch.apply(this);
    this._syncBuildingBars();
    this._showSelectionRange(true);
    this.sfx('reward');
    this.ui?.toast(`进化完成：${branch.name}`);
    this._offerRelics();
  }

  chooseRelic(relicId) {
    if (this.state !== 'reward') return;
    const relic = this.relicChoices.find(r => r.id === relicId);
    if (!relic) return;
    relic.apply(this);
    this._syncBuildingBars();
    this.relics.push(relic);
    this.sfx('reward');
    this.wave++;
    this.state = 'build';
    this._showSelectionRange(true);
    this.ui?.sync();
  }

  _finish(win) {
    this.state = 'over';
    this.win = win;
    this.bestWave = Math.max(this.bestWave, this.wave);
    localStorage.setItem('astral_bastion_best', String(this.bestWave));
    this.sfx(win ? 'reward' : 'fail');
    this.ui?.sync();
  }

  update(dt) {
    this.time += dt;
    if (this.state === 'battle' && !this.paused) {
      this.spawnTimer -= dt;
      if (this.spawnQueue.length && this.spawnTimer <= 0) {
        this._spawnEnemy(this.spawnQueue.shift());
        this.spawnTimer = Math.max(0.22, 0.62 - this.wave * 0.035);
      }
      this._updateGuardians(dt);
      this._updateBuildings(dt);
      this._updateEnemies(dt);
      if (this.state === 'battle' && !this.spawnQueue.length && !this.enemies.length) {
        this._endWave();
      }
    }

    if (this.coreMesh) {
      this.coreMesh.userData.crystal.rotation.y += dt * 0.9;
      this.coreMesh.userData.crystal.position.y = 1.5 + Math.sin(this.time * 2) * 0.12;
      this.coreMesh.userData.ring.rotation.z += dt * 0.6;
    }

    if (this.orbitKeys.has('q')) this.world.azimuth -= dt * 1.4;
    if (this.orbitKeys.has('e')) this.world.azimuth += dt * 1.4;
    this.world.updateCamera(dt);
    this.world.update(dt);
    this.world.render();

    // 战斗中实时刷新 HUD 数值，并持续同步选中建筑的作用范围
    this._hudTimer = (this._hudTimer || 0) + dt;
    if (this._hudTimer >= 0.1) {
      this._hudTimer = 0;
      this.ui?.syncHud();
      if (this.state === 'build' || this.state === 'battle') this._showSelectionRange();
      else this.world.setRangeRing(null);
    }
  }
}
