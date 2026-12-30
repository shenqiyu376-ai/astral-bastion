// 深渊行会 · 双端 UI 与文字叙述界面
import {
  RACES, STATS, SKILLS, COMMON_SKILL_IDS, SLOTS, QUALITIES, GUILD, EVOLUTIONS,
  BOND_LABELS, xpNeeded, unitStats, partyPower,
  activeWorldGuilds, rankedWorldGuilds, guildScore
} from './config.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const NODE_INFO = {
  battle: ['⚔️', '遭遇战'], elite: ['💀', '精英怪'], event: ['❓', '随机事件'],
  treasure: ['🎁', '宝箱'], rest: ['🔥', '安全屋'], portal: ['🌀', '传送机关'], boss: ['👑', 'BOSS 战']
};

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: document.getElementById('hud'),
      depth: document.getElementById('hud-depth'),
      wealth: document.getElementById('hud-wealth'),
      rep: document.getElementById('hud-rep'),
      potion: document.getElementById('hud-potion'),
      guild: document.getElementById('hud-guild'),
      narrative: document.getElementById('narrative'),
      panel: document.getElementById('main-panel'),
      modal: document.getElementById('modal'),
      toast: document.getElementById('toast')
    };
    this.showHelp = false;
    this.showSkills = false;
    this.toastTimer = null;
    this.bind();
  }

  bind() {
    document.getElementById('btn-view').addEventListener('click', () => this.game.world?.resetCamera());
    document.getElementById('btn-help').addEventListener('click', () => { this.showHelp = !this.showHelp; this.sync(); });
    document.getElementById('btn-menu').addEventListener('click', () => {
      if (confirm('返回主菜单？进度会自动保存。')) this.game.backToMenu();
    });
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act]');
      if (!t) return;
      this.action(t.dataset.act, t.dataset);
    });
  }

  narrate(line) {
    const div = document.createElement('div');
    div.className = 'narr-line ' + (line.type || '');
    div.innerHTML = (line.speaker ? `<span class="spk">${esc(line.speaker)}</span>` : '') + esc(line.text);
    this.el.narrative.appendChild(div);
    while (this.el.narrative.children.length > 45) this.el.narrative.firstChild.remove();
    this.el.narrative.scrollTop = this.el.narrative.scrollHeight;
  }

  toast(text) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), 2000);
  }

  sync() {
    const g = this.game;
    const inGame = g.state !== 'menu';
    this.el.hud.classList.toggle('hidden', !inGame);
    this.el.narrative.classList.toggle('hidden', !inGame);
    if (inGame) {
      this.el.depth.textContent = g.depth === 0 ? '地面' : `第 ${g.depth} 层`;
      this.el.wealth.textContent = g.wealth;
      this.el.rep.textContent = g.reputation;
      this.el.potion.textContent = g.potions;
      this.el.guild.textContent = g.guildLevel > 0 ? `${g.guildName} Lv.${g.guildLevel}` : '未创立';
      if (!this.el.narrative.children.length) g.narrative.forEach(l => this.narrate(l));
    } else {
      this.el.narrative.innerHTML = '';
      this.el.panel.innerHTML = this.renderMenu();
      this.el.modal.classList.add('hidden');
      return;
    }
    switch (g.state) {
      case 'surface': this.el.panel.innerHTML = this.renderSurface(); break;
      case 'dungeon': this.el.panel.innerHTML = this.renderDungeon(); break;
      case 'battle': this.el.panel.innerHTML = this.renderBattle(); break;
      case 'event': this.el.panel.innerHTML = this.renderEvent(); break;
      case 'eventResult': this.el.panel.innerHTML = this.renderEventResult(); break;
      case 'evolution': this.el.panel.innerHTML = this.renderEvolution(); break;
      case 'gameover': this.el.panel.innerHTML = this.renderGameOver(); break;
    }
    this.renderModal();
  }

  // ---------- 主菜单 ----------
  renderMenu() {
    const g = this.game;
    const canContinue = !!g.hero && g.hero.hp > 0;
    return `<div class="panel-title">🕳️ 深渊行会 · 3D 回合制地牢肉鸽</div>
      <p class="panel-sub">逐层深入、打怪升级、收集装备与技能、遭遇随机事件与救援招募。等级无上限 + 无限叠层进化，地面公会决定你能带多少人下潜。</p>
      <div class="grid4">${Object.values(RACES).map(r => `
        <div class="card" data-act="pick-race" data-race="${r.id}" style="border-color:${r.css}55">
          <h4>${r.icon} ${r.name}</h4>
          <p>${r.tagline}</p>
          <p>属性：力${r.base.str} 敏${r.base.agi} 体${r.base.vit} 魅${r.base.cha}</p>
          <p>被动：<b>${r.passive.name}</b> · ${r.passive.desc}</p>
          <p>专属技能：${SKILLS[r.skill].icon} ${SKILLS[r.skill].name}</p>
        </div>`).join('')}</div>
      ${canContinue ? `<div class="row" style="margin-top:10px"><button class="btn primary" data-act="continue">继续上次进度（${RACES[g.hero.raceId].name} · 最深层 ${g.maxDepthReached}）</button></div>` : ''}
    `;
  }

  // ---------- 地面 ----------
  renderSurface() {
    const g = this.game;
    const tab = g.tab || 'guild';
    const guildTotal = activeWorldGuilds(g).length;
    const tabs = [['guild','🏛️ 公会'], ['world',`🌐 世界公会 ${guildTotal}`], ['party','👥 编队'], ['gear','🎒 整备'], ['portal','🌀 传送门']];
    let body = '';
    if (tab === 'guild') {
      body = g.guildLevel === 0 ? `
        <p class="panel-sub">创立公会后，可招募更多同伴、带更多人一起下潜。公会等级无上限。</p>
        <div class="row"><input id="guild-name" placeholder="输入公会名（默认：深渊行会）" style="padding:9px 10px;border-radius:8px;background:#162033;color:#e6edf8;border:1px solid rgba(125,155,215,0.3);flex:1;min-width:150px">
        <button class="btn primary" data-act="create-guild" ${g.wealth < GUILD.createWealth || g.reputation < GUILD.createRep ? 'disabled' : ''}>
          创立公会（${GUILD.createWealth} 财富 · ${GUILD.createRep} 声誉）
        </button></div>`
      : `
        <div class="row" style="margin-bottom:8px"><span class="tag good">${esc(g.guildName)} Lv.${g.guildLevel}</span>
          <span class="tag">可招募 ${GUILD.recruitCap(g.guildLevel)} 人</span>
          <span class="tag">下潜同行 ${GUILD.partyCap(g.guildLevel)} 人</span>
          <span class="tag">名册 ${g.roster.length}/${GUILD.recruitCap(g.guildLevel)}</span></div>
        <button class="btn gold" data-act="upgrade-guild" ${g.wealth < GUILD.upgradeCost(g.guildLevel) || g.reputation < GUILD.upgradeRep(g.guildLevel) ? 'disabled' : ''}>
          扩建至 Lv.${g.guildLevel + 1}（${GUILD.upgradeCost(g.guildLevel)} 财富 · ${GUILD.upgradeRep(g.guildLevel)} 声誉）
        </button>
        <p class="panel-sub" style="margin-top:8px">每升一级：可招募 +2 人、下潜同行 +1 人。招募上限与同行人数理论上无上限。</p>`;
    } else if (tab === 'world') {
      const all = g.worldGuilds || [];
      const active = activeWorldGuilds(g);
      const top = rankedWorldGuilds(g, 5);
      const absorbed = all.filter(x => x.status === 'absorbed');
      const acqs = Object.values(g.acquaintances || {});
      const relText = (r) => r >= 2 ? '友善' : r >= 1 ? '亲近' : r <= -2 ? '敌对' : r <= -1 ? '冷淡' : '中立';
      body = `<p class="panel-sub">地牢上下共 <b>${active.length}</b> 家公会：前五强列于榜上，其余 <b>${Math.max(0, active.length - top.length)}</b> 家小公会不上榜，只计入总数。小公会随时可能被前五吞并，也会有新势力补位（世界轮次 W${g.worldTurn || 0}）。</p>
        <div class="row" style="margin-bottom:8px">
          <span class="tag gold">现存公会总数 ${active.length} 家</span>
          <span class="tag">前五强榜</span>
          ${absorbed.length ? `<span class="tag warn">已被吞并 ${absorbed.length} 家</span>` : ''}
        </div>
        <div class="grid2">${top.map((w, idx) => `<div class="item-row" style="align-items:flex-start;flex-direction:column;gap:3px;border-left:3px solid ${w.css}">
          <div><span class="tag gold">#${idx + 1}</span><b>${w.icon} ${esc(w.name)}</b> <span class="tag ${w.relation >= 1 ? 'good' : w.relation <= -1 ? 'warn' : ''}">${relText(w.relation || 0)}</span></div>
          <small style="color:var(--muted)">${esc(w.motto)} · 综合 ${guildScore(w)} · 实力 ${w.power} · 财富 ${w.wealth} · 声誉 ${w.reputation}</small>
          <small style="color:var(--muted)">成员 ${w.members} 人 · 活跃 ${w.depthRange[0]}~${w.depthRange[1]} 层 · ${w.tier === 'major' ? '老牌名门' : '后起之秀'}</small>
        </div>`).join('')}</div>
        <p class="panel-sub" style="margin-top:8px">其余 ${Math.max(0, active.length - top.length)} 家小公会未列入榜上——它们正在夹缝里求生，也可能在某个世界轮次取而代之。</p>
        ${absorbed.length ? `<details style="margin-top:6px"><summary style="cursor:pointer;color:var(--muted);font-size:12px">已被吞并的公会（${absorbed.length}）</summary>
          <div class="row" style="margin-top:6px">${absorbed.slice(-8).map(w => `<span class="tag">${esc(w.name)} → ${esc(all.find(x => x.id === w.absorbedBy)?.name || '?')}</span>`).join('')}</div></details>` : ''}
        <div class="panel-title" style="font-size:13px;margin-top:10px">被扣押的同伴（${(g.captives || []).length}）</div>
        ${(g.captives || []).length ? `<div class="row">${g.captives.map(c => `<span class="tag warn">⛓️ ${esc(c.unit.name)} · 被${esc(c.captor?.name || '掠夺者')}扣押</span>`).join('')}</div>
          <p class="panel-sub">继续探索时可能遇到掠夺者营地，届时可支付赎金、动手抢人或另想办法。</p>`
          : '<p class="panel-sub">暂无同伴被扣押。</p>'}
        <div class="panel-title" style="font-size:13px;margin-top:10px">旧识与名片（${acqs.length}）</div>
        ${acqs.length ? `<div class="grid2">${acqs.map(a => `<div class="item-row" style="align-items:flex-start;flex-direction:column;gap:3px">
          <div><b>${RACES[a.raceId].icon} ${esc(a.name)}</b> <span class="tag">${a.guildId ? esc(a.guildName) : '无公会 · 独立组队'}</span></div>
          <small style="color:var(--muted)">${esc(a.leaderName)} · 羁绊 ${a.bond || 0} · ${Object.keys(a.flags || {}).filter(k => BOND_LABELS[k]).map(k => BOND_LABELS[k]).join(' / ') || '初识'}${a.note ? ' · ' + esc(a.note) : ''}</small>
        </div>`).join('')}</div>` : '<p class="panel-sub">尚未结识任何小队。地牢里偶遇或救援她们，日后再遇便会有新的对话。</p>'}
        <div class="panel-title" style="font-size:13px;margin-top:10px">世界纪事</div>
        ${(g.worldLog || []).slice(0, 7).map(t => `<div class="item-row" style="font-size:11.5px">${esc(t)}</div>`).join('') || '<p class="panel-sub">风平浪静。</p>'}`;
    } else if (tab === 'party') {
      const captives = g.captives || [];
      body = `<p class="panel-sub">当前下潜队伍 ${g.party.length}/${GUILD.partyCap(g.guildLevel) + 1} 人（含主角）；公会名册 ${g.roster.length}/${GUILD.recruitCap(g.guildLevel)} 人。</p>
        <div class="party-strip">${g.party.map(u => this.unitChip(u, true)).join('')}</div>
        <div class="panel-title" style="font-size:13px">公会名册（点击加入/移出下潜队伍）</div>
        ${g.roster.length ? `<div class="party-strip">${g.roster.map(u => this.unitChip(u, g.party.some(x => x.uid === u.uid), true)).join('')}</div>`
          : '<p class="panel-sub">尚无同伴。在地牢里遇到探索小队或救援事件时，实力与魅力足够即可邀请对方加入。</p>'}
        ${captives.length ? `<div class="panel-title" style="font-size:13px;margin-top:8px">⛓️ 被扣押的同伴（${captives.length}）</div>
          <div class="row">${captives.map(c => `<span class="tag warn">${esc(c.unit.name)} · 被${esc(c.captor?.name || '掠夺者')}扣押</span>`).join('')}</div>
          <p class="panel-sub">在地牢中遇到掠夺者营地时，可支付赎金或动手抢回。</p>` : ''}`;
    } else if (tab === 'gear') {
      body = this.renderGear();
    } else {
      body = `<p class="panel-sub">传送门连通已解锁的层数（最高第 ${g.maxUnlockedDepth} 层），点击即可直达。</p>
        <div class="row">${g.maxUnlockedDepth
          ? Array.from({ length: g.maxUnlockedDepth }, (_, i) => i + 1)
              .map(d => `<button class="btn" data-act="travel" data-depth="${d}">第 ${d} 层</button>`).join('')
          : '<span class="tag">尚未解锁任何层，先下潜吧</span>'}</div>`;
    }
    return `<div class="panel-title">🏛️ 地面据点 <span class="tag">${g.wealth} 财富 · ${g.reputation} 声誉</span></div>
      <div class="tabs">${tabs.map(([k, label]) => `<button class="tab ${k === tab ? 'active' : ''}" data-act="surface-tab" data-tab="${k}">${label}</button>`).join('')}</div>
      ${body}
      <div class="row" style="margin-top:12px">
        <button class="btn primary" data-act="descend" data-depth="${g.maxUnlockedDepth + 1}">⬇ 下潜至第 ${g.maxUnlockedDepth + 1} 层</button>
        <button class="btn" data-act="rest">🔥 休整（回满生命法力 + 补满药剂）</button>
      </div>`;
  }

  renderGear() {
    const g = this.game;
    const u = g.party.find(x => x.uid === g.selectedUnitUid) || g.hero;
    const s = unitStats(u);
    const eq = Object.entries(SLOTS).map(([slot, label]) => {
      const it = u.equipment[slot];
      return `<div class="item-row"><span>${label}：${it ? `<span class="q">${esc(it.name)}</span> <small>${it.qualityName}</small>` : '<span style="color:#64748b">空</span>'}</span>
        ${it ? `<small>${it.affixes.map(a => a.label + '+' + (a.pct ? Math.round(a.val * 100) + '%' : a.val)).join(' ')}</small>` : ''}</div>`;
    }).join('');
    const stats = Object.entries(STATS).map(([k, st]) =>
      `<div class="item-row"><span>${st.icon} ${st.name} ${s[k]} <small>${u.freePoints > 0 ? '可分配' : ''}</small></span>
       <button class="btn sm" data-act="alloc" data-stat="${k}" data-uid="${u.uid}" ${u.freePoints <= 0 ? 'disabled' : ''}>+1</button></div>`).join('');
    const skills = Object.entries(SKILLS).filter(([id]) => u.skills.includes(id)).map(([id, sk]) =>
      `<span class="tag good">${sk.icon} ${sk.name} · ${sk.mp}MP / ${sk.cd}回合</span>`).join(' ');
    const learnable = COMMON_SKILL_IDS.filter(id => !u.skills.includes(id)).map(id =>
      `<button class="btn sm" data-act="learn" data-skill="${id}" data-uid="${u.uid}" ${u.skillPoints <= 0 ? 'disabled' : ''}>${SKILLS[id].icon} ${SKILLS[id].name}</button>`).join('');
    return `<div class="row" style="margin-bottom:8px">${g.party.map(x => `<button class="btn sm ${x.uid === u.uid ? 'active' : ''}" data-act="select-unit" data-uid="${x.uid}">${RACES[x.raceId].icon} ${esc(x.name)}</button>`).join('')}</div>
      <div class="row" style="margin-bottom:8px"><span class="tag">Lv.${u.level}</span><span class="tag">经验 ${u.xp}/${xpNeeded(u.level)}</span>
        <span class="tag good">自由属性点 ${u.freePoints}</span><span class="tag gold">技能点 ${u.skillPoints}</span>
        <span class="tag">生命 ${u.hp}/${u.maxHp} · 攻击 ${u.atk} · 防御 ${u.def}</span></div>
      <div class="grid2"><div>${stats}</div><div>${eq}
        <div class="panel-title" style="font-size:12px;margin-top:8px">已学技能</div><div>${skills || '无'}</div>
        ${learnable ? `<div class="panel-title" style="font-size:12px;margin-top:6px">学习通用技能（消耗技能点）</div><div class="row">${learnable}</div>` : ''}
      </div></div>
      <div class="panel-title" style="font-size:12px;margin-top:10px">公共背包（${g.hero.inventory.length} 件）</div>
      ${g.hero.inventory.length ? g.hero.inventory.map(it => `<div class="item-row">
        <span><span class="q" style="color:${QUALITIES.find(q => q.id === it.quality)?.color}">${esc(it.name)}</span> <small>${it.qualityName} · ${SLOTS[it.slot]} · ${it.affixes.map(a => a.label + '+' + (a.pct ? Math.round(a.val * 100) + '%' : a.val)).join(' ')}</small></span>
        <span class="row"><button class="btn sm" data-act="equip" data-uid="${u.uid}" data-item="${it.id}">装备</button>
        <button class="btn sm" data-act="sell" data-item="${it.id}">卖 ${it.value}</button></span></div>`).join('')
        : '<p class="panel-sub">暂无装备，打怪、开宝箱或找商人获取。</p>'}`;
  }

  // ---------- 地牢探索 ----------
  renderDungeon() {
    const g = this.game;
    const canNext = g.pendingFloorClear && g.depth < g.maxUnlockedDepth + 1;
    return `<div class="panel-title">🕳️ 第 ${g.depth} 层 · 探索路径 <span class="tag">队伍实力 ${partyPower(g.party)}</span></div>
      <p class="panel-sub">按顺序推进节点；打完本层全部节点（含 Boss）后解锁下一层。传送机关可一键往返已解锁层与地面。</p>
      <div class="party-strip">${g.party.map(u => this.unitChip(u)).join('')}</div>
      <div class="grid3">${g.nodes.map((n, i) => {
        const [icon, name] = NODE_INFO[n.type] || ['❔', '未知'];
        const locked = i > 0 && !g.nodes[i - 1].done;
        return `<button class="btn ${n.done ? '' : 'primary'}" data-act="node" data-index="${i}" ${n.done || locked ? 'disabled' : ''}
          style="justify-content:flex-start;text-align:left">${icon} ${name}${n.done ? ' ✓' : ''}</button>`;
      }).join('')}</div>
      <div class="row" style="margin-top:10px">
        ${canNext ? `<button class="btn gold" data-act="descend" data-depth="${g.depth + 1}">⬇ 深入第 ${g.depth + 1} 层</button>` : ''}
        ${g.nodes.some(n => n.type === 'portal' && n.done) ? `<button class="btn" data-act="portal">🌀 召唤传送机关</button>` : ''}
        <button class="btn" data-act="surface">↑ 返回地面（放弃本层）</button>
      </div>`;
  }

  // ---------- 回合制战斗 ----------
  renderBattle() {
    const g = this.game, b = g.battle;
    if (!b) return '';
    const cur = g.currentActor();
    const isPlayerTurn = cur && cur.side === 'party' && !b.busy;
    const actor = isPlayerTurn ? cur.unit : null;
    const targetUid = b.targetUid;
    return `<div class="panel-title">⚔️ 第 ${g.depth} 层 · 第 ${b.round} 回合
      <span class="tag ${isPlayerTurn ? 'good' : 'warn'}">${isPlayerTurn ? `${RACES[actor.raceId].icon} ${esc(actor.name)} 行动` : '敌方行动中…'}</span></div>
      <div class="party-strip">${b.enemies.map(e => `<div class="unit-chip ${targetUid === e.uid ? 'sel' : ''}" data-act="select-target" data-uid="${e.uid}"
        style="cursor:pointer;opacity:${e.hp > 0 ? 1 : 0.35}">
        <div>${e.icon} ${esc(e.name)} ${e.boss ? '👑' : ''}${e.charging ? ' ⚡蓄力' : ''}</div>
        <div style="color:#fca5a5">生命 ${e.hp}/${e.maxHp} · 攻 ${e.atk}</div>
        <div class="hpbar"><i style="width:${Math.round(e.hp / e.maxHp * 100)}%;background:#f87171"></i></div></div>`).join('')}</div>
      <div class="party-strip">${g.party.map(u => `<div class="unit-chip ${actor?.uid === u.uid ? 'sel' : ''}" data-act="select-unit" data-uid="${u.uid}">
        <div>${RACES[u.raceId].icon} ${esc(u.name)} ${u.hp <= 0 ? '💀' : ''}</div>
        <div>生命 ${u.hp}/${u.maxHp} · 法力 ${u.mp}/${u.maxMp}</div>
        <div class="hpbar"><i style="width:${Math.round(u.hp / u.maxHp * 100)}%"></i></div>
        <div class="mpbar"><i style="width:${Math.round(u.mp / u.maxMp * 100)}%"></i></div></div>`).join('')}</div>
      ${isPlayerTurn ? `<div class="row">
        <button class="btn primary" data-act="battle-act" data-type="attack">⚔️ 普攻</button>
        <button class="btn" data-act="toggle-skills">✨ 技能</button>
        <button class="btn" data-act="battle-act" data-type="potion" ${g.potions <= 0 ? 'disabled' : ''}>🧪 药剂（${g.potions}）</button>
        <button class="btn" data-act="battle-act" data-type="defend">🛡️ 防御</button>
        ${b.canFlee ? '<button class="btn danger" data-act="battle-act" data-type="flee">🏃 撤退</button>' : ''}
      </div>
      ${this.showSkills ? `<div class="row" style="margin-top:8px">${actor.skills.map(id => {
        const sk = SKILLS[id]; const cd = actor.cooldowns[id] || 0;
        return `<button class="btn sm" data-act="battle-skill" data-skill="${id}" ${cd > 0 || actor.mp < sk.mp ? 'disabled' : ''}
          title="${sk.desc}">${sk.icon} ${sk.name} · ${sk.mp}MP${cd > 0 ? ` (冷却${cd})` : ''}</button>`;
      }).join('')}</div>` : ''}` : ''}
    `;
  }

  // ---------- 随机事件：选择前只呈现行动与代价，不透露结果 ----------
  renderEvent() {
    const g = this.game, ev = g.event;
    if (!ev) return '';
    const squad = ev.squad;
    const flags = squad?.flags || {};
    const bondTags = Object.keys(flags).filter(k => BOND_LABELS[k] && flags[k]).map(k => `<span class="tag">${BOND_LABELS[k]}</span>`).join('');
    const choices = ev.choices || ev.def.choices;
    return `<div class="panel-title">${ev.def.icon} ${ev.def.title}${ev.isReunion ? ' <span class="tag gold">旧识</span>' : ''}</div>
      <div class="dialog-box"><span class="spk">${esc(ev.speaker || '旁白')}</span>${esc(ev.text)}</div>
      ${ev.intro ? `<div class="row" style="margin-bottom:8px"><span class="tag gold">${esc(ev.intro)}</span>
        ${squad ? `<span class="tag ${squad.guildId ? 'good' : ''}">${squad.guildId ? '已有公会' : '无公会 · 独立组队'}</span>` : ''}
        ${bondTags}</div>` : ''}
      <p class="panel-sub" style="margin-bottom:6px">选择前无法预知结果，后果会在此后逐步显现。</p>
      <div class="choice-list">${choices.map((ch, i) => {
        const ok = g.eventOptionAvailable(ch);
        const hints = [];
        if (ch.cost) hints.push(`代价：${ch.cost} 财富`);
        if (ch.requires === 'strong') hints.push('需队伍实力达标');
        if (ch.requires === 'captorPower') hints.push('需整体战力明显高于对方');
        if (ch.raceOnly) hints.push(`${RACES[ch.raceOnly].name}专属`);
        return `<button class="btn choice" data-act="event-choice" data-index="${i}" ${ok ? '' : 'disabled'}>
          <span>${esc(ch.label)}</span><small>${esc(ch.desc)}${hints.length ? ' · ' + hints.join(' · ') : ''}</small></button>`;
      }).join('')}</div>`;
  }

  // ---------- 事件结果揭晓 ----------
  renderEventResult() {
    const r = this.game.eventResult;
    if (!r) return '';
    return `<div class="panel-title">${esc(r.title)} · 结果</div>
      <div class="dialog-box" style="border-left-color:${r.kind === 'warn' ? 'var(--danger)' : r.kind === 'info' ? 'var(--muted)' : 'var(--accent)'}">${esc(r.text)}</div>
      <div class="row"><button class="btn primary" data-act="event-continue">继续探索 →</button></div>`;
  }

  // ---------- 进化 ----------
  renderEvolution() {
    const g = this.game;
    return `<div class="panel-title">🧬 第 ${g.depth} 层 · 无限进化觉醒</div>
      <p class="panel-sub">三选一，效果永久叠加、无次数上限（当前已进化 ${g.hero.evoCount} 次）。</p>
      <div class="grid3">${g.evoChoices.map(e => `<div class="card" data-act="evo" data-id="${e.id}">
        <h4>${e.icon} ${e.name}</h4><p>${e.desc}</p></div>`).join('')}</div>`;
  }

  renderGameOver() {
    const g = this.game;
    return `<div class="panel-title">💀 下潜终止</div>
      <p class="panel-sub">主角倒在第 ${g.depth} 层。最深层记录：${g.maxDepthReached} 层 · 等级 ${g.hero.level} · 进化 ${g.hero.evoCount} 次 · 同伴 ${g.roster.length} 人。</p>
      <div class="row"><button class="btn primary" data-act="revive">回到地面（保留公会与财富的 80%）</button>
      <button class="btn danger" data-act="new-run">重开新档</button></div>`;
  }

  unitChip(u, inParty = true, rosterMode = false) {
    const g = this.game;
    const sel = g.selectedUnitUid === u.uid;
    return `<div class="unit-chip ${sel ? 'sel' : ''}" data-act="${rosterMode ? 'toggle-member' : 'select-unit'}" data-uid="${u.uid}">
      <div>${RACES[u.raceId].icon} ${esc(u.name)} <small>Lv.${u.level}</small></div>
      <div>${rosterMode ? (inParty ? `✓ 已编入队伍 · ❤ ${u.hp}/${u.maxHp}` : '＋ 待命（点击编入）') : `❤ ${u.hp}/${u.maxHp}`}</div>
      ${rosterMode ? '' : `<div class="hpbar"><i style="width:${Math.round(u.hp / u.maxHp * 100)}%"></i></div>`}</div>`;
  }

  renderModal() {
    const g = this.game;
    if (g.portalOpen) {
      this.el.modal.classList.remove('hidden');
      this.el.modal.innerHTML = `<div class="modal-box">
        <div class="panel-title">🌀 层间传送机关</div>
        <p class="panel-sub">机关与地面传送网络相连，可一键传送到已解锁的任意层，或直接返回地面。</p>
        <div class="row">
          <button class="btn gold" data-act="travel" data-depth="0">↑ 返回地面</button>
          ${Array.from({ length: g.maxUnlockedDepth }, (_, i) => i + 1)
            .map(d => `<button class="btn ${d === g.depth ? 'active' : ''}" data-act="travel" data-depth="${d}">第 ${d} 层${d === g.depth ? '（当前）' : ''}</button>`).join('')}
        </div>
        <div class="row" style="margin-top:12px"><button class="btn" data-act="close-modal">关闭</button></div></div>`;
      return;
    }
    if (this.showHelp) {
      this.el.modal.classList.remove('hidden');
      this.el.modal.innerHTML = `<div class="modal-box">
        <div class="panel-title">❔ 玩法说明</div>
        <p class="panel-sub">逐层深入地牢，战斗、事件与进化交替推进；死亡不会抹掉公会与名册。</p>
        <p class="panel-sub"><b>成长：</b>打怪获得经验，等级无上限，每级 3 点自由属性；每 2 级得 1 技能点；每 3 层触发一次无限叠层进化。</p>
        <p class="panel-sub"><b>装备：</b>武器/护甲/饰品三槽，5 种品质，词条随层数变强；地面「整备」里分配属性、学技能与换装备。</p>
        <p class="panel-sub"><b>招募：</b>偶遇小队、救援或并肩退敌时，能否说服对方加入由魅力、财富、声誉、队伍实力、种族特性、既往羁绊与已有同伴数共同决定；选择前不显示成功率，拒绝也不扣声誉。若对方已有公会，会递上名片，日后重逢可借名片展开新的交涉。</p>
        <p class="panel-sub"><b>世界：</b>地牢上下共存二十余家公会，只有前五强会列在榜上，其余小公会仅计入总数，会被前五吞并，也会有新势力补位；地面「世界公会」可查看前五榜、总数、旧识档案与世界纪事。你也可创立并扩建自己的公会，提高「可招募总人数」与「下潜同行人数」。</p>
        <p class="panel-sub"><b>掠夺者：</b>打完怪物后可能有人从暗处抢战利品：不阻拦会被夺走大半（经验不受影响）；阻拦则与其开战。胜利后可放走、缴械、斩杀或逼问，斩杀会与对方所属公会结仇但通常提升声誉；失败则战利品尽失，同伴可能被擒甚至被杀。之后遇到掠夺者营地，可付赎金（需整体战力明显高于对方）、动手抢人、潜入或置之不理。</p>
        <p class="panel-sub"><b>操作：</b>点击节点推进；战斗中先点敌人选目标，再点普攻/技能/药剂/防御；电脑支持拖动旋转与滚轮缩放，手机支持单指拖动旋转、双指捏合缩放。</p>
        <div class="row" style="margin-top:10px"><button class="btn primary" data-act="close-modal">知道了</button></div></div>`;
      return;
    }
    this.el.modal.classList.add('hidden');
    this.el.modal.innerHTML = '';
  }

  action(act, d) {
    const g = this.game;
    switch (act) {
      case 'pick-race': g.start(d.race); break;
      case 'continue': g.state = g.loadedState || (g.depth === 0 ? 'surface' : 'dungeon'); g.sync(); break;
      case 'surface-tab': g.tab = d.tab; this.sync(); break;
      case 'create-guild': g.createGuild(document.getElementById('guild-name')?.value); break;
      case 'upgrade-guild': g.upgradeGuild(); break;
      case 'rest': g.rest(); break;
      case 'descend': g.descend(Number(d.depth)); break;
      case 'toggle-member': g.togglePartyMember(d.uid); break;
      case 'select-unit': g.selectedUnitUid = d.uid; this.sync(); break;
      case 'alloc': g.allocateStat(d.stat, d.uid); break;
      case 'learn': g.learnSkill(d.skill, d.uid); break;
      case 'equip': g.equipItem(d.uid, d.item); break;
      case 'sell': g.sellItem(d.item); break;
      case 'node': g.chooseNode(Number(d.index)); break;
      case 'surface': g.enterSurface(); break;
      case 'portal': g.portalOpen = true; this.sync(); break;
      case 'travel': g.portalOpen = false; g.travelTo(Number(d.depth)); break;
      case 'close-modal': g.portalOpen = false; this.showHelp = false; this.sync(); break;
      case 'select-target': if (g.battle) { g.battle.targetUid = d.uid; this.sync(); } break;
      case 'toggle-skills': this.showSkills = !this.showSkills; this.sync(); break;
      case 'battle-act': g.playerAction(d.type, null, g.battle?.targetUid); break;
      case 'battle-skill': g.playerAction('skill', d.skill, g.battle?.targetUid); this.showSkills = false; break;
      case 'event-choice': g.chooseEventOption(Number(d.index)); break;
      case 'event-continue': g.continueEventResult(); break;
      case 'evo': g.chooseEvolution(d.id); break;
      case 'revive': g.hero.hp = Math.round(g.hero.maxHp * 0.5); g.hero.alive = true; g.enterSurface(); break;
      case 'new-run': localStorage.removeItem('abyss_guild_save_v1'); g.state = 'menu'; g.hero = null; g.sync(); break;
    }
  }
}
