// 深渊行会 · 核心状态机：地面公会 / 逐层探索 / 回合制战斗 / 事件对话 / 无限进化 / 存档
import {
  RACES, STATS, XP_BASE, XP_EXP, xpNeeded, EVOLUTIONS, SLOTS, QUALITIES, SKILLS, COMMON_SKILL_IDS,
  GUILD, EVENTS, generateNodes, generateEncounter, generateItem, createUnit, createCompanion,
  recalcUnit, unitStats, unitPower, partyPower, recruitChance
} from './config.js';

const SAVE_KEY = 'abyss_guild_save_v1';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Game {
  constructor() {
    this.state = 'menu';
    this.world = null;
    this.ui = null;
    this.narrative = [];
    this.toastMsg = '';
    this.saveNotice = '';
    this.tab = 'guild'; // 地面面板标签
    this.selectedUnitUid = null;
    this.portalOpen = false;
    this.battle = null;
    this.event = null;
    this.evoChoices = [];
    this.pendingFloorClear = false;
    this._timer = null;
    this.load();
  }

  attach(world, ui) { this.world = world; this.ui = ui; this.sync(); }

  // ---------- 叙述与同步 ----------
  say(text, speaker = '', type = 'narr') {
    const line = { text, speaker, type };
    this.narrative.push(line);
    if (this.narrative.length > 80) this.narrative.shift();
    this.ui?.narrate(line);
    return line;
  }
  toast(text) { this.toastMsg = text; this.ui?.toast(text); }
  sync() { this.ui?.sync(); this.syncWorld(); }
  syncWorld() {
    if (!this.world) return;
    if (this.state === 'menu') { this.world.setTheme(1, 'dungeon'); this.world.syncUnits([], []); return; }
    this.world.setTheme(this.depth, this.state === 'surface' ? 'surface' : 'dungeon');
    this.world.syncUnits(this.party || [], this.battle?.enemies || []);
  }

  // ---------- 开局与存档 ----------
  start(raceId) {
    const race = RACES[raceId] || RACES.human;
    this.hero = createUnit(raceId, race.name + '旅人', { isHero: true });
    this.party = [this.hero];
    this.roster = [];
    this.guildLevel = 0;
    this.guildName = '';
    this.wealth = 80;
    this.reputation = 0;
    this.potions = 2;
    this.depth = 0;
    this.maxUnlockedDepth = 0;
    this.maxDepthReached = 0;
    this.nodes = [];
    this.nodeIndex = 0;
    this.battle = null;
    this.event = null;
    this.portalOpen = false;
    this.pendingFloorClear = false;
    this.narrative = [];
    this.selectedUnitUid = this.hero.uid;
    this.state = 'surface';
    this.say(`你以${race.name}之身站上地牢入口的石阶。${race.tagline}。`, '旁白', 'title');
    this.say('先整备，再下潜。地面可以创立公会，容纳更多同伴、带更多人同行。', '旁白');
    this.save();
    this.sync();
  }

  save() {
    if (!this.hero) return;
    try {
      const data = {
        hero: this.hero, party: this.party, roster: this.roster, guildLevel: this.guildLevel,
        guildName: this.guildName, wealth: this.wealth, reputation: this.reputation, potions: this.potions,
        depth: this.depth, maxUnlockedDepth: this.maxUnlockedDepth, maxDepthReached: this.maxDepthReached,
        nodes: this.nodes, nodeIndex: this.nodeIndex,
        state: ['menu','gameover','victory'].includes(this.state)
          ? (this.depth === 0 ? 'surface' : 'dungeon') : this.state,
        narrative: this.narrative.slice(-40), selectedUnitUid: this.selectedUnitUid,
        pendingFloorClear: this.pendingFloorClear, eventId: this.event?.def?.id || null,
        evoChoices: this.evoChoices.map(e => e.id)
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) { /* 存储不可用时静默降级 */ }
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d.hero || !d.party) return;
      this.hero = d.hero;
      this.party = d.party;
      this.roster = d.roster || [];
      this.guildLevel = d.guildLevel || 0;
      this.guildName = d.guildName || '';
      this.wealth = d.wealth || 0;
      this.reputation = d.reputation || 0;
      this.potions = d.potions || 0;
      this.depth = d.depth || 0;
      this.maxUnlockedDepth = d.maxUnlockedDepth || 0;
      this.maxDepthReached = d.maxDepthReached || 0;
      this.nodes = d.nodes || [];
      this.nodeIndex = d.nodeIndex || 0;
      this.state = d.state || 'surface';
      this.narrative = d.narrative || [];
      this.selectedUnitUid = d.selectedUnitUid || this.hero.uid;
      this.pendingFloorClear = !!d.pendingFloorClear;
      this.evoChoices = (d.evoChoices || []).map(id => EVOLUTIONS.find(e => e.id === id)).filter(Boolean);
      if (d.eventId) {
        const def = EVENTS.find(e => e.id === d.eventId);
        if (def) this.event = { def, text: def.text(this), speaker: def.speaker, ...(def.build ? def.build(this) : {}) };
      }
      if (this.state === 'battle') this.state = 'dungeon'; // 战斗存档回退到本层，避免复杂队列恢复
      if (this.state === 'event' && !this.event) this.state = 'dungeon';
      if (this.hero.hp <= 0) {
        this.hero.hp = Math.round(this.hero.maxHp * 0.5);
        this.hero.alive = true;
        this.wealth = Math.round(this.wealth * 0.8);
        this.state = 'surface';
        this.depth = 0;
        this.say('上次下潜你倒在深渊里，被同会用绳索拖回地面（损失 20% 财富，生命恢复一半）。', '旁白', 'warn');
      }
      this.loadedState = this.state;
      this.state = 'menu';
      this.saveNotice = '已读取上次进度';
    } catch (e) { /* 存档损坏则忽略 */ }
  }

  backToMenu() { this.save(); this.state = 'menu'; this.sync(); }

  // ---------- 地面 ----------
  enterSurface() {
    this._clearTimer();
    this.depth = 0;
    this.state = 'surface';
    this.portalOpen = false;
    this.battle = null;
    this.event = null;
    this.say('你沿石阶回到地面，风里终于有了泥土的气息。', '旁白');
    this.save();
    this.sync();
  }

  rest() {
    const mult = 1 + (RACES[this.hero.raceId].eventBonus.heal || 0);
    for (const u of this.party) {
      u.hp = Math.min(u.maxHp, u.maxHp);
      u.mp = Math.min(u.maxMp, u.maxMp);
      u.alive = true;
    }
    this.potions = Math.max(this.potions, 2);
    this.say(`队伍在营火旁休整完毕，生命与法力全部恢复。`, '旁白');
    this.save();
    this.sync();
  }

  createGuild(name) {
    if (this.guildLevel > 0) return this.toast('已创立公会');
    if (this.wealth < GUILD.createWealth || this.reputation < GUILD.createRep)
      return this.toast(`需 ${GUILD.createWealth} 财富与 ${GUILD.createRep} 声誉`);
    this.wealth -= GUILD.createWealth;
    this.reputation -= GUILD.createRep;
    this.guildLevel = 1;
    this.guildName = (name || '').trim() || '深渊行会';
    this.say(`【${this.guildName}】正式成立！可招募 ${GUILD.recruitCap(1)} 名同伴，下潜可带 ${GUILD.partyCap(1)} 名同伴。`, '公会宣告', 'good');
    this.save(); this.sync();
  }

  upgradeGuild() {
    if (this.guildLevel <= 0) return this.toast('尚未创立公会');
    const cost = GUILD.upgradeCost(this.guildLevel);
    const rep = GUILD.upgradeRep(this.guildLevel);
    if (this.wealth < cost || this.reputation < rep) return this.toast(`升级需 ${cost} 财富与 ${rep} 声誉`);
    this.wealth -= cost; this.reputation -= rep;
    this.guildLevel++;
    this.say(`【${this.guildName}】扩建至 Lv.${this.guildLevel}：可招募 ${GUILD.recruitCap(this.guildLevel)} 人，下潜同行 ${GUILD.partyCap(this.guildLevel)} 人。`, '公会宣告', 'good');
    this.save(); this.sync();
  }

  // 编队：在地面把名册里的同伴加入/移出下潜队伍
  togglePartyMember(uid) {
    if (this.state !== 'surface') return this.toast('只能在地面编队');
    if (uid === this.hero.uid) return;
    const u = this.roster.find(x => x.uid === uid);
    if (!u) return;
    const cap = GUILD.partyCap(this.guildLevel);
    if (this.party.includes(u)) {
      this.party = this.party.filter(x => x !== u);
      this.say(`${u.name} 留在地面待命。`, '编队');
    } else {
      if (this.party.length - 1 >= cap) return this.toast(`当前最多带 ${cap} 名同伴，扩建公会可提升`);
      this.party.push(u);
      this.say(`${u.name} 加入下潜队伍。`, '编队');
    }
    this.save(); this.sync();
  }

  // ---------- 地牢探索 ----------
  descend(depth) {
    this._clearTimer();
    const target = Math.max(1, Math.min(depth, this.maxUnlockedDepth + 1));
    this.depth = target;
    this.maxUnlockedDepth = Math.max(this.maxUnlockedDepth, target);
    this.maxDepthReached = Math.max(this.maxDepthReached, target);
    this.nodes = generateNodes(target);
    this.nodeIndex = 0;
    this.state = 'dungeon';
    this.battle = null;
    this.event = null;
    this.portalOpen = false;
    this.world?.resetCamera();
    this.say(`第 ${target} 层 · ${['潮湿的石阶与鼠群','骸骨堆砌的回廊','坠星余辉映照的裂隙','熔岩灼烧的深渊回廊'][Math.floor((target - 1) / 4) % 4]}`, '深度记录', 'title');
    if (target % 5 === 0) this.say('空气骤然沉重——这一层有 Boss 守候。', '警告', 'warn');
    this.save(); this.sync();
  }

  chooseNode(index) {
    if (this.state !== 'dungeon') return;
    const n = this.nodes[index];
    if (!n || n.done) return;
    this.nodeIndex = index;
    if (n.type === 'portal') { this.portalOpen = true; this.sync(); return; }
    if (n.type === 'battle' || n.type === 'elite' || n.type === 'boss') {
      this.startBattle(n.type === 'boss' ? 'boss' : n.type === 'elite' ? 'elite' : 'normal', index);
      return;
    }
    if (n.type === 'event') { this.startEvent(index); return; }
    if (n.type === 'treasure') {
      n.done = true;
      const item = generateItem(this.depth, Math.random, Math.random() < this.hero.evo.luck ? 'rare' : null);
      const gold = Math.round((18 + this.depth * 9) * rnd(0.8, 1.3));
      this.hero.inventory.push(item);
      this.addWealth(gold);
      this.say(`宝箱里躺着【${item.name}】与 ${gold} 财富。`, '探索', 'good');
      this.afterNode();
      return;
    }
    if (n.type === 'rest') {
      n.done = true;
      const mult = 1 + (RACES[this.hero.raceId].eventBonus.heal || 0);
      for (const u of this.party) {
        u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.3 * mult));
        u.mp = Math.min(u.maxMp, u.mp + Math.round(u.maxMp * 0.5 * mult));
      }
      this.say('燃料尚足，队伍在安全屋短暂歇脚，恢复了不少体力。', '探索', 'good');
      this.afterNode();
    }
  }

  afterNode() {
    this.save();
    const bossNode = this.nodes.find(n => n.type === 'boss');
    const cleared = this.nodes.every(n => n.done) && (!bossNode || bossNode.done);
    if (cleared) {
      this.pendingFloorClear = true;
      if (this.depth % 3 === 0) {
        this._offerEvolution();
        return;
      }
      this.say(`第 ${this.depth} 层已肃清。可继续深入，或经传送机关返回地面。`, '深度记录', 'good');
    }
    this.sync();
  }

  // ---------- 无限进化 ----------
  _offerEvolution() {
    const pool = [...EVOLUTIONS].sort(() => Math.random() - 0.5).slice(0, 3);
    this.evoChoices = pool;
    this.state = 'evolution';
    this.say(`深层共鸣涌上血脉——第 ${this.depth} 层进化觉醒，选择一项永久叠层。`, '进化', 'title');
    this.sync();
  }

  chooseEvolution(id) {
    if (this.state !== 'evolution') return;
    const evo = EVOLUTIONS.find(e => e.id === id);
    if (!evo || !this.evoChoices.some(e => e.id === id)) return;
    const before = { ...this.hero.evo, stats: { ...this.hero.stats } };
    evo.apply(this.hero);
    this.hero.evoCount++;
    recalcUnit(this.hero);
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.15));
    this.pendingFloorClear = false;
    this.state = 'dungeon';
    this.evoChoices = [];
    this.say(`进化完成：【${evo.name}】已永久生效（累计进化 ${this.hero.evoCount} 次）。${evo.desc}`, '进化', 'good');
    this.save(); this.sync();
  }

  // 传送机关
  travelTo(depth) {
    const target = Number(depth);
    if (target < 0 || target > this.maxUnlockedDepth) return this.toast('该层尚未解锁');
    this.portalOpen = false;
    if (target === 0) { this.enterSurface(); return; }
    this.descend(target);
  }

  // ---------- 回合制战斗 ----------
  startBattle(tier, nodeIdx) {
    this._clearTimer();
    const enemies = generateEncounter(this.depth, tier);
    this.battle = {
      tier, nodeIdx, enemies, queue: [], idx: 0, round: 1, busy: false,
      log: [], canFlee: tier === 'normal', targetUid: enemies[0]?.uid
    };
    this.state = 'battle';
    for (const u of this.party) {
      u.shieldTurns = 0; u.tauntTurns = 0; u.rallyTurns = 0; u.poisonTurns = 0;
      u.shield = 0; u.cooldowns = {};
      u.alive = u.hp > 0;
    }
    if (tier === 'boss' && enemies[0]?.quote) this.say(enemies[0].quote, enemies[0].name, 'boss');
    else this.say(`${enemies.map(e => e.name).join('、')} 挡住了去路！`, '遭遇', 'warn');
    this._buildQueue();
    this.sync();
    this._step();
  }

  _buildQueue() {
    if (!this.battle) return;
    const actors = [
      ...this.party.filter(u => u.alive && u.hp > 0).map(u => ({ uid: u.uid, side: 'party', init: u.init + rnd(0, 2) })),
      ...this.battle.enemies.filter(e => e.alive && e.hp > 0).map(e => ({ uid: e.uid, side: 'enemy', init: 5 + rnd(0, 8) }))
    ];
    actors.sort((a, b) => b.init - a.init);
    this.battle.queue = actors;
    this.battle.idx = 0;
  }

  currentActor() {
    const q = this.battle?.queue;
    if (!q || this.battle.idx >= q.length) return null;
    const cur = q[this.battle.idx];
    const unit = cur.side === 'party' ? this.party.find(u => u.uid === cur.uid) : this.battle.enemies.find(e => e.uid === cur.uid);
    return (unit && unit.hp > 0) ? { ...cur, unit } : null;
  }

  _step() {
    if (this.state !== 'battle' || !this.battle) return;
    if (this._checkBattleEnd()) return;
    let cur = this.currentActor();
    if (!cur) {
      // 回合末：中毒、再生、护盾计时
      this._endOfRound();
      if (this._checkBattleEnd()) return;
      this.battle.round++;
      this._buildQueue();
      cur = this.currentActor();
    }
    if (!cur) return;
    if (cur.side === 'party') {
      this.battle.busy = false;
      this.sync();
    } else {
      this.battle.busy = true;
      this.sync();
      this._timer = setTimeout(() => this._enemyTurn(cur.unit), 420);
    }
  }

  _endOfRound() {
    for (const u of [...this.party, ...this.battle.enemies]) {
      if (u.hp <= 0) continue;
      if (u.poisonTurns > 0) {
        u.poisonTurns--;
        const d = Math.max(1, Math.round(u.maxHp * 0.04));
        u.hp = Math.max(0, u.hp - d);
        this.world?.floatText(`-${d}`, u.uid, '#a3e635');
        if (u.hp <= 0) { u.alive = false; this.say(`${u.name} 因中毒倒下。`, '战报'); }
      }
      if (u.evo?.regen && u.hp > 0) {
        const heal = Math.max(1, Math.round(u.maxHp * u.evo.regen));
        u.hp = Math.min(u.maxHp, u.hp + heal);
        this.world?.floatText(`+${heal}`, u.uid, '#4ade80');
      }
      if (u.shieldTurns > 0) { u.shieldTurns--; if (u.shieldTurns === 0) u.shield = 0; }
      if (u.tauntTurns > 0) u.tauntTurns--;
      if (u.rallyTurns > 0) u.rallyTurns--;
    }
    this.syncWorld();
  }

  _calcDamage(attacker, defender, mult = 1, opts = {}) {
    const isHeroSide = this.party.includes(attacker);
    const evo = isHeroSide ? this.hero.evo : { dmg: 0, critDmg: 0, pierce: 0 };
    let bonus = 1 + (evo.dmg || 0) + (attacker.evo?.dmg || 0);
    if (attacker.rallyTurns > 0) bonus += 0.2;
    if (isHeroSide && attacker.raceId === 'beast') {
      bonus += Math.floor((1 - attacker.hp / attacker.maxHp) * 10) * 0.06;
    }
    const base = (attacker.atk || 10) * mult * bonus;
    const def = Math.max(0, (defender.def || 0) - (evo.pierce || 0) - (opts.pierce || 0));
    let dmg = Math.max(1, base - def) * rnd(0.92, 1.08);
    const crit = !opts.noCrit && Math.random() < (attacker.crit || 0.05);
    if (crit) dmg *= (attacker.critDmg || 1.5) + (evo.critDmg || 0);
    if (!opts.noEvade && Math.random() < (defender.evade || 0)) return { dmg: 0, crit: false, evaded: true };
    // 减伤层
    let reduction = 0;
    if (defender.shieldTurns > 0) reduction += defender.shield || 0.5;
    if (defender.raceId === 'human' && defender.hp / defender.maxHp < 0.4) reduction += 0.25;
    if (defender.tauntTurns > 0 && defender.raceId === 'human') reduction += 0.1;
    dmg *= Math.max(0.15, 1 - reduction);
    return { dmg: Math.max(1, Math.round(dmg)), crit, evaded: false };
  }

  _applyDamage(attacker, defender, res, mult = 1, opts = {}) {
    if (res.evaded) {
      this.say(`${defender.name} 侧身闪开了 ${attacker.name} 的攻击。`, '战报');
      this.world?.floatText('闪避', defender.uid, '#93c5fd');
      return;
    }
    defender.hp = Math.max(0, defender.hp - res.dmg);
    const aliveBefore = defender.alive;
    if (defender.hp <= 0) { defender.alive = false; }
    this.world?.playAction(attacker.uid, defender.uid, opts.skill ? 'skill' : 'attack');
    this.world?.floatText((res.crit ? '暴击 ' : '') + '-' + res.dmg, defender.uid, res.crit ? '#fbbf24' : '#f87171');
    this.say(`${attacker.name} ${opts.skill ? '施放【' + opts.skill + '】' : '发动攻击'}，对 ${defender.name} 造成 ${res.dmg} 点${res.crit ? '暴击' : ''}伤害。`, '战报');
    if (aliveBefore && !defender.alive) {
      this.say(`${defender.name} 倒下了。`, '战报', this.party.includes(defender) ? 'warn' : 'good');
      if (this.party.includes(attacker) && this.hero.evo.lifesteal > 0) {
        const heal = Math.max(1, Math.round(attacker.maxHp * this.hero.evo.lifesteal));
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        this.world?.floatText(`+${heal}`, attacker.uid, '#4ade80');
      }
    }
  }

  // 玩家行动：attack / skill / potion / defend / flee
  playerAction(type, skillId = null, targetUid = null) {
    if (this.state !== 'battle' || !this.battle || this.battle.busy) return;
    const cur = this.currentActor();
    if (!cur || cur.side !== 'party') return;
    const actor = cur.unit;

    if (type === 'flee') {
      if (!this.battle.canFlee) return this.toast('Boss 与精英战无法撤退');
      if (Math.random() < 0.65) {
        this.say(`${actor.name} 掩护队伍撤出了战斗。`, '战报');
        this.battle.enemies.forEach(e => e.alive = false);
        this._finishBattle(false, true);
        return;
      }
      this.say('撤退失败，敌人围了上来！', '战报', 'warn');
    } else if (type === 'defend') {
      actor.shieldTurns = 1;
      actor.shield = 0.5;
      actor.mp = Math.min(actor.maxMp, actor.mp + 3);
      this.say(`${actor.name} 举盾固守，本回合减伤 50% 并回复 3 法力。`, '战报');
      this.world?.floatText('防御', actor.uid, '#93c5fd');
    } else if (type === 'potion') {
      if (this.potions <= 0) return this.toast('没有治疗药剂');
      this.potions--;
      const t = this.party.find(u => u.uid === (targetUid || actor.uid)) || actor;
      const heal = Math.max(12, Math.round(t.maxHp * 0.4));
      t.hp = Math.min(t.maxHp, t.hp + heal);
      t.alive = t.hp > 0;
      this.world?.floatText(`+${heal}`, t.uid, '#4ade80');
      this.say(`${actor.name} 为 ${t.name} 使用治疗药剂，回复 ${heal} 生命。`, '战报', 'good');
    } else if (type === 'skill') {
      const sk = SKILLS[skillId];
      if (!sk || !actor.skills.includes(skillId)) return this.toast('尚未掌握该技能');
      if (actor.cooldowns[skillId] > 0) return this.toast('技能冷却中');
      if (actor.mp < sk.mp) return this.toast('法力不足');
      actor.mp -= sk.mp;
      actor.cooldowns[skillId] = Math.max(1, sk.cd - this.hero.evo.cdr);
      this._useSkill(actor, sk, targetUid);
    } else {
      const target = this.battle.enemies.find(e => e.uid === targetUid && e.hp > 0) || this.battle.enemies.find(e => e.hp > 0);
      if (!target) return;
      const res = this._calcDamage(actor, target, 1);
      this._applyDamage(actor, target, res);
    }
    this._afterPlayerAction();
  }

  _useSkill(actor, sk, targetUid) {
    const aliveEnemies = this.battle.enemies.filter(e => e.hp > 0);
    const target = aliveEnemies.find(e => e.uid === targetUid) || aliveEnemies[0];
    const skMult = 1 + this.hero.evo.skillDmg;
    const sayCast = (t) => this.say(`${actor.name} 施放【${sk.name}】`, '战报', 'skill');
    switch (sk.kind) {
      case 'shield':
        actor.shieldTurns = 2; actor.shield = 0.5;
        actor.hp = Math.min(actor.maxHp, actor.hp + Math.round(actor.maxHp * 0.1));
        this.world?.floatText('圣盾', actor.uid, '#93c5fd');
        sayCast(); this.say('圣盾展开：2 回合减伤 50%，并回复 10% 生命。', '战报', 'good');
        break;
      case 'steal':
        if (target) {
          const res = this._calcDamage(actor, target, 1.9 * skMult, { noEvade: true });
          this._applyDamage(actor, target, res, 1, { skill: sk.name });
          const gain = Math.round(8 + this.depth * 4);
          this.addWealth(gain);
          this.say(`顺手从 ${target.name} 身上掠得 ${gain} 财富。`, '战报', 'good');
        }
        break;
      case 'pierce':
        if (target) {
          const res = this._calcDamage(actor, target, 1.7 * skMult, { pierce: 4 });
          this._applyDamage(actor, target, res, 1, { skill: sk.name });
        }
        break;
      case 'strike':
      case 'poison':
        if (target) {
          const res = this._calcDamage(actor, target, (sk.kind === 'strike' ? 1.5 : 1.1) * skMult);
          this._applyDamage(actor, target, res, 1, { skill: sk.name });
          if (target.hp > 0 && sk.kind === 'poison') { target.poisonTurns = 3; this.say(`${target.name} 中毒了。`, '战报'); }
        }
        break;
      case 'aoe':
        sayCast();
        for (const e of aliveEnemies) {
          const res = this._calcDamage(actor, e, (sk.id === 'arrowRain' ? 0.85 : 0.7) * skMult, { noEvade: true });
          this._applyDamage(actor, e, res, 1, { skill: sk.name });
        }
        break;
      case 'heal': {
        const t = this.party.filter(u => u.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || actor;
        const heal = Math.round(t.maxHp * 0.3 * skMult);
        t.hp = Math.min(t.maxHp, t.hp + heal);
        this.world?.floatText(`+${heal}`, t.uid, '#4ade80');
        sayCast(); this.say(`${t.name} 回复 ${heal} 生命。`, '战报', 'good');
        break;
      }
      case 'taunt':
        actor.tauntTurns = 2; actor.shieldTurns = 2; actor.shield = 0.35;
        for (const e of aliveEnemies) e.tauntedBy = actor.uid;
        sayCast(); this.say('敌方接下来将优先攻击嘲讽者。', '战报');
        break;
      case 'rally':
        for (const u of this.party) if (u.hp > 0) u.rallyTurns = 2;
        sayCast(); this.say('全队伤害提升 20%，持续 2 回合。', '战报', 'good');
        break;
    }
    this.syncWorld();
  }

  _afterPlayerAction() {
    if (this._checkBattleEnd()) return;
    this.battle.idx++;
    this.battle.busy = true;
    this.sync();
    this._timer = setTimeout(() => this._step(), 260);
  }

  _enemyTurn(enemy) {
    if (this.state !== 'battle' || !this.battle || enemy.hp <= 0) { this._step(); return; }
    const alive = this.party.filter(u => u.hp > 0);
    if (!alive.length) { this._checkBattleEnd(); return; }
    let target = alive.find(u => u.uid === enemy.tauntedBy) || pick(alive);
    const mech = enemy.mechanic;

    // Boss 蓄力 / 召唤机制
    if (enemy.charging) {
      enemy.charging = false;
      const res = this._calcDamage(enemy, target, 1.85, { noEvade: true });
      this._applyDamage(enemy, target, res, 1, { skill: '深渊重击' });
      this.say(`${enemy.name} 释放蓄力已满的深渊重击！`, 'Boss', 'warn');
    } else if (mech && (mech === 'summon' || mech === 'both') && Math.random() < 0.25 &&
               this.battle.enemies.filter(e => e.hp > 0).length < 4) {
      const add = generateEncounter(this.depth, 'normal')[0];
      add.name = '织梦残影';
      this.battle.enemies.push(add);
      this.say(`${enemy.name} 撕裂虚空，召唤出 ${add.name}！`, 'Boss', 'warn');
    } else if (mech && (mech === 'charge' || mech === 'both') && Math.random() < 0.3) {
      enemy.charging = true;
      this.say(`${enemy.name} 开始蓄力，下回合将发动毁灭一击！`, '警告', 'warn');
      this.world?.floatText('蓄力中', enemy.uid, '#fbbf24');
    } else if (enemy.poison && Math.random() < 0.3) {
      const res = this._calcDamage(enemy, target, 0.8);
      this._applyDamage(enemy, target, res);
      if (target.hp > 0) { target.poisonTurns = 3; this.say(`${target.name} 中了毒。`, '战报'); }
    } else {
      const res = this._calcDamage(enemy, target, 1);
      this._applyDamage(enemy, target, res);
    }
    this.battle.idx++;
    this.battle.busy = true;
    this.syncWorld();
    if (!this._checkBattleEnd()) {
      this._timer = setTimeout(() => this._step(), 260);
    }
  }

  _checkBattleEnd() {
    if (this.state !== 'battle' || !this.battle) return true;
    if (this.hero.hp <= 0) {
      this._clearTimer();
      this.state = 'gameover';
      this.say('主角倒下了。深渊合拢了石门……但公会仍会记得这次下潜。', '终局', 'warn');
      this.save(); this.sync();
      return true;
    }
    if (this.battle.enemies.every(e => e.hp <= 0)) {
      this._clearTimer();
      const win = this.battle.tier;
      this._finishBattle(true, false, win);
      return true;
    }
    if (this.party.every(u => u.hp <= 0)) {
      this._clearTimer();
      this.state = 'gameover';
      this.save(); this.sync();
      return true;
    }
    return false;
  }

  _finishBattle(victory, fled, tier) {
    const b = this.battle;
    this.battle = null;
    if (victory) {
      const xp = b.enemies.reduce((s, e) => s + e.xp, 0);
      const gold = b.enemies.reduce((s, e) => s + e.wealth, 0);
      this.addWealth(gold);
      this.say(`战斗胜利！获得 ${xp} 经验、${gold} 财富。`, '战报', 'good');
      for (const u of this.party) if (u.hp > 0) this.gainXp(u, xp);
      // 装备掉落
      const dropChance = (tier === 'boss' ? 1 : tier === 'elite' ? 0.65 : 0.32) +
        (RACES[this.hero.raceId].eventBonus.wealth || 0) * 0.3 + this.hero.evo.luck;
      if (Math.random() < dropChance) {
        const q = tier === 'boss' ? pick(['epic', 'legend']) : tier === 'elite' ? pick(['rare', 'epic']) : null;
        const item = generateItem(this.depth, Math.random, q);
        this.hero.inventory.push(item);
        this.say(`战利品：【${item.name}】（${item.qualityName}）已收入背包。`, '战利品', 'good');
      }
      if (tier === 'boss') {
        this.addReputation(20);
        this.say('Boss 已被击溃！深处的封印松动，传送机关已启动。', '深度记录', 'title');
      }
      if (b.nodeIdx !== undefined && this.nodes[b.nodeIdx]) this.nodes[b.nodeIdx].done = true;
    } else if (!fled) {
      this.addReputation(-3);
    }
    this.state = 'dungeon';
    this.afterNode();
  }

  // ---------- 经验与成长 ----------
  gainXp(unit, amount) {
    unit.xp += amount;
    let leveled = 0;
    while (unit.xp >= xpNeeded(unit.level)) {
      unit.xp -= xpNeeded(unit.level);
      unit.level++;
      unit.freePoints += 3;
      unit.skillPoints += (unit.level % 2 === 0 ? 1 : 0);
      unit.mp = unit.maxMp;
      unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(unit.maxHp * 0.3));
      leveled++;
    }
    if (leveled) {
      recalcUnit(unit);
      this.say(`${unit.name} 升到第 ${unit.level} 级！获得 ${leveled * 3} 点自由属性${unit.skillPoints ? '与技能点' : ''}。`, '成长', 'good');
    }
  }

  allocateStat(stat, uid = this.hero.uid) {
    const u = this.party.find(x => x.uid === uid) || this.roster.find(x => x.uid === uid);
    if (!u || u.freePoints <= 0 || !STATS[stat]) return;
    u.freePoints--;
    u.stats[stat]++;
    recalcUnit(u);
    this.save(); this.sync();
  }

  learnSkill(skillId, uid = this.hero.uid) {
    const u = this.party.find(x => x.uid === uid) || this.roster.find(x => x.uid === uid);
    if (!u || u.skillPoints <= 0 || !SKILLS[skillId] || u.skills.includes(skillId)) return;
    if (!COMMON_SKILL_IDS.includes(skillId)) return;
    u.skillPoints--;
    u.skills.push(skillId);
    this.say(`${u.name} 学会了【${SKILLS[skillId].name}】。`, '成长', 'good');
    this.save(); this.sync();
  }

  equipItem(uid, itemId) {
    const u = this.party.find(x => x.uid === uid) || this.roster.find(x => x.uid === uid);
    if (!u) return;
    const idx = this.hero.inventory.findIndex(i => i.id === itemId);
    if (idx < 0) return;
    const item = this.hero.inventory[idx];
    const old = u.equipment[item.slot];
    u.equipment[item.slot] = item;
    if (old) this.hero.inventory.push(old);
    this.hero.inventory.splice(idx, 1);
    recalcUnit(u);
    this.say(`${u.name} 装备了【${item.name}】。`, '整备', 'good');
    this.save(); this.sync();
  }

  sellItem(itemId) {
    const idx = this.hero.inventory.findIndex(i => i.id === itemId);
    if (idx < 0) return;
    const [item] = this.hero.inventory.splice(idx, 1);
    this.addWealth(item.value);
    this.toast(`出售【${item.name}】，获得 ${item.value} 财富`);
    this.save(); this.sync();
  }

  addWealth(n) {
    const bonus = (RACES[this.hero.raceId].eventBonus.wealth || 0) + this.hero.evo.wealth;
    this.wealth += Math.max(0, Math.round(n * (1 + bonus)));
  }
  addReputation(n) {
    const mult = 1 + (n > 0 ? this.hero.evo.rep : 0);
    this.reputation = Math.max(0, this.reputation + Math.round(n * mult));
  }

  // ---------- 随机事件 ----------
  startEvent(nodeIdx) {
    const pool = EVENTS.filter(e => e.minDepth <= this.depth);
    const total = pool.reduce((s, e) => s + e.weight, 0);
    let r = Math.random() * total, def = pool[0];
    for (const e of pool) { r -= e.weight; if (r <= 0) { def = e; break; } }
    const built = def.build ? def.build(this) : {};
    const text = def.text(this);
    this.event = { def, nodeIdx, text, speaker: def.speaker, ...built, resultText: null };
    this.state = 'event';
    this.say(`【${def.title}】${text}`, def.speaker || '旁白', 'event');
    this.sync();
  }

  eventOptionAvailable(ch) {
    if (!this.event) return false;
    if (ch.raceOnly && this.hero.raceId !== ch.raceOnly) return false;
    if (ch.cost && this.wealth < ch.cost) return false;
    if (ch.requires === 'strong' && this.event.candidate) {
      if (partyPower(this.party) < this.event.candidate.targetPower) return false;
    }
    return true;
  }

  chooseEventOption(index) {
    if (this.state !== 'event' || !this.event) return;
    const ev = this.event;
    const ch = ev.def.choices[index];
    if (!ch || !this.eventOptionAvailable(ch)) return;
    if (ch.cost) this.wealth -= ch.cost;
    const d = this.depth;
    let result = '';
    let kind = 'good';

    switch (ch.outcome) {
      case 'recruit':
        result = this._tryRecruit(ev.candidate, 0, 0);
        if (result.startsWith('招募失败')) kind = 'warn';
        break;
      case 'recruitTrade':
        result = this._tryRecruit(ev.candidate, 0.16, 0);
        if (result.startsWith('招募失败')) kind = 'warn';
        break;
      case 'spar': {
        const strong = partyPower(this.party) >= ev.candidate.targetPower;
        if (strong) {
          this.addReputation(6);
          result = this._tryRecruit(ev.candidate, 0.22, 0);
        } else { result = '切磋中你略逊一筹，对方笑着收剑离去。声誉 -2。'; this.addReputation(-2); kind = 'warn'; }
        break;
      }
      case 'rescueRecruit':
        this.addReputation(8);
        result = `石柱被挪开，被困者得救了。${this._tryRecruit(ev.candidate, ch.key === 'dig' ? 0.12 : 0.06, 0)}`;
        break;
      case 'rescueRecruitBeast':
        this.addReputation(4);
        result = `你以兽族的方式震慑全场，${ev.candidate.name} 反倒敬重起你的力量。${this._tryRecruit(ev.candidate, 0.22, 0)}`;
        break;
      case 'rescueRecruitElf':
        this.addReputation(6);
        this.addXpAll(20 + d * 8);
        result = `林间低语抚平了对方的伤痛。${this._tryRecruit(ev.candidate, 0.18, 0)}`;
        break;
      case 'rescueSupply':
        this.wealth -= 15; this.addReputation(6);
        result = '你留下干粮与药剂，对方在火光里朝你低头致意。声誉 +6。';
        break;
      case 'ignore':
        this.addReputation(-8);
        result = '敲击声在身后渐渐微弱。声誉 -8。'; kind = 'warn';
        break;
      case 'loot':
        this.addWealth(25 + d * 8); this.addReputation(-6);
        result = `你取走了地图与钱袋（+${25 + d * 8} 财富），但声誉 -6。`;
        break;
      case 'search':
        this.addWealth(20 + d * 7);
        if (Math.random() < 0.28) {
          result = `搜得 ${20 + d * 7} 财富，却惊动了埋伏的敌人！`;
          this.event = null; this.state = 'dungeon';
          this.startBattle('normal', ev.nodeIdx);
          return;
        }
        result = `翻出 ${20 + d * 7} 财富与一小袋干粮。`;
        break;
      case 'read':
        this.addXpAll(22 + d * 10);
        result = `日志里记着深层怪物的习性，队伍获得 ${22 + d * 10} 经验。`;
        break;
      case 'rest':
        this.healParty(0.25);
        result = '火光短暂地暖了暖手脚，全队回复 25% 生命与法力。';
        break;
      case 'altarGold':
        if (Math.random() < 0.5) { this.hero.stats[pick(['str','agi','vit','cha'])]++; recalcUnit(this.hero); result = '晶体融入掌心，一项永久属性提升了。'; }
        else { this.hero.skillPoints++; result = '铭文流入脑海，获得 1 点技能点。'; }
        break;
      case 'altarBlood':
        this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.85));
        this.addXpAll(45 + d * 18);
        result = `鲜血沿着刻痕渗下，队伍获得 ${45 + d * 18} 经验。`;
        break;
      case 'altarSteal':
        this.addWealth(65 + d * 12);
        result = `你利落地抠走晶体，换得 ${65 + d * 12} 财富；祭坛发出低沉的嗡鸣……`;
        if (Math.random() < 0.4) { this.event = null; this.state = 'dungeon'; this.startBattle('elite', ev.nodeIdx); return; }
        break;
      case 'springHeal':
        this.healParty(0.4); result = '泉水清冽，全队回复 40% 生命与法力。'; break;
      case 'springElf':
        this.healParty(1); this.addReputation(5);
        result = '泉灵从水底升起，为全队拂去伤痛（生命法力回满，声誉 +5）。'; break;
      case 'springWish':
        this.addWealth(30 + d * 6); this.hero.freePoints++;
        result = '硬币沉入泉底，回响带来 1 点自由属性点与些许财富。'; break;
      case 'caravanLoot':
        this.addWealth(35 + d * 10);
        this.hero.inventory.push(generateItem(d, Math.random));
        result = `清点出 ${35 + d * 10} 财富与一件装备。`;
        break;
      case 'caravanEscort':
        this.addReputation(10); this.addXpAll(25 + d * 8);
        result = '你把幸存者护到上层通道，声誉 +10。';
        break;
      case 'caravanHuman':
        this.addReputation(12); this.addWealth(45 + d * 8);
        result = '凭人族商契，商会按规矩给了酬谢（声誉 +12，财富增加）。';
        break;
      case 'trapDash': {
        const agi = unitStats(this.hero).agi;
        if (Math.random() < Math.min(0.9, 0.35 + agi * 0.035)) result = '你贴着弩孔掠过，毫发无伤。';
        else { this.hero.hp = Math.max(1, this.hero.hp - Math.round(this.hero.maxHp * 0.18)); result = '一枝冷箭擦过肩头，损失 18% 生命。'; kind = 'warn'; }
        break;
      }
      case 'trapGoblin':
        this.addWealth(40 + d * 8); result = `哥布林熟练拆下机关零件，顺手换得 ${40 + d * 8} 财富。`; break;
      case 'trapTank':
        this.hero.hp = Math.max(1, this.hero.hp - Math.round(this.hero.maxHp * 0.08));
        result = '护具吃下了大半箭雨，仅受轻伤。'; break;
      case 'merchantBuy':
        this.hero.inventory.push(generateItem(d + 1, Math.random, 'uncommon'));
        result = '斗篷下递出一件泛着微光的装备。'; break;
      case 'merchantPotion':
        this.potions += 2; result = '购得 2 瓶治疗药剂。'; break;
      case 'merchantHaggle':
        this.wealth += 22;
        this.hero.inventory.push(generateItem(d + 1, Math.random, 'rare'));
        result = '一番讨价还价后，你半价拿下稀有装备还找回零头。'; break;
      case 'mageFree':
        this.hero.skillPoints += 2; this.addXpAll(30 + d * 10);
        result = '老人落地，留下两枚技能符文与一段关于深层的口诀。'; break;
      case 'mageBeast':
        this.hero.stats.str += 2; this.hero.skillPoints += 1; recalcUnit(this.hero);
        result = '锁链应声崩断，术士以秘法淬炼了你的筋骨（力量 +2，技能点 +1）。'; break;
      case 'mageDeal':
        this.hero.skillPoints += 2; result = '以药剂换得两记失传法术（技能点 +2）。'; break;
      case 'memoryRead':
        this.addXpAll(28 + d * 10); this.hero.freePoints += 1;
        result = '无数前人的人生在脑中闪过，获得经验与 1 点自由属性点。'; break;
      case 'memoryCarve':
        this.addReputation(8); result = '凿子落石，你的名字排在了最新一行。声誉 +8。'; break;
      case 'forkLeft':
        this.addWealth(18 + d * 5); this.healParty(0.15);
        result = '左路有一处废弃火堆，你补充了物资并稍作休整。'; break;
      case 'forkRight':
        result = '你踏入黑暗，前方传来鳞片摩擦石壁的声音……';
        this.event = null; this.state = 'dungeon';
        this.startBattle('elite', ev.nodeIdx);
        return;
      case 'forkElf':
        this.addWealth(35 + d * 8); this.addReputation(4);
        result = '你循着足迹找到前人遗落的包裹，避开了伏击。'; break;
      default:
        result = '你沉默地转身，继续前行。';
    }
    this.say(result, ev.def.title, kind);
    if (this.nodes[ev.nodeIdx]) this.nodes[ev.nodeIdx].done = true;
    this.event = null;
    this.state = 'dungeon';
    this.afterNode();
  }

  // 招募判定核心：实力门槛 + 魅力/财富/声誉/种族 + 公会规模
  _tryRecruit(candidate, bonus, cost) {
    if (!candidate) return '对方没有加入的意向。';
    const chance = recruitChance(this, candidate, bonus);
    const cap = GUILD.recruitCap(this.guildLevel);
    const partyCap = GUILD.partyCap(this.guildLevel);
    const roll = Math.random();
    this.say(`招募判定：成功率 ${Math.round(chance * 100)}%（魅力 ${unitStats(this.hero).cha} · 财富 ${this.wealth} · 声誉 ${this.reputation} · 队伍实力 ${partyPower(this.party)} / 要求 ${candidate.targetPower}）`, '判定', 'info');
    if (roll >= chance) {
      this.addReputation(-2);
      return `招募失败，${candidate.name} 婉拒了邀请（声誉 -2）。`;
    }
    if (this.roster.length >= cap) {
      return `招募成功，但公会名册已满（${cap} 人），${candidate.name} 只能握手道别。`;
    }
    candidate.hp = candidate.maxHp; candidate.mp = candidate.maxMp;
    this.roster.push(candidate);
    if (this.party.length - 1 < partyCap) this.party.push(candidate);
    this.addReputation(4);
    return `招募成功！${candidate.name} 加入${this.party.includes(candidate) ? '下潜队伍' : '公会名册（可在地面编队）'}。`;
  }

  addXpAll(n) { for (const u of this.party) this.gainXp(u, n); }
  healParty(ratio) {
    const mult = 1 + (RACES[this.hero.raceId].eventBonus.heal || 0);
    for (const u of this.party) {
      u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * ratio * mult));
      u.mp = Math.min(u.maxMp, u.mp + Math.round(u.maxMp * ratio * mult));
    }
    this.syncWorld();
  }

  _clearTimer() { if (this._timer) { clearTimeout(this._timer); this._timer = null; } }
}
