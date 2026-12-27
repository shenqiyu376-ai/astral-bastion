import { RACES, BUILDINGS, MAX_WAVE } from './config.js';

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: document.getElementById('hud'),
      wave: document.getElementById('stat-wave'),
      phase: document.getElementById('stat-phase'),
      coreFill: document.getElementById('core-fill'),
      coreText: document.getElementById('core-text'),
      dust: document.getElementById('stat-dust'),
      kills: document.getElementById('stat-kills'),
      race: document.getElementById('stat-race'),
      relicList: document.getElementById('relic-list'),
      buildBar: document.getElementById('build-bar'),
      selection: document.getElementById('selection-panel'),
      waveBtn: document.getElementById('wave-btn'),
      modal: document.getElementById('modal-layer'),
      toast: document.getElementById('toast'),
      muteBtn: document.getElementById('mute-btn'),
      pauseBtn: document.getElementById('pause-btn'),
      menuBtn: document.getElementById('menu-btn'),
      helpBtn: document.getElementById('help-btn'),
      viewControls: document.getElementById('view-controls'),
      canvas: document.getElementById('game-canvas')
    };
    this.toastTimer = null;
    this.showHelp = false;
    this.isTouch = this.game.world.isMobile || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.bind();
    this.sync();
  }

  bind() {
    const g = this.game;
    const canvas = this.el.canvas;
    const active = new Map();
    let drag = null;
    let pinch = null;

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      active.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (active.size === 1) {
        drag = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, time: performance.now(), moved: false };
      } else if (active.size === 2) {
        drag = null;
        const [a, b] = [...active.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!active.has(e.pointerId)) {
        if (e.pointerType === 'mouse') g.onPointerMove(e.clientX, e.clientY);
        return;
      }
      const prev = active.get(e.pointerId);
      active.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (active.size === 1 && drag) {
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 10) drag.moved = true;
        if (drag.moved) {
          g.orbitBy(-dx * 0.006, dy * 0.003);
          g.world.setHover(null);
          g.world.setRangeRing(null);
        } else if (e.pointerType === 'mouse') {
          g.onPointerMove(e.clientX, e.clientY);
        }
      } else if (active.size === 2 && pinch) {
        const [a, b] = [...active.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2;
        g.zoomBy((pinch.dist - dist) * 0.05);
        g.orbitBy(-(cx - pinch.cx) * 0.005, (cy - pinch.cy) * 0.002);
        pinch = { dist, cx, cy };
      }
    });

    const endPointer = (e, cancelled = false) => {
      if (!active.has(e.pointerId)) return;
      const wasTap = !cancelled && active.size === 1 && drag && !drag.moved && (performance.now() - drag.time < 650);
      active.delete(e.pointerId);
      if (active.size < 2) pinch = null;
      if (active.size === 0) {
        if (wasTap) g.onPointerClick(e.clientX, e.clientY);
        drag = null;
      }
    };
    canvas.addEventListener('pointerup', (e) => endPointer(e));
    canvas.addEventListener('pointercancel', (e) => endPointer(e, true));
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      g.selectedTool = null;
      this.sync();
    });

    this.el.waveBtn.addEventListener('click', () => g.startWave());
    this.el.muteBtn.addEventListener('click', () => { g.muted = !g.muted; this.sync(); });
    this.el.pauseBtn.addEventListener('click', () => {
      if (g.state === 'build' || g.state === 'battle') { g.paused = !g.paused; this.sync(); }
    });
    this.el.menuBtn.addEventListener('click', () => {
      if (confirm('返回主菜单将放弃当前进度，确定吗？')) g.backToMenu();
    });
    this.el.helpBtn.addEventListener('click', () => { this.showHelp = !this.showHelp; this.sync(); });

    this.el.viewControls?.querySelectorAll('[data-view]').forEach(btn => {
      const act = btn.dataset.view;
      const run = () => {
        if (act === 'left') g.orbitBy(-0.28);
        else if (act === 'right') g.orbitBy(0.28);
        else if (act === 'in') g.zoomBy(-2.4);
        else if (act === 'out') g.zoomBy(2.4);
        else if (act === 'cancel') { g.selectedTool = null; g.selectedBuilding = null; this.sync(); }
      };
      btn.addEventListener('click', run);
    });
  }

  toast(msg) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), 2200);
  }

  sync() {
    const g = this.game;
    const inGame = g.state !== 'menu';
    this.el.hud.classList.toggle('hidden', !inGame);
    this.el.buildBar.classList.toggle('hidden', !inGame);
    this.el.viewControls?.classList.toggle('hidden', !inGame);
    this.el.waveBtn.classList.toggle('hidden', g.state !== 'build');

    if (inGame) {
      this.syncHud();
      this._renderBuildBar();
      this._renderSelection();
    } else {
      this.el.selection.innerHTML = '';
      this.el.relicList.innerHTML = '';
      this._relicCount = -1;
    }
    this._renderModal();
  }

  // 轻量刷新：战斗中实时更新数值，不重建按钮与弹窗，避免打断点击
  syncHud() {
    const g = this.game;
    if (g.state === 'menu') return;
    this.el.wave.textContent = `${g.wave} / ${MAX_WAVE}`;
    this.el.phase.textContent = g.state === 'battle' ? '⚔️ 战斗中' : g.state === 'build' ? '🔨 建造阶段' : '✨ 选择强化';
    this.el.coreFill.style.width = `${Math.max(0, (g.coreHp / g.coreMax) * 100)}%`;
    this.el.coreText.textContent = `${Math.ceil(g.coreHp)} / ${g.coreMax}`;
    this.el.dust.textContent = `✦ ${g.stardust}`;
    this.el.kills.textContent = g.kills;
    this.el.race.innerHTML = `${g.race.icon} ${g.race.name}${g.branch ? ` · ${g.branch.icon}${g.branch.name}` : ''}`;
    this.el.race.style.color = g.race.accent;
    this.el.waveBtn.textContent = `▶ 开始第 ${g.wave} 波${g.wave % 5 === 0 ? '（BOSS）' : ''}${this.isTouch ? '' : '  [空格]'}`;
    this.el.muteBtn.textContent = g.muted ? '🔇' : '🔊';
    this.el.pauseBtn.textContent = g.paused ? '▶' : '⏸';
    if (this._relicCount !== g.relics.length) {
      this._relicCount = g.relics.length;
      this.el.relicList.innerHTML = g.relics.map(r => `<span class="relic-chip" title="${r.name}：${r.desc}">${r.icon}</span>`).join('');
    }
    this.el.buildBar.querySelectorAll('[data-tool]').forEach(btn => {
      const def = BUILDINGS[btn.dataset.tool];
      if (def) btn.classList.toggle('disabled', g.stardust < def.cost);
    });
    const selHp = document.getElementById('sel-hp');
    if (selHp && g.selectedBuilding && g.buildings.includes(g.selectedBuilding)) {
      const b = g.selectedBuilding;
      selHp.textContent = `生命 ${Math.ceil(b.hp)} / ${b.maxHp}`;
      const upBtn = document.getElementById('btn-upgrade');
      if (upBtn) upBtn.disabled = b.level >= 3 || g.stardust < g.upgradeCost(b);
    }
  }

  _renderBuildBar() {
    const g = this.game;
    this.el.buildBar.innerHTML = g.availableBuildings().map(b => {
      const can = g.stardust >= b.cost;
      const active = g.selectedTool === b.id;
      return `<button class="build-btn ${active ? 'active' : ''} ${can ? '' : 'disabled'}" data-tool="${b.id}" title="${b.desc}">
        <span class="key">${b.key}</span>
        <span class="icon">${b.icon}</span>
        <span class="name">${b.name}</span>
        <span class="cost">✦ ${b.cost}</span>
      </button>`;
    }).join('');
    this.el.buildBar.querySelectorAll('[data-tool]').forEach(btn => {
      btn.addEventListener('click', () => this.game.selectTool(btn.dataset.tool));
    });
  }

  _renderSelection() {
    const g = this.game;
    const b = g.selectedBuilding;
    if (!b || !g.buildings.includes(b)) {
      this.el.selection.innerHTML = '';
      return;
    }
    const def = BUILDINGS[b.type];
    const dmg = g._buildingDamage(b);
    const range = g._buildingRange(b);
    const upCost = g.upgradeCost(b);
    this.el.selection.innerHTML = `
      <div class="sel-head"><span>${def.icon} ${def.name}</span><span class="lv">Lv.${b.level}</span></div>
      <div class="sel-hp" id="sel-hp">生命 ${Math.ceil(b.hp)} / ${b.maxHp}</div>
      ${def.dmg ? `<div class="sel-line">伤害 <b>${Math.round(dmg)}</b> · 射程 <b>${range.toFixed(1)}</b></div>` : ''}
      ${def.income ? `<div class="sel-line">每波产出 <b>${Math.round(def.income * (1 + (b.level - 1) * 0.4))}</b> 星尘</div>` : ''}
      ${def.aura ? `<div class="sel-line">光环范围 <b>${range.toFixed(1)}</b> · 伤害增幅 <b>+${Math.round(def.aura * (1 + (b.level - 1) * 0.4) * 100)}%</b></div>` : ''}
      <div class="sel-desc">${def.desc}</div>
      <div class="sel-actions">
        <button id="btn-upgrade" ${b.level >= 3 || g.stardust < upCost ? 'disabled' : ''}>${b.level >= 3 ? '已满级' : `升级 ✦${upCost}${this.isTouch ? '' : ' [U]'}`}</button>
        <button id="btn-sell" class="danger">拆除${this.isTouch ? '' : ' [Del]'}</button>
      </div>`;
    document.getElementById('btn-upgrade')?.addEventListener('click', () => g.upgradeSelected());
    document.getElementById('btn-sell')?.addEventListener('click', () => g.sellSelected());
  }

  _renderModal() {
    const g = this.game;
    const m = this.el.modal;
    if (g.state === 'menu') {
      const best = g.bestWave ? `<p class="best">历史最高波次：第 ${g.bestWave} 波</p>` : '';
      m.classList.remove('hidden');
      m.innerHTML = `
        <div class="modal wide">
          <div class="eyebrow">THREE.JS · ROGUELIKE · BASE BUILDING</div>
          <h1>星垣防线</h1>
          <p class="subtitle">选择你的种族，在浮空星垣上建造防线，抵御 10 波虚空入侵。每波结束后三选一强化，并在第 3、7 波解锁种族进化分支。</p>
          ${best}
          <div class="race-grid">
            ${Object.values(RACES).map(r => `
              <div class="race-card" data-race="${r.id}" style="--accent:${r.accent}">
                <div class="race-icon">${r.icon}</div>
                <h3>${r.name}</h3>
                <div class="tagline">${r.tagline}</div>
                <p>${r.desc}</p>
                <div class="meta">核心 ${r.coreHp} HP · 初始 ✦${r.startStardust}</div>
                <div class="passive">被动：${r.passive}</div>
                <div class="branch-preview">分支：${r.branches.map(b => `${b.icon}${b.name}`).join(' / ')}</div>
                <button class="pick-race">选择 ${r.name}</button>
              </div>`).join('')}
          </div>
          <div class="tips">${this.isTouch
            ? '操作：点底部建筑，再点格子放置 · 点击已有建筑可查看范围、升级或拆除 · 单指拖动旋转 · 双指捏合缩放 · 点「开始波次」开战'
            : '操作：左键点击格子建造 / 选中（选中建筑会显示作用范围）· 数字键 1-5 选建筑 · 空格开始波次 · Q/E 或左键拖动旋转 · 滚轮缩放 · U 升级 · Del 拆除 · P 暂停 · 右键取消'}</div>
        </div>`;
      m.querySelectorAll('[data-race]').forEach(card => {
        card.querySelector('.pick-race').addEventListener('click', () => g.start(card.dataset.race));
      });
      return;
    }

    if (g.state === 'branch') {
      m.classList.remove('hidden');
      m.innerHTML = `
        <div class="modal">
          <div class="eyebrow" style="color:${g.race.accent}">${g.race.icon} ${g.race.name} · 种族进化</div>
          <h2>第 ${g.wave} 波达成 · 选择进化分支</h2>
          <p class="subtitle">进化将永久改变本局玩法，选定后不可更改。</p>
          <div class="choice-grid two">
            ${g.race.branches.map(b => `
              <button class="choice-card" data-branch="${b.id}" style="--accent:${g.race.accent}">
                <div class="choice-icon">${b.icon}</div>
                <h3>${b.name}</h3>
                <p>${b.desc}</p>
              </button>`).join('')}
          </div>
        </div>`;
      m.querySelectorAll('[data-branch]').forEach(btn => {
        btn.addEventListener('click', () => g.chooseBranch(btn.dataset.branch));
      });
      return;
    }

    if (g.state === 'reward') {
      m.classList.remove('hidden');
      m.innerHTML = `
        <div class="modal">
          <div class="eyebrow">ROGUELIKE REWARD</div>
          <h2>三选一强化</h2>
          <p class="subtitle">本局的 Build 由你决定，强化效果可叠加。</p>
          <div class="choice-grid">
            ${g.relicChoices.map(r => `
              <button class="choice-card" data-relic="${r.id}">
                <div class="choice-icon">${r.icon}</div>
                <h3>${r.name}</h3>
                <p>${r.desc}</p>
              </button>`).join('')}
          </div>
        </div>`;
      m.querySelectorAll('[data-relic]').forEach(btn => {
        btn.addEventListener('click', () => g.chooseRelic(btn.dataset.relic));
      });
      return;
    }

    if (g.state === 'over') {
      m.classList.remove('hidden');
      m.innerHTML = `
        <div class="modal">
          <div class="eyebrow">${g.win ? 'VICTORY' : 'DEFEAT'}</div>
          <h2>${g.win ? '星垣守住了！' : '核心陨落'}</h2>
          <p class="subtitle">${g.win ? '你击退了全部 10 波虚空入侵，成为星垣的守护者。' : `防线在第 ${g.wave} 波被突破，调整布局再来一次吧。`}</p>
          <div class="result-grid">
            <div><span>到达波次</span><b>${g.wave} / ${MAX_WAVE}</b></div>
            <div><span>击杀敌人</span><b>${g.kills}</b></div>
            <div><span>种族 / 分支</span><b>${g.race.name}${g.branch ? ' · ' + g.branch.name : ' · 未进化'}</b></div>
            <div><span>获得强化</span><b>${g.relics.length} 项</b></div>
            <div><span>历史最高</span><b>第 ${g.bestWave} 波</b></div>
          </div>
          <div class="modal-actions">
            <button class="primary" id="btn-restart">再来一局</button>
            <button id="btn-menu">更换种族</button>
          </div>
        </div>`;
      document.getElementById('btn-restart').addEventListener('click', () => g.start(g.race.id));
      document.getElementById('btn-menu').addEventListener('click', () => g.backToMenu());
      return;
    }

    if (g.paused || this.showHelp) {
      m.classList.remove('hidden');
      m.innerHTML = `
        <div class="modal">
          <div class="eyebrow">${g.paused ? 'PAUSED' : '操作指南'}</div>
          <h2>${g.paused ? '已暂停' : '玩法与操作'}</h2>
          <div class="help-text">
            <p><b>循环：</b>建造阶段布防 → 开始波次 → 击退敌人获得星尘 → 三选一强化 → 下一波。第 3、7 波解锁种族进化分支，第 5、10 波出现 Boss。</p>
            <p><b>建造：</b>${this.isTouch ? '点击底部建筑，再点地块放置；点击已有建筑可查看、升级或拆除。' : '点击底部建筑或按 1-5，再点击地块放置；点击已有建筑可查看、升级（U）或拆除（Del）。'}战斗中也能临时补建。</p>
            <p><b>视角：</b>${this.isTouch ? '单指拖动旋转视角，双指捏合缩放，也可用右侧视角按钮；点 ✕ 取消选择。' : 'Q / E 或左键拖动旋转，滚轮缩放；空格开始波次，P 暂停，Esc 取消选择，右键取消建造。'}</p>
          </div>
          <div class="modal-actions">
            <button class="primary" id="btn-close-overlay">${g.paused ? '继续游戏' : '知道了'}</button>
          </div>
        </div>`;
      document.getElementById('btn-close-overlay').addEventListener('click', () => {
        g.paused = false;
        this.showHelp = false;
        this.sync();
      });
      return;
    }

    m.classList.add('hidden');
    m.innerHTML = '';
  }
}
