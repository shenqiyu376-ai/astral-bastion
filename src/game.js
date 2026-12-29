// 深渊行会 · 核心状态机：地面公会 / 逐层探索 / 回合制战斗 / 事件对话 / 无限进化 / 存档
import {
  RACES, STATS, XP_BASE, XP_EXP, xpNeeded, EVOLUTIONS, SLOTS, QUALITIES, SKILLS, COMMON_SKILL_IDS,
  GUILD, EVENTS, generateNodes, generateEncounter, generateItem, createUnit, createCompanion,
  recalcUnit, unitStats, unitPower, partyPower, recruitChance,
  createInitialWorldGuilds, createSquadProfile, squadIntro, BOND_LABELS, reunionChoices,
  WORLD_GUILD_TEMPLATES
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
    this.eventResult = null;
    this.pendingBattle = null;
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
    this.eventResult = null;
    this.pendingBattle = null;
    this.portalOpen = false;
    this.pendingFloorClear = false;
    this.narrative = [];
    this.selectedUnitUid = this.hero.uid;
    this.worldGuilds = createInitialWorldGuilds();
    this.acquaintances = {};
    this.worldTurn = 0;
    this.worldLog = ['地牢入口的石碑上，五家公会的徽记并列而立：铁誓佣兵团、苍翠之环、灰烬牙、金鳞商会、星帷秘会。'];
    this.flags = {};
    this.state = 'surface';
    this.say(`你以${race.name}之身站上地牢入口的石阶。${race.tagline}。`, '旁白', 'title');
    this.say('先整备，再下潜。地面已有数家公会各自经营，彼此竞争不断；你也可以在地面创立自己的公会。', '旁白');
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
        eventResult: this.eventResult, pendingBattle: this.pendingBattle,
        worldGuilds: this.worldGuilds, acquaintances: this.acquaintances,
        worldTurn: this.worldTurn, worldLog: this.worldLog, flags: this.flags,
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
      this.worldGuilds = d.worldGuilds || createInitialWorldGuilds();
      this.acquaintances = d.acquaintances || {};
      this.worldTurn = d.worldTurn || 0;
      this.worldLog = d.worldLog || [];
      this.flags = d.flags || {};
      this.eventResult = d.eventResult || null;
      this.pendingBattle = d.pendingBattle || null;
      this.state = d.state || 'surface';
      this.narrative = d.narrative || [];
      this.selectedUnitUid = d.selectedUnitUid || this.hero.uid;
      this.pendingFloorClear = !!d.pendingFloorClear;
      this.evoChoices = (d.evoChoices || []).map(id => EVOLUTIONS.find(e => e.id === id)).filter(Boolean);
      if (d.eventId) {
        const def = EVENTS.find(e => e.id === d.eventId);
        if (def) {
          const built = def.build ? def.build(this) : {};
          this.event = { def, nodeIdx: this.nodeIndex, text: def.text(this, built), speaker: def.speaker, ...built };
        }
      }
      if (this.state === 'battle') this.state = 'dungeon'; // 战斗存档回退到本层，避免复杂队列恢复
      if (this.state === 'event' && !this.event) this.state = 'dungeon';
      if (this.state === 'eventResult' && !this.eventResult) this.state = 'dungeon';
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

  // ---------- 世界公会演化与小队记忆 ----------
  _worldGuild(id) { return (this.worldGuilds || []).find(g => g.id === id); }

  _worldLog(text) {
    this.worldLog = this.worldLog || [];
    this.worldLog.unshift(`[W${this.worldTurn}] ${text}`);
    if (this.worldLog.length > 24) this.worldLog.length = 24;
  }

  adjustGuildRelation(id, delta, note = '') {
    const guild = this._worldGuild(id);
    if (!guild) return;
    guild.relation = Math.max(-4, Math.min(4, (guild.relation || 0) + delta));
    if (note) this._worldLog(note);
  }

  // 在世界层推进一次竞争：数值围绕区间温和波动，强弱之间发生吞并/争夺/衰落
  tickWorld(reason = '探索') {
    this.worldTurn = (this.worldTurn || 0) + 1;
    const active = (this.worldGuilds || []).filter(g => g.status === 'active');
    for (const g of active) {
      g.age = (g.age || 0) + 1;
      g.power = Math.max(55, Math.min(420 + this.worldTurn * 3,
        g.power + Math.round((Math.random() - 0.47) * 18)));
      g.wealth = Math.max(40, Math.round(g.wealth * (0.96 + Math.random() * 0.09)));
      g.reputation = Math.max(0, g.reputation + Math.round((Math.random() - 0.48) * 4));
      // 声誉高的玩家会逐渐被友好公会接纳
      if (g.stance === 'friendly' && this.reputation >= 20 && Math.random() < 0.2) g.relation = Math.min(4, g.relation + 1);
      if (g.stance === 'rival' && this.reputation >= 40 && Math.random() < 0.15) g.relation = Math.max(-4, g.relation - 1);
    }
    if (active.length >= 2 && Math.random() < 0.42) {
      const a = pick(active), others = active.filter(x => x !== a), b = pick(others);
      const [winner, loser] = a.power >= b.power ? [a, b] : [b, a];
      const loot = Math.round(loser.wealth * 0.08);
      winner.wealth += loot; loser.wealth = Math.max(40, loser.wealth - loot);
      winner.power += 6; loser.power = Math.max(50, loser.power - 8);
      const kind = Math.random();
      if (kind < 0.35) {
        this._worldLog(`【${winner.name}】与【${loser.name}】争夺深层通道，前者占了上风。`);
      } else if (kind < 0.65) {
        loser.reputation = Math.max(0, loser.reputation - 3);
        this._worldLog(`【${winner.name}】截下【${loser.name}】的补给线，后者声势渐弱。`);
      } else {
        winner.reputation += 2;
        this._worldLog(`【${winner.name}】公开悬赏【${loser.name}】的巡逻队，两家关系转紧。`);
      }
      // 弱势公会可能被吞并，但世界始终保留至少 3 家活跃公会
      if (active.length > 3 && loser.power < 68 && (loser.age || 0) > 4 && Math.random() < 0.35) {
        loser.status = 'absorbed';
        this._worldLog(`【${winner.name}】吞并了式微的【${loser.name}】，其残部分散加入各家。`);
      }
    }
    // 至少 3 家活跃公会：空缺时由新势力补位，保证名片与竞争永不枯竭
    if (active.filter(g => g.status === 'active').length < 3) {
      const seed = pick(WORLD_GUILD_TEMPLATES);
      const newcomer = { ...seed, id: 'wg_new_' + this.worldTurn, status: 'active', age: 0,
        power: 110, wealth: 180, reputation: 16, relation: 0 };
      this.worldGuilds.push(newcomer);
      this._worldLog(`新公会【${newcomer.name}】在深渊入口竖起旗帜，接替了旧势力的空位。`);
    }
  }

  // 把小队写入长期记忆；后续同类事件按档案解锁额外选项
  rememberSquad(squad, flag = null, deltaBond = 0, note = '') {
    if (!squad || !squad.id) return null;
    this.acquaintances = this.acquaintances || {};
    let acq = this.acquaintances[squad.id];
    if (!acq) {
      acq = {
        ...squad,
        flags: { ...(squad.flags || {}) },
        bond: squad.bond || 0,
        firstDepth: squad.firstDepth || this.depth,
        lastDepth: this.depth,
        lastSeenTurn: this.worldTurn || 0,
        note: ''
      };
      this.acquaintances[squad.id] = acq;
    }
    if (flag) acq.flags[flag] = true;
    if (deltaBond) acq.bond = Math.max(0, Math.min(10, (acq.bond || 0) + deltaBond));
    if (note) acq.note = note;
    acq.lastDepth = this.depth;
    acq.lastSeenTurn = this.worldTurn || 0;
    return acq;
  }

  _pickAcquaintance() {
    const pool = Object.values(this.acquaintances || {}).filter(a =>
      !a.flags?.joined && a.lastSeenTurn < (this.worldTurn || 0));
    if (!pool.length) return null;
    const near = pool.filter(a => Math.abs((a.lastDepth || 0) - this.depth) <= 6);
    return pick(near.length ? near : pool);
  }

  // 有公会小队拒绝邀请时递上名片：不降声誉，并抬高对应公会关系
  _handCard(squad) {
    if (!squad?.guildId) return '';
    this.rememberSquad(squad, 'cardGiven', 1, '递上了所属公会名片');
    this.adjustGuildRelation(squad.guildId, 1, `【${squad.guildName}】的${squad.name}向你们递出公会名片，双方留下一线缘分。`);
    return `对方并未因被拒而生隙，反而递上一张压着【${squad.guildName}】火漆的名片：「若改日想谈，凭这个来找我们。」`;
  }

  // ---------- 地面 ----------
  enterSurface() {
    this._clearTimer();
    this.depth = 0;
    this.state = 'surface';
    this.portalOpen = false;
    this.battle = null;
    this.event = null;
    this.eventResult = null;
    this.pendingBattle = null;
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
    this.tickWorld('下潜');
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
      this.tickWorld('清层');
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

  // ---------- 随机事件：选项不泄露结果，结果单独揭示 ----------
  startEvent(nodeIdx) {
    const pool = EVENTS.filter(e => e.minDepth <= this.depth && (!e.available || e.available(this)));
    const total = pool.reduce((s, e) => s + e.weight, 0);
    let r = Math.random() * total, def = pool[0];
    for (const e of pool) { r -= e.weight; if (r <= 0) { def = e; break; } }
    let acq = null;
    if (def.reunionOnly) acq = this._pickAcquaintance();
    else if (def.squadEvent && Object.keys(this.acquaintances || {}).length && Math.random() < 0.38) {
      acq = this._pickAcquaintance();
    }
    const built = def.build ? def.build(this, acq) : {};
    const text = def.text(this, built);
    this.event = { def, nodeIdx, text, speaker: def.speaker, ...built };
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

  // 记录小队羁绊并同步到当前事件上下文，保证连续选项都能读到既往 flag
  _flagSquad(ev, flag, bond = 1, note = '') {
    if (!ev?.squad) return null;
    const acq = this.rememberSquad(ev.squad, flag, bond, note);
    ev.squad = acq;
    if (ev.candidate) ev.candidate.squadId = acq.id;
    return acq;
  }

  _squadOf(ev) {
    return ev?.squad || (ev?.candidate?.squadId ? this.acquaintances?.[ev.candidate.squadId] : null);
  }

  _queueBattle(tier, nodeIdx) { this.pendingBattle = { tier, nodeIdx }; }

  chooseEventOption(index) {
    if (this.state !== 'event' || !this.event) return;
    const ev = this.event;
    const choices = ev.choices || ev.def.choices;
    const ch = choices[index];
    if (!ch || !this.eventOptionAvailable(ch)) return;
    if (ch.cost) this.wealth -= ch.cost;
    const d = this.depth;
    const guild = ev.targetGuild || this._worldGuild(ev.squad?.guildId);
    let result = '';
    let kind = 'good';

    switch (ch.outcome) {
      // ===== 招募与拒绝（有公会递名片、不降声誉） =====
      case 'recruit':
        result = this._tryRecruit(ev.candidate, ev.isReunion ? 0.10 : 0, { squad: this._squadOf(ev) });
        if (result.startsWith('招募失败')) kind = 'info';
        break;
      case 'recruitTrade':
        result = this._tryRecruit(ev.candidate, 0.16, { squad: this._squadOf(ev) });
        if (result.startsWith('招募失败')) kind = 'info';
        break;
      case 'spar':
      case 'campSpar':
        if (partyPower(this.party) >= ev.candidate.targetPower) {
          this.addReputation(5); this.addXpAll(16 + d * 6);
          this.healParty(0.1);
          this._flagSquad(ev, 'sharedFire', 1, '切磋后彼此认可');
          result = `几招过后对方收了兵器，笑着承认你们更有章法（声誉 +5，队伍获得经验）。`;
          result += ' ' + this._tryRecruit(ev.candidate, ch.outcome === 'spar' ? 0.22 : 0.10, { squad: this._squadOf(ev) });
        } else {
          this.hero.hp = Math.max(1, this.hero.hp - Math.round(this.hero.maxHp * 0.08));
          this._flagSquad(ev, 'sharedFire', 1, '切磋中落了下风，却给了对方好印象');
          result = '几招下来你略逊一筹，对方收剑扶了你一把，没再提高下（轻伤，但彼此记住了名号）。';
          kind = 'info';
        }
        break;
      case 'rescueRecruit':
        this.addReputation(8);
        this._flagSquad(ev, 'rescued', 2, '从塌方中救出了这支小队');
        result = `石柱被挪开，被困者得救了（声誉 +8）。${this._tryRecruit(ev.candidate, ch.key === 'dig' ? 0.12 : 0.06, { squad: this._squadOf(ev) })}`;
        break;
      case 'rescueRecruitBeast':
        this.addReputation(4);
        this._flagSquad(ev, 'rescued', 2, '以兽族的强势救出了对方');
        result = `你一声低吼震开乱石，${ev.candidate.name} 反倒敬重起你的力量。${this._tryRecruit(ev.candidate, 0.22, { squad: this._squadOf(ev) })}`;
        break;
      case 'rescueRecruitElf':
        this.addReputation(6); this.addXpAll(20 + d * 8);
        this._flagSquad(ev, 'rescued', 2, '以自然之力疗愈了对方');
        result = `林间低语抚平了伤痛（经验增加、声誉 +6）。${this._tryRecruit(ev.candidate, 0.18, { squad: this._squadOf(ev) })}`;
        break;
      case 'rescueSupply':
        this.wealth = Math.max(0, this.wealth - 15); this.addReputation(6);
        this._flagSquad(ev, 'helped', 1, '给被困者留下过补给');
        result = '你把干粮与药剂顺石缝递了进去。火光里，有人朝你低头致意（声誉 +6）。';
        break;
      case 'ignore':
        this.addReputation(-8);
        result = '敲击声在身后渐渐微弱。你记住了那个方向，却没回头（声誉 -8）。'; kind = 'warn';
        break;
      case 'loot':
        this.addWealth(25 + d * 8); this.addReputation(-6);
        result = `你取走了地图与钱袋（财富增加），但这份行径传了出去（声誉 -6）。`; kind = 'warn';
        break;

      // ===== 小队遭围攻、篝火、争夺 =====
      case 'helpSquadRecruit': {
        this.addReputation(6); this.addXpAll(18 + d * 6);
        const acq = this._flagSquad(ev, 'helped', 2, '并肩击退了围攻她们的深渊兽');
        result = `两下夹击把怪物逼回暗处。${ev.squad.name} 收起兵刃，领队按着伤口向你行了一礼（声誉 +6，经验增加）。`;
        result += ' ' + this._tryRecruit(ev.candidate, 0.12 + (acq?.bond || 0) * 0.02, { squad: acq });
        break;
      }
      case 'squadWatch':
        this._flagSquad(ev, 'watched', 0, '曾在混战中保持旁观');
        result = '石门后，喊杀声一点点被石壁吞没。等再推门时，只剩焦黑的火把与拖痕。'; kind = 'info';
        break;
      case 'squadRob': {
        const gain = 40 + d * 10;
        this.addWealth(gain); this.addReputation(-8);
        this._flagSquad(ev, 'betrayed', 2, '趁她们被围攻时取走了行囊');
        if (ev.squad?.guildId) this.adjustGuildRelation(ev.squad.guildId, -2, `有人认出你们趁火打劫了【${ev.squad.guildName}】的小队。`);
        result = `你从混战边缘卷走了行囊（+${gain} 财富），但那支小队记住了你们的脸（声誉 -8）。`; kind = 'warn';
        break;
      }
      case 'campShare':
        this.healParty(0.15); this.addXpAll(14 + d * 4);
        this._flagSquad(ev, 'sharedFire', 1, '在篝火旁交换过深层情报');
        result = '火光里各自摊开路线与见闻，队伍稍作恢复，也摸清了几处暗门的走法。';
        break;
      case 'campTrade':
        this.addWealth(18 + d * 5); this.potions += 1;
        this.hero.inventory.push(generateItem(d, Math.random));
        this._flagSquad(ev, 'traded', 1, '与对方做成一笔物资交易');
        result = '以 spare 物资换来一件器物、一瓶药剂和几枚钱，双方都觉得划算。'.replace('spare ', '');
        break;
      case 'rivalYield':
        this._flagSquad(ev, 'sharedFire', 1, '在遗物之争中主动让了一步');
        result = '你退回阴影里，让对方取走了匣中之物。她们临走时多看了你一眼，没把刀收得太急。'; kind = 'info';
        break;
      case 'rivalBid':
        this._flagSquad(ev, 'traded', 1, '以财富买下了争议遗物');
        this.hero.inventory.push(generateItem(d + 1, Math.random, 'rare'));
        result = '你把钱袋搁在石匣边，对方掂了掂分量，把遗物推了过来。';
        break;
      case 'rivalContest':
        result = '两边同时按住刀柄，石匣被碰落，暗处传来成群爪声……';
        this._flagSquad(ev, 'betrayed', 1, '为争遗物与对方动了手');
        this._queueBattle('elite', ev.nodeIdx);
        break;
      case 'rivalPropose': {
        const item = generateItem(d + 1, Math.random, 'uncommon');
        this.hero.inventory.push(item); this.addWealth(20 + d * 4);
        const acq = this._flagSquad(ev, 'traded', 2, '与对方合分了一件遗物');
        result = `双方各退半步，合力启匣，分了遗物与钱（【${item.name}】已入背包）。${this._tryRecruit(ev.candidate, 0.08, { squad: acq })}`;
        break;
      }

      // ===== 公会信使、使节、脱队者 =====
      case 'messengerEscort':
        this.addReputation(7); this.addWealth(24 + d * 6);
        this.adjustGuildRelation(guild?.id, 2, `你替【${guild?.name}】护送了密函到上层联络点。`);
        this.flags.messengerAlly = guild?.id;
        result = `信使在联络点前终于撑不住倒下，密函完好交接。【${guild?.name}】记下了这份人情（声誉 +7，财富增加）。`;
        break;
      case 'messengerIntercept':
        this.addWealth(35 + d * 7); this.addReputation(-4);
        this.adjustGuildRelation(guild?.id, -2, `有人发现你拆了【${guild?.name}】的火漆密函。`);
        this.addXpAll(12 + d * 3);
        result = `火漆下的字迹牵出几处深层坐标与巡逻换班（经验与财富增加），但密函终究没送到（声誉 -4）。`;
        break;
      case 'messengerIgnore':
        this.addReputation(-1);
        result = '你把他挪到避风的石凹里，留下半壶水，其余没再过问。'; kind = 'info';
        break;
      case 'envoyAccept':
        this.addWealth(30 + d * 5); this.potions += 1;
        this.adjustGuildRelation(guild?.id, 1, `你接下了【${guild?.name}】递来的名片与条件。`);
        result = `名片压在掌心，对方开出一份预付款与补给（财富增加、药剂 +1）。【${guild?.name}】把你记成了可以谈的人。`;
        break;
      case 'envoyCounter':
        this.addXpAll(20 + d * 6);
        this.flags.envoyAsked = true;
        result = '使节沉默片刻，把这一层几支队伍与公会的消长和盘托出，权当回答（经验增加）。';
        break;
      case 'envoyDecline':
        result = '你抬手挡回名片，径直走向石阶。使节没有再拦，只在身后记下了你的装束。'; kind = 'info';
        break;
      case 'deserterShelter': {
        this.adjustGuildRelation(guild?.id, -2, `你收留了【${guild?.name}】的脱队者，原公会颇有微词。`);
        result = `你替他卸下残留的旧徽记。${this._tryRecruit(ev.candidate, 0.10, { squad: ev.squad })}`;
        break;
      }
      case 'deserterReturn':
        this.addReputation(5); this.addWealth(16 + d * 4);
        this.adjustGuildRelation(guild?.id, 2, `你按契约把脱队者交还【${guild?.name}】。`);
        result = `你把他领回上层交接点。【${guild?.name}】按规矩付了酬劳（声誉 +5，财富增加）。`;
        break;
      case 'deserterRansom':
        this.addWealth(42 + d * 8); this.addReputation(-5);
        this.adjustGuildRelation(guild?.id, -1, `你在【${guild?.name}】的脱队者身上索要了带路费。`);
        result = `对方摸出钱袋换了一条生路（财富增加），但这笔买卖没能让任何人体面（声誉 -5）。`; kind = 'warn';
        break;

      // ===== 旧识重逢的额外选项 =====
      case 'reunionTalk':
        this.addXpAll(12 + d * 4);
        this._flagSquad(ev, 'intel', 1, '重逢时交换了本层路线');
        result = `话匣子一开，${ev.squad.name} 把这几层新出现的怪物与公会动向说了一遍（经验增加）。`;
        break;
      case 'reunionAid':
        this.healParty(0.2); this.addXpAll(16 + d * 5);
        this._flagSquad(ev, 'helped', 1, '重逢后并肩走了一段');
        result = `两段路程并成一段，彼此照应着越过几处险地，队伍顺势缓了口气（生命法力恢复、经验增加）。`;
        break;
      case 'reunionRecruit':
      case 'reunionRetry':
        this._flagSquad(ev, 'helped', 1);
        result = this._tryRecruit(ev.candidate, ch.outcome === 'reunionRecruit' ? 0.22 : 0.16, { squad: ev.squad });
        if (result.startsWith('招募失败')) kind = 'info';
        break;
      case 'reunionFight':
        this._flagSquad(ev, 'helped', 1, '把侧翼托付给了旧识');
        result = '她们应声占住侧翼，替你们挡下两轮突袭。这份信任比任何契约都结实（羁绊加深）。';
        this.addXpAll(18 + d * 6);
        break;
      case 'reunionCard': {
        const wg = this._worldGuild(ev.squad?.guildId);
        this.adjustGuildRelation(ev.squad.guildId, 1, `你凭${ev.squad.name}递来的名片向【${wg?.name}】传了话。`);
        this.addReputation(3);
        result = `${ev.squad.candidate.name}替你把那张名片转呈了上去。【${wg?.name}】回了一句「随时可谈」（声誉 +3，公会关系改善）。`;
        break;
      }
      case 'reunionVisit': {
        const wg = this._worldGuild(ev.squad?.guildId);
        this.addWealth(38 + d * 8); this.potions += 2; this.addReputation(4);
        this.adjustGuildRelation(ev.squad.guildId, 1, `经${ev.squad.name}引荐，你拜访了【${wg?.name}】的联络点。`);
        result = `联络点里备了热汤与补给，还附了一份深层地图（财富与药剂增加，声誉 +4）。`;
        break;
      }
      case 'reunionFeud':
        this._flagSquad(ev, 'betrayed', -1, '把旧账摊开谈过');
        if (Math.random() < 0.5) {
          this.addReputation(3);
          result = '话说到明处，对方收起戒备，旧账就此翻篇（声誉 +3）。';
        } else {
          this.addReputation(-3);
          result = '谈崩了。对方把刀扣回鞘里，转身消失在拐角（声誉 -3）。'; kind = 'warn';
        }
        break;

      // ===== 原有遗迹事件（结果只在选中后揭晓） =====
      case 'search': {
        const gain = 20 + d * 7;
        this.addWealth(gain);
        if (Math.random() < 0.28) {
          result = `翻出 ${gain} 财富，却惊动了埋伏在帐后的东西……`;
          this._queueBattle('normal', ev.nodeIdx);
        } else result = `翻出 ${gain} 财富与一小袋干粮。`;
        break;
      }
      case 'read':
        this.addXpAll(22 + d * 10);
        result = `日志里记着深层怪物的习性，队伍获得 ${22 + d * 10} 经验。`; break;
      case 'rest':
        this.healParty(0.25);
        result = '火光短暂地暖了暖手脚，全队回复 25% 生命与法力。'; break;
      case 'altarGold':
        if (Math.random() < 0.5) { this.hero.stats[pick(['str','agi','vit','cha'])]++; recalcUnit(this.hero); result = '晶体融入掌心，一项永久属性提升了。'; }
        else { this.hero.skillPoints++; result = '铭文流入脑海，获得 1 点技能点。'; }
        break;
      case 'altarBlood':
        this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.85));
        this.addXpAll(45 + d * 18);
        result = `鲜血沿着刻痕渗下，队伍获得 ${45 + d * 18} 经验。`; break;
      case 'altarSteal':
        this.addWealth(65 + d * 12);
        result = `你利落地抠走晶体，换得 ${65 + d * 12} 财富；祭坛发出低沉的嗡鸣……`;
        if (Math.random() < 0.4) { this._queueBattle('elite', ev.nodeIdx); result += ' 石壁后传来沉重的脚步。'; }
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
        result = `清点出 ${35 + d * 10} 财富与一件装备。`; break;
      case 'caravanEscort':
        this.addReputation(10); this.addXpAll(25 + d * 8);
        result = '你把幸存者护到上层通道，声誉 +10。'; break;
      case 'caravanHuman':
        this.addReputation(12); this.addWealth(45 + d * 8);
        result = '凭人族商契，商会按规矩给了酬谢（声誉 +12，财富增加）。'; break;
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
        this._queueBattle('elite', ev.nodeIdx); break;
      case 'forkElf':
        this.addWealth(35 + d * 8); this.addReputation(4);
        result = '你循着足迹找到前人遗落的包裹，避开了伏击。'; break;

      // ===== 新增遗迹与势力事件 =====
      case 'libraryStudy':
        this.addXpAll(35 + d * 12); this.hero.freePoints += 1;
        this.flags.pactLore = true;
        result = '残卷里藏着前人对「层非尽头」的注解，队伍获得经验与 1 点自由属性点。'; break;
      case 'libraryCopy':
        this.hero.skillPoints += 1; this.addWealth(20 + d * 4);
        result = '抄下几页仍可辨认的咒式，获得 1 点技能点与一些旧币。'; break;
      case 'libraryBurn':
        this.addReputation(-5); this.addXpAll(20 + d * 6);
        result = '火舌卷起发霉的羊皮，烟里浮出几段残响（经验增加，但毁弃典籍的消息传了出去，声誉 -5）。'; kind = 'warn'; break;
      case 'crystalMine':
        this.addWealth(45 + d * 9);
        result = `敲下几根外缘晶簇，换得 ${45 + d * 9} 财富。`; break;
      case 'crystalLeave':
        this.healParty(0.12); this.addReputation(2);
        result = '你没有惊动它。嗡鸣渐缓，队伍莫名沉静下来（少量恢复，声誉 +2）。'; break;
      case 'crystalElf':
        this.hero.skillPoints += 1; this.healParty(0.25);
        result = '嗡鸣与你的低语叠成一线，晶簇让开一条通路（回复与技能点 +1）。'; break;
      case 'crystalGoblin':
        this.addWealth(85 + d * 14); this._queueBattle('normal', ev.nodeIdx);
        result = `你专挑晶脉最密处撬动，先是得手（+${85 + d * 14} 财富），随即整面岩壁震颤起来……`; break;
      case 'forgeTemper': {
        const item = generateItem(d + 1, Math.random, 'uncommon');
        this.hero.inventory.push(item);
        result = `余火把兵器重淬一遍，【${item.name}】从铁砧上成形。`; break;
      }
      case 'forgeMelt':
        this.addWealth(50 + d * 10);
        result = `熔下的金属铸成锭子，换得 ${50 + d * 10} 财富。`; break;
      case 'forgeRepair':
        this.healParty(0.3); this.potions = Math.max(this.potions, 2);
        result = '扣环与护板被重新铆紧，队伍顺带整了整行装（回复 30%，药剂补至至少 2 瓶）。'; break;
      case 'echoCall':
        this.addXpAll(25 + d * 8);
        this.addReputation(Math.random() < 0.5 ? 3 : -2);
        result = '回声比你多答了一句，像替谁补完了没说完的话（经验增加，余音在传播中变了味）。'; break;
      case 'echoListen':
        if (Math.random() < 0.45) { this.hero.freePoints += 1; result = '你听清了一段极轻的旧誓，某件事忽然通透了（自由属性点 +1）。'; }
        else { this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.92)); result = '听见自己的声音从很远处折回，带上一丝不属于你的疲惫（轻微损失）。'; kind = 'info'; }
        break;
      case 'echoBeast':
        this.hero.stats.str += 2; recalcUnit(this.hero); this.addXpAll(20 + d * 6);
        result = '长啸撞碎回声，圆顶落下一层灰，筋骨反倒被震得更有力（力量 +2，经验增加）。'; break;
      case 'ossuaryBury':
        this.addReputation(9); this.healParty(0.15);
        result = '你拢齐散骨，把断环徽记朝内摆正（声誉 +9，队伍稍作恢复）。'; break;
      case 'ossuaryLoot':
        this.addWealth(40 + d * 8); this.addReputation(-5);
        if (Math.random() < 0.35) this._queueBattle('normal', ev.nodeIdx);
        result = `从骨堆里拾出尚可用的器物（+${40 + d * 8} 财富），骨墙随之塌了一角（声誉 -5）。`; kind = 'warn'; break;
      case 'ossuaryRead': {
        const hint = this.flags.pactLore ? '你认出它与藏书室那句旧誓同源' : '断环是某家早期公会留下的记号';
        this.addXpAll(30 + d * 10);
        result = `${hint}，一段被抹去的下潜史浮出轮廓（经验增加）。`; break;
      }
      case 'brokerBounty': {
        const target = ev.targetGuild;
        this.addWealth(55 + d * 10); this.addReputation(3);
        this.adjustGuildRelation(target?.id, -2, `你接下掮客悬赏，袭击了【${target?.name}】的巡逻队。`);
        result = `巡逻队被逼退，掮客按约结账（财富增加、声誉 +3），但【${target?.name}】把你们列上了名单。`; break;
      }
      case 'brokerIntel':
        this.addXpAll(28 + d * 9);
        this.flags.brokerIntel = true;
        result = `羊皮背面记着各公会活跃层与近期消长，队伍摸清了局势（经验增加，世界情报已更新）。`; break;
      case 'brokerSell':
        this.addWealth(35 + d * 8); this.addReputation(-3);
        result = `你写下几支小队的动向换了一笔钱（财富增加），这笔账迟早会传回地牢里（声誉 -3）。`; kind = 'warn'; break;
      case 'refugeFeed':
        this.potions = Math.max(0, this.potions - 1); this.addReputation(8);
        this._flagSquad(ev, 'helped', 1, '分过干粮与药剂给避难者');
        result = '火堆重新亮起来，几个人终于缓过气（分出 1 瓶药剂，声誉 +8）。'; break;
      case 'refugeRecruit':
        this._flagSquad(ev, 'helped', 1, '在避难者中向带剑者发出邀请');
        result = this._tryRecruit(ev.candidate, 0.10, { squad: ev.squad });
        if (result.startsWith('招募失败')) kind = 'info';
        break;
      case 'refugeReport': {
        const wg = pick((this.worldGuilds || []).filter(x => x.status === 'active'));
        this.addReputation(4); this.addWealth(20 + d * 5);
        this.adjustGuildRelation(wg?.id, 2, `你向【${wg?.name}】报信，处置了石拱下的避难者。`);
        result = `【${wg?.name}】的人很快赶来接管了石拱（声誉 +4，财富增加），避难者被带走了。`; kind = 'info'; break;
      }
      case 'wellPurify':
        this.potions = Math.max(0, this.potions - 1); this.addReputation(7); this.healParty(0.2);
        result = '绿膜一点点褪去，水潭重新变清（耗 1 瓶药剂，全队恢复、声誉 +7）。'; break;
      case 'wellDrink':
        if (Math.random() < 0.5) { this.healParty(0.35); result = '水竟是甜的，队伍精神一振（回复 35%）。'; }
        else { this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.82)); this.hero.poisonTurns = 2; result = '喉头一紧，绿意顺着血往上爬（损失生命并中毒）。'; kind = 'warn'; }
        break;
      case 'wellBlame': {
        const wg = pick((this.worldGuilds || []).filter(x => x.status === 'active'));
        this.addReputation(-6);
        this.adjustGuildRelation(wg?.id, -2, `有人在投毒水潭边发现了【${wg?.name}】的伪徽记。`);
        result = `你用炭条补上【${wg?.name}】的记号，挑起了猜疑（声誉 -6，两家关系转恶）。`; kind = 'warn'; break;
      }
      case 'pactBlood':
        this.flags.pactSworn = 'blood';
        for (const k of ['str','agi','vit','cha']) this.hero.stats[k]++;
        recalcUnit(this.hero); this.addReputation(6);
        result = '血印沁入石纹，旧誓认下了你（全属性 +1，声誉 +6）。'; break;
      case 'pactOath':
        this.flags.pactSworn = 'oath'; this.hero.freePoints += 2; this.addReputation(3);
        result = '你念完誓词却没留痕，石门自行让开半寸（自由属性点 +2，声誉 +3）。'; break;
      case 'pactBreak':
        this.flags.pactBroken = true; this.addWealth(70 + d * 12); this.addReputation(-6);
        result = `凿痕崩落，石匣里滚出一堆旧币（+${70 + d * 12} 财富），但门后传来一声很长的叹息（声誉 -6）。`; kind = 'warn'; break;
      case 'mirrorGaze':
        if (Math.random() < 0.5) { this.hero.freePoints += 1; result = '镜中的你先一步抬眼，把某种决断递了过来（自由属性点 +1）。'; }
        else { this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.9)); result = '镜面骤冷，你像被抽走了一口气（轻微损失）。'; kind = 'info'; }
        break;
      case 'mirrorOffer': {
        const eqKeys = Object.keys(this.hero.equipment).filter(k => this.hero.equipment[k]);
        if (eqKeys.length) {
          const k = pick(eqKeys); const old = this.hero.equipment[k]; this.hero.equipment[k] = null;
          recalcUnit(this.hero);
          this.hero.inventory.push(generateItem(d + 2, Math.random, 'epic'));
          result = `【${old.name}】沉入黑水，水面浮起一件更锋利的器物（史诗装备）。`;
        } else {
          this.addWealth(30 + d * 6);
          result = '你没什么可舍的，便投了一枚钱；镜中影像朝你点了点头（财富增加）。';
        }
        break;
      }
      case 'mirrorElf':
        this.hero.skillPoints += 1; this.addXpAll(30 + d * 9);
        result = '镜中之影开口，答的是你还没问出口的问题（技能点 +1，经验增加）。'; break;
      case 'bellRing':
        this.addReputation(5); this.addXpAll(22 + d * 7);
        this._queueBattle('elite', ev.nodeIdx);
        result = '钟声撞开层层回响，远处顿时亮起成片红眼（声誉 +5，经验增加），但敌群也被唤来了……'; break;
      case 'bellSilent':
        this.addWealth(40 + d * 8);
        result = `你卸下钟舌收好，石室重归死寂（变卖铜件得 ${40 + d * 8} 财富）。`; break;
      case 'bellHuman':
        this.addReputation(5); this.hero.freePoints += 1;
        result = '裂纹排成旧铸印的序码，你据此读懂了钟声所指的安全路线（自由属性点 +1，声誉 +5）。'; break;

      case 'leave':
        this._flagSquad(ev, 'parted', 0);
        result = '彼此点头致意，火把各自没入不同的拐角。这段路就此分开，但名字留在了心里。'; kind = 'info';
        break;
      default:
        result = '你沉默地转身，继续前行。'; kind = 'info';
    }
    this.say(result, ev.def.title, kind);
    if (this.nodes[ev.nodeIdx]) this.nodes[ev.nodeIdx].done = true;
    this.event = null;
    this.eventResult = { title: ev.def.title, text: result, kind };
    this.state = 'eventResult';
    this.save();
    this.sync();
  }

  continueEventResult() {
    if (this.state !== 'eventResult') return;
    const b = this.pendingBattle;
    this.eventResult = null;
    this.pendingBattle = null;
    this.state = 'dungeon';
    if (b) { this.startBattle(b.tier, b.nodeIdx); return; }
    this.afterNode();
  }

  // 招募判定核心：实力门槛 + 魅力/财富/声誉/种族 + 公会规模
  // 拒绝邀请不再是道德过失：不降声誉；有公会的小队会递上名片，并写入长期记忆供日后重逢
  _tryRecruit(candidate, bonus, opts = {}) {
    if (!candidate) return '对方没有加入的意向。';
    const squad = opts.squad || (candidate.squadId ? this.acquaintances?.[candidate.squadId] : null);
    const chance = recruitChance(this, candidate, bonus) + Math.min(0.18, (squad?.bond || 0) * 0.025);
    const cap = GUILD.recruitCap(this.guildLevel);
    const partyCap = GUILD.partyCap(this.guildLevel);
    const roll = Math.random();
    this.say(`招募判定已结算（魅力 ${unitStats(this.hero).cha} · 财富 ${this.wealth} · 声誉 ${this.reputation} · 队伍实力 ${partyPower(this.party)}）`, '判定', 'info');
    if (roll >= Math.max(0.05, Math.min(0.92, chance))) {
      if (squad?.guildId) {
        this.rememberSquad(squad, 'refused', 1, '婉拒了入队邀请，但递上了公会名片');
        return `招募失败，${candidate.name} 婉拒了邀请。${this._handCard(squad)}`;
      }
      if (squad) this.rememberSquad(squad, 'refused', 1, '婉拒了入队邀请，留了日后再谈的余地');
      return `招募失败，${candidate.name} 婉拒了邀请，却记下了同行的情分——日后若再相遇，或许还有别的话可说。`;
    }
    if (this.roster.length >= cap) {
      if (squad?.guildId) return `招募本已成功，但公会名册已满（${cap} 人），${candidate.name} 只能握手道别。${this._handCard(squad)}`;
      if (squad) this.rememberSquad(squad, 'refused', 1, '本愿加入，但你的公会名册已满');
      return `招募本已成功，但公会名册已满（${cap} 人），${candidate.name} 只能握手道别。`;
    }
    candidate.hp = candidate.maxHp; candidate.mp = candidate.maxMp;
    this.roster.push(candidate);
    if (this.party.length - 1 < partyCap) this.party.push(candidate);
    this.addReputation(4);
    if (squad) {
      squad.flags.joined = true;
      delete this.acquaintances[squad.id];
      if (squad.guildId) this.adjustGuildRelation(squad.guildId, -1, `【${squad.guildName}】的成员${candidate.name}转投了你们。`);
    }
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
