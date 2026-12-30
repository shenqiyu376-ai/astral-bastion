// 深渊行会 · 核心状态机：地面公会 / 逐层探索 / 回合制战斗 / 事件对话 / 无限进化 / 存档
import {
  RACES, STATS, XP_BASE, XP_EXP, xpNeeded, EVOLUTIONS, SLOTS, QUALITIES, SKILLS, COMMON_SKILL_IDS,
  GUILD, EVENTS, generateNodes, generateEncounter, generateItem, createUnit, createCompanion,
  recalcUnit, unitStats, unitPower, partyPower, recruitChance,
  createInitialWorldGuilds, createSquadProfile, squadIntro, BOND_LABELS, reunionChoices,
  WORLD_GUILD_TEMPLATES, LOOTER, createLooterSquad, looterIntro, generateLooterEnemies,
  activeWorldGuilds, rankedWorldGuilds, guildScore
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
    this.captives = [];
    this.looters = {};
    this.pendingLoot = null;
    this.activeLooter = null;
    this.lootAmbushCooldown = 0;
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
  sync() { this._normalizeParty(); this.ui?.sync(); this.syncWorld(); }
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
    this.captives = [];
    this.looters = {};
    this.pendingLoot = null;
    this.activeLooter = null;
    this.lootAmbushCooldown = 0;
    this.worldLog = [`地牢入口的石碑上，${this.worldGuilds.length} 面公会旗帜并立：铁誓佣兵团、苍翠之环、灰烬牙、金鳞商会、星帷秘会占据前五榜，其余小公会挤在夹缝里求生。`];
    this.flags = {};
    this.state = 'surface';
    this.say(`你以${race.name}之身站上地牢入口的石阶。${race.tagline}。`, '旁白', 'title');
    this.say('先整备，再下潜。地牢上下有二十余家公会在竞争，前五强霸榜，小公会随时可能被吞并；你也可以在地面创立自己的公会。', '旁白');
    this.save();
    this.sync();
  }

  save() {
    if (!this.hero) return;
    this._normalizeParty();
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
        captives: this.captives, looters: this.looters, pendingLoot: this.pendingLoot,
        activeLooter: this.activeLooter, lootAmbushCooldown: this.lootAmbushCooldown,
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
      this.roster = d.roster || [];
      this.party = d.party || [this.hero];
      this._normalizeParty();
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
      this.worldGuilds = this._migrateWorldGuilds(d.worldGuilds);
      this.acquaintances = d.acquaintances || {};
      this.worldTurn = d.worldTurn || 0;
      this.worldLog = d.worldLog || [];
      this.flags = d.flags || {};
      this.captives = d.captives || [];
      this.looters = d.looters || {};
      this.pendingLoot = d.pendingLoot || null;
      this.activeLooter = d.activeLooter || null;
      this.lootAmbushCooldown = d.lootAmbushCooldown || 0;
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
          try {
            let built = null;
            if (!def.available || def.available(this)) {
              if (def.reunionOnly) {
                const acq = this._pickAcquaintance();
                if (acq) built = def.build(this, acq);
              } else {
                const acq = (def.squadEvent && Object.keys(this.acquaintances || {}).length) ? this._pickAcquaintance() : null;
                built = def.build ? def.build(this, acq) : {};
              }
            }
            if (built && (!built.choices || built.choices.length || !['captiveRansom', 'reunionSquad'].includes(def.id))) {
              this.event = { def, nodeIdx: this.nodeIndex, text: def.text(this, built), speaker: def.speaker, ...built };
            }
          } catch (e) { this.event = null; }
        } else if (d.eventId === 'lootAmbush' && this.pendingLoot) {
          this._showLootAmbushEvent(this.pendingLoot, true);
        } else if (d.eventId === 'lootDisposal' && this.activeLooter && this.pendingLoot) {
          this._showLootDisposalEvent(this.activeLooter, this.pendingLoot, true);
        }
      }
      if (!this.party.some(u => u.uid === this.selectedUnitUid)) this.selectedUnitUid = this.hero.uid;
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

  // 队伍/名册归一化：按 uid 去重并对齐对象引用，修复读档后同一队员被重复编入的问题
  _normalizeParty() {
    if (!this.hero) return;
    const seen = new Set();
    const roster = [];
    for (const u of (this.roster || [])) {
      if (!u || !u.uid || u.uid === this.hero.uid || seen.has(u.uid)) continue;
      seen.add(u.uid);
      roster.push(u);
    }
    const party = [this.hero];
    const inParty = new Set([this.hero.uid]);
    for (const p of (this.party || [])) {
      if (!p || !p.uid || p.uid === this.hero.uid || inParty.has(p.uid)) continue;
      let member = roster.find(r => r.uid === p.uid);
      if (!member) {
        // 旧存档里可能只存在于队伍、不在名册：补入名册
        roster.push(p); seen.add(p.uid); member = p;
      }
      inParty.add(member.uid);
      party.push(member);
    }
    this.roster = roster;
    this.party = party;
    if (!this.selectedUnitUid || !party.some(u => u.uid === this.selectedUnitUid)) {
      this.selectedUnitUid = this.hero.uid;
    }
  }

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

  // 在世界层推进一次竞争：数值波动，前五与其余公会争夺，小公会被吞并，新血补位
  tickWorld(reason = '探索') {
    this.worldTurn = (this.worldTurn || 0) + 1;
    const active = activeWorldGuilds(this);
    // 1) 日常波动：小公会起伏更大
    for (const g of active) {
      g.age = (g.age || 0) + 1;
      const isSmall = g.tier !== 'major';
      const drift = isSmall ? 16 : 12;
      g.power = Math.max(24, Math.min(420 + this.worldTurn * 3,
        g.power + Math.round((Math.random() - 0.46) * drift)));
      g.wealth = Math.max(24, Math.round(g.wealth * (0.95 + Math.random() * 0.10)));
      g.reputation = Math.max(0, g.reputation + Math.round((Math.random() - 0.48) * 4));
      // 声誉高的玩家会逐渐被友好公会接纳
      if (g.stance === 'friendly' && this.reputation >= 20 && Math.random() < 0.2) g.relation = Math.min(4, g.relation + 1);
      if (g.stance === 'rival' && this.reputation >= 40 && Math.random() < 0.15) g.relation = Math.max(-4, g.relation - 1);
    }
    // 2) 前五强榜：榜上公会互相争夺资源（改变排名，不直接消失）
    const top = rankedWorldGuilds(this, 5);
    if (top.length >= 2 && Math.random() < 0.34) {
      const a = pick(top), b = pick(top.filter(x => x.id !== a.id));
      if (b) {
        const [winner, loser] = (a.power || 0) >= (b.power || 0) ? [a, b] : [b, a];
        const loot = Math.round((loser.wealth || 0) * 0.06);
        winner.wealth += loot; loser.wealth = Math.max(24, loser.wealth - loot);
        winner.power += 5; loser.power = Math.max(24, loser.power - 4);
        const kind = Math.random();
        if (kind < 0.4) this._worldLog(`【${winner.name}】与【${loser.name}】争夺深层通道，${winner.name}占了上风。`);
        else if (kind < 0.7) { loser.reputation = Math.max(0, loser.reputation - 2); this._worldLog(`【${winner.name}】截下【${loser.name}】的补给线，后者声势渐弱。`); }
        else { winner.reputation += 1; this._worldLog(`【${winner.name}】公开悬赏【${loser.name}】的巡逻队，两家关系转紧。`); }
      }
    }
    // 3) 吞并：榜外的小公会若实力差距过大，会被前五中的一家吞并（老牌名门只争夺、不消失）
    const topIds = new Set(top.map(g => g.id));
    const outsiders = active.filter(g => !topIds.has(g.id) && g.tier !== 'major');
    if (top.length && outsiders.length && Math.random() < 0.62) {
      const weakest = [...outsiders].sort((a, b) => guildScore(a) - guildScore(b)).slice(0, Math.max(3, Math.floor(outsiders.length * 0.4)));
      const target = pick(weakest);
      const gap = Math.max(0, 1 - (target.power || 1) / Math.max(1, top[0].power || 1));
      const chance = Math.min(0.46, 0.09 + gap * 0.45);
      if ((target.age || 0) >= 2 && Math.random() < chance) {
        const absorberPool = [...top].sort((a, b) => guildScore(b) - guildScore(a)).slice(0, 3);
        this._absorbGuild(pick(absorberPool), target);
      }
    }
    // 4) 新小公会补位：世界始终有新鲜势力，但总数会随吞并/新生而波动
    const remaining = activeWorldGuilds(this).length;
    if (remaining < 22 && Math.random() < (remaining < 15 ? 0.8 : 0.38)) {
      const newcomer = this._spawnSmallGuild();
      if (newcomer) this._worldLog(`新公会【${newcomer.name}】在深渊入口竖起旗帜，重新划分了底层的生意。`);
    }
    // 5) 人质风险：被无视过的人质可能遭残暴掠夺者毒手
    if ((this.captives || []).length) {
      const kept = [];
      for (const cap of this.captives) {
        const risk = cap.captor?.brutal ? 0.14 : 0.03;
        if ((cap.ignored || 0) > 0 && Math.random() < risk) {
          this._worldLog(`【${cap.captor?.name || '掠夺者'}】失去耐心，${cap.unit.name} 被处决。`);
          this.say(`噩耗传来：${cap.unit.name} 被${cap.captor?.name || '掠夺者'}杀害了。`, '人质', 'warn');
        } else {
          cap.turns = (cap.turns || 0) + 1;
          kept.push(cap);
        }
      }
      this.captives = kept;
    }
  }

  _absorbGuild(winner, loser) {
    if (!winner || !loser || winner.id === loser.id) return;
    loser.status = 'absorbed';
    loser.absorbedBy = winner.id;
    loser.absorbedByTurn = this.worldTurn;
    loser.absorbedTurn = this.worldTurn;
    const men = Math.max(1, Math.ceil((loser.members || 5) * 0.5));
    winner.members = (winner.members || 0) + men;
    winner.power += Math.round((loser.power || 0) * 0.4);
    winner.wealth += Math.round((loser.wealth || 0) * 0.5);
    winner.reputation += 1;
    this._worldLog(`【${winner.name}】吞并了【${loser.name}】，收编 ${men} 人，实力大涨。`);
    this.say(`【${winner.name}】吞并了【${loser.name}】，世界格局生变。`, '世界纪事', 'info');
  }

  _spawnSmallGuild() {
    const all = this.worldGuilds || [];
    const used = new Set(all.map(g => g.id));
    const smalls = WORLD_GUILD_TEMPLATES.filter(t => t.tier !== 'major');
    const fresh = smalls.filter(t => !used.has(t.id));
    const seed = pick(fresh.length ? fresh : smalls);
    const id = `wg_new_${this.worldTurn}_${all.length}`;
    const baseName = fresh.length ? seed.name : `${seed.name}·新旗`;
    let name = baseName, n = 2;
    while (all.some(x => x.name === name)) { name = `${baseName}${n}`; n++; }
    const guild = {
      ...seed, id, name, tier: 'small', status: 'active', age: 0, foundedTurn: this.worldTurn,
      power: Math.round(seed.power * (0.9 + Math.random() * 0.25)),
      wealth: Math.round(seed.wealth * (0.9 + Math.random() * 0.2)),
      reputation: Math.max(1, seed.reputation - 2 + Math.floor(Math.random() * 3)),
      relation: 0, absorbedBy: null, absorbedTurn: null
    };
    this.worldGuilds.push(guild);
    return guild;
  }

  _migrateWorldGuilds(list) {
    if (!Array.isArray(list) || !list.length) return createInitialWorldGuilds();
    const tpl = new Map(WORLD_GUILD_TEMPLATES.map(t => [t.id, t]));
    const known = new Set(list.map(g => g.id));
    const merged = list.map(g => {
      const t = tpl.get(g.id);
      return { ...(t || {}), ...g, tier: g.tier || (t?.tier || 'small'), status: g.status || 'active', age: g.age || 0 };
    });
    // 旧版存档只有五家：补齐其余小公会，保证存在可被吞并的对象
    for (const t of WORLD_GUILD_TEMPLATES) {
      if (!known.has(t.id)) merged.push({ ...t, status: 'active', age: 0, foundedTurn: 0, absorbedBy: null, absorbedTurn: null });
    }
    return merged;
  }

  _rememberLooter(looter, status = 'atLarge') {
    if (!looter?.id) return;
    this.looters = this.looters || {};
    this.looters[looter.id] = { ...looter, status };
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
    if (!this.hero || uid === this.hero.uid) return;
    this._normalizeParty();
    const u = this.roster.find(x => x.uid === uid);
    if (!u) return;
    const cap = GUILD.partyCap(this.guildLevel);
    const inParty = this.party.some(x => x.uid === uid);
    if (inParty) {
      this.party = this.party.filter(x => x.uid !== uid);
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
    if (this.flags.bountyClaim && this.flags.bountyClaim.depth !== target) delete this.flags.bountyClaim;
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
    const ctx = this.battle.context;
    if (ctx?.type === 'looter') {
      // 掠夺者战：失败不直接终局，而是触发战利品被抢 / 队员被擒
      if (this.hero.hp <= 0 || this.party.every(u => u.hp <= 0)) {
        this._clearTimer();
        this._resolveLooterDefeat(ctx);
        return true;
      }
      if (this.battle.enemies.every(e => e.hp <= 0)) {
        this._clearTimer();
        this._finishBattle(true, false, 'looter');
        return true;
      }
      return false;
    }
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
    if (b?.context?.type === 'looter') {
      this._resolveLooterBattle(victory, fled, b.context);
      return;
    }
    if (victory) {
      const xp = b.enemies.reduce((s, e) => s + e.xp, 0);
      const gold = b.enemies.reduce((s, e) => s + e.wealth, 0);
      // 经验在战利品被抢之前就已入账，不会被掠夺者夺走
      for (const u of this.party) if (u.hp > 0) this.gainXp(u, xp);
      if (tier === 'elite' && this.flags?.bountyClaim && this.flags.bountyClaim.depth === this.depth) {
        const bc = this.flags.bountyClaim;
        delete this.flags.bountyClaim;
        this.addWealth(bc.reward); this.addReputation(4);
        if (bc.guildId) this.adjustGuildRelation(bc.guildId, 1, `你提着精英怪的首级到【${bc.guildName}】联络点领了悬赏。`);
        this.say(`悬赏兑现：${bc.reward} 财富、声誉 +4${bc.guildId ? '，【' + bc.guildName + '】对你的态度有所缓和' : ''}。`, '悬赏', 'good');
      }
      // 装备掉落先不发放，留给掠夺者伏击的结算
      const dropChance = (tier === 'boss' ? 1 : tier === 'elite' ? 0.65 : 0.32) +
        (RACES[this.hero.raceId].eventBonus.wealth || 0) * 0.3 + this.hero.evo.luck;
      let item = null;
      if (Math.random() < dropChance) {
        const q = tier === 'boss' ? pick(['epic', 'legend']) : tier === 'elite' ? pick(['rare', 'epic']) : null;
        item = generateItem(this.depth, Math.random, q);
      }
      if (tier === 'boss') {
        this.addReputation(20);
        this.say('Boss 已被击溃！深处的封印松动，传送机关已启动。', '深度记录', 'title');
      }
      if (b.nodeIdx !== undefined && this.nodes[b.nodeIdx]) this.nodes[b.nodeIdx].done = true;
      // 掠夺者伏击：普通/精英战后，暗处的人出现抢战利品
      const canAmbush = (tier === 'normal' || tier === 'elite') &&
        (this.lootAmbushCooldown || 0) <= 0 && Math.random() < LOOTER.ambushChance(tier);
      if (canAmbush) {
        const looter = createLooterSquad(this);
        const pending = { gold, item, xp, tier, nodeIdx: b.nodeIdx, looter, source: 'self' };
        this.pendingLoot = pending;
        this.lootAmbushCooldown = 3;
        this._rememberLooter(looter, 'ambushing');
        this.say(`战斗胜利，获得 ${xp} 经验。你们还没来得及清点战利品，暗处的影子先动了……`, '战报', 'warn');
        this._showLootAmbushEvent(pending);
        return;
      }
      this.addWealth(gold);
      this.say(`战斗胜利！获得 ${xp} 经验、${gold} 财富。`, '战报', 'good');
      if (item) {
        this.hero.inventory.push(item);
        this.say(`战利品：【${item.name}】（${item.qualityName}）已收入背包。`, '战利品', 'good');
      }
    } else if (!fled) {
      this.addReputation(-3);
    }
    this.state = 'dungeon';
    this.afterNode();
  }

  // ---------- 掠夺者：战利品伏击、处置与俘虏 ----------
  _clearLootState() { this.pendingLoot = null; this.activeLooter = null; }

  _showLootAmbushEvent(pending, silent = false) {
    const looter = pending.looter;
    const def = {
      id: 'lootAmbush', icon: '🗡️', title: '暗处的黄雀', weight: 0,
      choices: [
        { label: '一步跨到战利品前，横刀拦住他们', key: 'block', desc: '不让这趟白忙', outcome: 'lootDefend' },
        { label: '往后退半步，看他们把东西拿走', key: 'back', desc: '不拿命去换', outcome: 'lootBackOff' },
        { label: '抓起最值钱的那件，转身就往石阶跑', key: 'grab', desc: '先抢一步再说', outcome: 'lootGrab' }
      ]
    };
    const text = '最后一头怪物倒下，你们刚要弯腰清点，墙角的阴影忽然动了——几道蒙面身影堵住退路，刀尖挑着你们脚边的战利品。\n领头的目光扫过你们，声音压得很低：「这趟活计，算我们一份。识相的，退开。」';
    this.event = { def, nodeIdx: pending.nodeIdx, text, speaker: '蒙面劫掠者', looter, pendingLoot: pending, intro: looterIntro(looter) };
    this.state = 'event';
    if (!silent) {
      this.say(`【暗处的黄雀】${text}`, '蒙面劫掠者', 'warn');
      this.save();
      this.sync();
    }
  }

  _showLootDisposalEvent(looter, pending, silent = false) {
    const def = {
      id: 'lootDisposal', icon: '🗡️', title: '如何处置劫掠者', weight: 0,
      choices: [
        { label: '收起兵刃，放他们离开', key: 'spare', desc: '留一条退路', outcome: 'lootSpare' },
        { label: '缴下兵刃与钱袋，再赶他们走', key: 'strip', desc: '让他们空着手滚', outcome: 'lootStrip' },
        { label: '当场斩杀，一个不留', key: 'execute', desc: '用血给后来者提个醒', outcome: 'lootExecute' },
        { label: '留一个活口，问清来路', key: 'interrogate', desc: '听听是谁在背后指使', outcome: 'lootInterrogate' }
      ]
    };
    const text = '几名劫掠者被按在石壁上，兵刃散了一地。领头的喘着粗气，目光从你们脸上扫到地上的战利品，又扫回去。\n怎么处置，全在你们一念之间。';
    this.event = { def, nodeIdx: pending?.nodeIdx ?? this.nodeIndex, text, speaker: '被制住的劫掠者', looter, pendingLoot: pending, intro: looterIntro(looter) };
    this.activeLooter = looter;
    this.state = 'event';
    if (!silent) {
      this.say(`【如何处置劫掠者】${text}`, '被制住的劫掠者', 'info');
      this.save();
      this.sync();
    }
  }

  _startLooterBattle(context) {
    this._clearTimer();
    context = { ...context, type: 'looter' };
    const enemies = generateLooterEnemies(this.depth, context.looter);
    this.battle = {
      tier: 'looter', nodeIdx: context.nodeIdx, enemies, queue: [], idx: 0, round: 1, busy: false,
      log: [], canFlee: true, targetUid: enemies[0]?.uid, context
    };
    this.state = 'battle';
    for (const u of this.party) {
      u.shieldTurns = 0; u.tauntTurns = 0; u.rallyTurns = 0; u.poisonTurns = 0;
      u.shield = 0; u.cooldowns = {};
      u.alive = u.hp > 0;
    }
    this.say(`${context.looter.name} 亮出兵刃围了上来，为首那人冷笑：「敬酒不吃。」`, '遭遇', 'warn');
    this._buildQueue();
    this.sync();
    this._step();
  }

  _settleLootLoss(lossRatio, loseItem) {
    const p = this.pendingLoot;
    if (!p) return { lostGold: 0, keepGold: 0, lostItem: null, keepItem: null };
    const lostGold = Math.round((p.gold || 0) * lossRatio);
    const keepGold = Math.max(0, (p.gold || 0) - lostGold);
    if (keepGold) this.addWealth(keepGold);
    let lostItem = null, keepItem = null;
    if (loseItem) lostItem = p.item || null;
    else if (p.item) { keepItem = p.item; this.hero.inventory.push(p.item); }
    return { lostGold, keepGold, lostItem, keepItem };
  }

  _afterDefeatRecover() {
    for (const u of this.party) {
      if (u.uid !== this.hero.uid && (u.hp <= 0 || !u.alive)) {
        u.hp = Math.max(1, Math.round(u.maxHp * 0.15));
        u.alive = true;
      }
      u.shield = 0; u.shieldTurns = 0; u.tauntTurns = 0; u.rallyTurns = 0; u.poisonTurns = 0;
    }
    if (this.hero.hp <= 0) this.hero.hp = Math.max(1, Math.round(this.hero.maxHp * 0.2));
    this.hero.alive = true;
  }

  _returnToDungeonWithResult(title, text, kind = 'info', nodeIdx = this.nodeIndex) {
    if (nodeIdx !== undefined && this.nodes[nodeIdx]) this.nodes[nodeIdx].done = true;
    this.say(text, title, kind);
    this.event = null;
    this.pendingBattle = null;
    this._clearLootState();
    this.eventResult = { title, text, kind };
    this.state = 'eventResult';
    this.save();
    this.sync();
  }

  _resolveLooterBattle(victory, fled, ctx) {
    if (!victory) {
      if (ctx.purpose === 'ambush') {
        const p = this.pendingLoot;
        const text = p
          ? `你们抽身退出了战斗，${ctx.looter.name} 没有追远——等你们绕回来，战利品已经被卷走大半。`
          : '你们退出了战斗。';
        if (p) this._settleLootLoss(0.85, true);
        this._returnToDungeonWithResult('暗处的黄雀', text, 'warn', ctx.nodeIdx);
      } else if (ctx.purpose === 'rescue') {
        this._returnToDungeonWithResult('掠夺者的巢穴', '你们且战且退，没能把人抢回来。营地里的松明很快重新亮成一片。', 'warn', ctx.nodeIdx);
      } else {
        this._returnToDungeonWithResult('黄雀在后', '你们抽身退开，那支小队的声音很快被拐角吞没。', 'info', ctx.nodeIdx);
      }
      return;
    }
    if (ctx.purpose === 'ambush') {
      const p = this.pendingLoot || {};
      const looter = ctx.looter || p.looter || {};
      this._rememberLooter(looter, 'beaten');
      if (p.gold) this.addWealth(p.gold);
      if (p.item) {
        this.hero.inventory.push(p.item);
        this.say(`战利品：【${p.item.name}】（${p.item.qualityName}）已夺回并收入背包。`, '战利品', 'good');
      }
      this.say(`你们击退了${looter.name || '掠夺者'}，${p.gold || 0} 财富与全部战利品都保住了。`, '战报', 'good');
      this._showLootDisposalEvent(looter, p);
      return;
    }
    if (ctx.purpose === 'rescue') {
      const freed = this._rescueCaptivesFrom(ctx.captor?.id);
      this.addReputation(4);
      const text = freed.length
        ? `你们击退了${ctx.looter.name}，从暗格里扶出了被捆住的人：${freed.map(u => u.name).join('、')}。松明被一脚踢翻，营地陷入黑暗（声誉 +4）。`
        : `你们击退了${ctx.looter.name}，但营地里已经空了——人质被提前转移了（声誉 +4）。`;
      this._returnToDungeonWithResult('掠夺者的巢穴', text, 'good', ctx.nodeIdx);
      return;
    }
    if (ctx.purpose === 'npcDefend') {
      const acq = ctx.npcSquad ? this.rememberSquad(ctx.npcSquad, 'helped', 2, '并肩击退了抢走她们战利品的掠夺者') : null;
      this.addReputation(6); this.addXpAll(18 + this.depth * 6);
      const share = 35 + this.depth * 8;
      this.addWealth(share);
      let text = `掠夺者丢下几袋钱币退入黑暗。${ctx.npcSquad?.name || '那支小队'}把从怪物身上搜出的战利品分了一半给你们（财富 +${share}，声誉 +6）。`;
      if (ctx.npcSquad?.candidate) {
        text += ' ' + this._tryRecruit(ctx.npcSquad.candidate, 0.14 + (acq?.bond || 0) * 0.02, { squad: acq });
      }
      this._returnToDungeonWithResult('黄雀在后', text, 'good', ctx.nodeIdx);
    }
  }

  _resolveLooterDefeat(ctx) {
    this.battle = null;
    this._clearTimer();
    this._afterDefeatRecover();
    if (ctx.purpose === 'ambush') {
      const p = this.pendingLoot || {};
      const looter = ctx.looter || p.looter || {};
      const lossGold = p.gold || 0;
      const lossItem = p.item ? p.item.name : '';
      const mates = this.party.filter(u => u.uid !== this.hero.uid);
      const victims = [];
      const count = Math.min(mates.length, 1 + (looter?.brutal && mates.length >= 3 && Math.random() < 0.4 ? 1 : 0));
      const pool = [...mates].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
      for (let i = 0; i < count; i++) victims.push(pool[i]);
      const killed = [], captured = [];
      for (const v of victims) {
        if (Math.random() < LOOTER.killChance(!!looter?.brutal)) {
          killed.push(v);
          this.roster = this.roster.filter(x => x.uid !== v.uid);
          this.party = this.party.filter(x => x.uid !== v.uid);
        } else {
          captured.push(v);
          this.roster = this.roster.filter(x => x.uid !== v.uid);
          this.party = this.party.filter(x => x.uid !== v.uid);
          this.captives.push({
            unit: v,
            captor: {
              id: looter.id, name: looter.name, raceId: looter.raceId,
              guildId: looter.guildId, guildName: looter.guildName,
              brutal: !!looter.brutal, power: looter.power, depth: looter.depth,
              memberCount: looter.memberCount
            },
            capturedTurn: this.worldTurn || 0, capturedDepth: this.depth,
            ignored: 0, turns: 0
          });
        }
      }
      this._rememberLooter(looter, 'atLarge');
      let extra = '';
      if (!mates.length) {
        const pen = Math.round((this.wealth || 0) * 0.15);
        this.wealth = Math.max(0, this.wealth - pen);
        extra = `你独自倒下，他们连你身上的钱袋也翻走了（财富 -${pen}）。`;
      }
      let text = `你被一记闷棍打翻在地。等视线重新清楚，${looter.name || '掠夺者'} 早已卷走了${lossGold ? ` ${lossGold} 财富` : '战利品'}${lossItem ? `与【${lossItem}】` : ''}。经验已经落袋，但战利品被夺得一干二净。`;
      if (captured.length) text += ` ${captured.map(u => u.name).join('、')} 被他们拖进了暗处——她们还活着，但被扣押了。`;
      if (killed.length) text += ` 更糟的是，${killed.map(u => u.name).join('、')} 倒在了血泊里，再也没能站起来。`;
      if (extra) text += ' ' + extra;
      this._normalizeParty();
      this._returnToDungeonWithResult('劫掠者得手', text, 'warn', ctx.nodeIdx);
      return;
    }
    if (ctx.purpose === 'rescue') {
      const pen = Math.round((this.wealth || 0) * 0.2);
      this.wealth = Math.max(0, this.wealth - pen);
      this.addReputation(-2);
      this._returnToDungeonWithResult('掠夺者的巢穴', `你们被${ctx.looter.name}反压回来，丢下 ${pen} 财富才脱身。被扣押的人仍在他们手里（声誉 -2）。`, 'warn', ctx.nodeIdx);
      return;
    }
    const pen = Math.round((this.wealth || 0) * 0.15);
    this.wealth = Math.max(0, this.wealth - pen);
    this.addReputation(-2);
    if (ctx.npcSquad) this.rememberSquad(ctx.npcSquad, 'watched', 0, '你们为她们出头却没能拦住掠夺者');
    this._returnToDungeonWithResult('黄雀在后', `你们被${ctx.looter.name}打倒，醒来时人早没了。身上的 ${pen} 财富也被顺手摸走（声誉 -2）。`, 'warn', ctx.nodeIdx);
  }

  _rescueCaptivesFrom(captorId) {
    if (!captorId) return [];
    const freed = [];
    for (const cap of [...(this.captives || [])]) {
      if (cap.captor?.id !== captorId) continue;
      this._restoreCaptive(cap, false);
      freed.push(cap.unit);
    }
    return freed;
  }

  _restoreCaptive(cap, immediateSave = true) {
    if (!cap?.unit) return;
    const u = cap.unit;
    u.hp = Math.max(1, Math.round(u.maxHp * 0.5));
    u.mp = Math.min(u.maxMp, Math.round(u.maxMp * 0.5));
    u.alive = true;
    this.captives = (this.captives || []).filter(c => c !== cap && c.unit?.uid !== u.uid);
    if (!this.roster.some(x => x.uid === u.uid)) this.roster.push(u);
    const capMates = GUILD.partyCap(this.guildLevel);
    if (this.party.length - 1 < capMates && !this.party.some(x => x.uid === u.uid)) this.party.push(u);
    this._normalizeParty();
    if (immediateSave) { this.save(); this.sync(); }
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
    const pool = EVENTS.filter(e => e.minDepth <= this.depth && (!e.available || e.available(this)) &&
      (!e.reunionOnly || this._pickAcquaintance()));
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
    if (ch.requires === 'captorPower' && this.event.captor) {
      if (partyPower(this.party) < (this.event.captor.power || 0) * LOOTER.ransomPowerRatio) return false;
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

  _queueBattle(tier, nodeIdx, context = null) { this.pendingBattle = { tier, nodeIdx, context }; }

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
      // ===== 掠夺者伏击：阻拦 / 退让 / 抢一件就跑 =====
      case 'lootDefend': {
        this._queueBattle('looter', ev.nodeIdx, { purpose: 'ambush', looter: ev.looter, nodeIdx: ev.nodeIdx });
        result = `你一步跨到战利品前，刀鞘磕在石地上发出一声脆响。${ev.looter?.name || '蒙面人'} 骂了一句，几道身影同时压了上来——`;
        kind = 'warn';
        break;
      }
      case 'lootBackOff': {
        const loss = this._settleLootLoss(LOOTER.lossShare, true);
        this._rememberLooter(ev.looter, 'atLarge');
        this._clearLootState();
        result = `你退开半步。他们动作很快，${loss.lostGold ? ` ${loss.lostGold} 财富` : '大半战利品'}${loss.lostItem ? `与【${loss.lostItem.name}】` : ''}被卷进背包，只剩一点零头。经验已经落袋，他们没碰。`;
        kind = 'warn';
        break;
      }
      case 'lootGrab': {
        const agi = unitStats(this.hero).agi;
        const ok = Math.random() < Math.min(0.8, 0.30 + agi * 0.028);
        const loss = ok ? this._settleLootLoss(0.55, false) : this._settleLootLoss(0.92, true);
        this._rememberLooter(ev.looter, 'atLarge');
        this._clearLootState();
        result = ok
          ? `你抄起最值钱的那件掉头就跑，身后传来一声怒骂。等甩开他们，怀里护住了${loss.keepItem ? `【${loss.keepItem.name}】` : '几件东西'}${loss.keepGold ? `和 ${loss.keepGold} 财富` : ''}，但其余战利品还是被抢走了大半。`
          : `你刚抓起东西，后领就被一把扯住。等挣脱出来，${loss.lostGold ? ` ${loss.lostGold} 财富` : '战利品'}${loss.lostItem ? `与【${loss.lostItem.name}】` : ''}全被夺走，只给你留了口气。`;
        kind = ok ? 'good' : 'warn';
        break;
      }
      // ===== 击退掠夺者后的处置 =====
      case 'lootSpare': {
        const looter = ev.looter;
        this._rememberLooter(looter, 'spared');
        this._clearLootState();
        result = `你收回兵器，侧身让出一步。${looter?.name || '劫掠者'} 互相搀着退进黑暗，临走前领头的回头看了你们一眼，像要把这张脸记牢。`;
        kind = 'info';
        break;
      }
      case 'lootStrip': {
        const looter = ev.looter;
        const gain = 30 + d * 10;
        this.addWealth(gain); this.addReputation(2);
        if (looter?.guildId) this.adjustGuildRelation(looter.guildId, -1, `你缴了【${looter.guildName}】黑手小队的械，对方记下了这笔账。`);
        this._rememberLooter(looter, 'stripped');
        this._clearLootState();
        result = `你让人把兵刃与钱袋堆在石阶上（+${gain} 财富）。${looter?.guildId ? `【${looter.guildName}】会听说自己人的刀被人收走了。` : '无主的劫掠者只能认栽。'}（声誉 +2）`;
        break;
      }
      case 'lootExecute': {
        const looter = ev.looter;
        const repGain = 4 + (looter?.brutal ? 2 : 0);
        this.addReputation(repGain);
        if (looter?.guildId) this.adjustGuildRelation(looter.guildId, -3, `【${looter.guildName}】的黑手小队被你当场斩杀，两家结了死仇。`);
        this._rememberLooter(looter, 'killed');
        this._clearLootState();
        result = `刀光落下，${looter?.name || '劫掠者'} 一个没剩。消息顺着石阶传上去，地牢里不少小队拍手称快（声誉 +${repGain}）。${looter?.guildId ? `但【${looter.guildName}】不会当作没看见——有人认得他们袖口的徽记，你们与这家公会的关系骤然转冷。` : '他们没有公会，也就没人替他们出头。'}`;
        break;
      }
      case 'lootInterrogate': {
        const looter = ev.looter;
        this.addXpAll(16 + d * 5); this.addReputation(1);
        this.flags.lootIntel = true;
        if (looter?.guildId) this.adjustGuildRelation(looter.guildId, -1, `你从【${looter.guildName}】黑手口中撬出了他们的据点。`);
        this._rememberLooter(looter, 'spared');
        this._clearLootState();
        result = `你留下一个活口。他起初咬牙不开口，直到刀刃贴上指节，才吐出一处藏赃的暗格和几个同伙的名字（经验增加，声誉 +1）。`;
        break;
      }
      // ===== 掠夺者营地与人质 =====
      case 'captiveRansom': {
        const cap = ev.captive;
        this._restoreCaptive(cap, false);
        this.addReputation(2);
        result = `钱袋放上石阶，对方踢过来一把刀让你割绳子。${cap.unit.name} 扶着石壁站起来，肩膀还在发抖（支付 ${LOOTER.ransomCost(cap)} 财富，声誉 +2）。`;
        break;
      }
      case 'captiveRaid': {
        this._queueBattle('looter', ev.nodeIdx, { purpose: 'rescue', looter: ev.captor, captor: ev.captor, nodeIdx: ev.nodeIdx, captive: ev.captive });
        result = `你把手按上刀柄，向前半步。${ev.captor.name} 的人立刻散开成半圆——被扣押的 ${ev.captive.unit.name} 抬头看了你们一眼。`;
        kind = 'warn';
        break;
      }
      case 'captiveSneak': {
        const agi = unitStats(this.hero).agi;
        const p = Math.min(0.82, Math.max(0.12, 0.22 + agi * 0.025 + (this.hero.raceId === 'goblin' ? 0.1 : 0) - (ev.captor.brutal ? 0.08 : 0)));
        if (Math.random() < p) {
          const freed = this._rescueCaptivesFrom(ev.captor.id);
          this.addReputation(4);
          result = `入夜后你们摸进营地，割开绳索，把${freed.map(u => u.name).join('、') || ev.captive.unit.name}带了出来。直到天亮，营地里才传出怒骂声（声誉 +4）。`;
        } else {
          const pen = Math.round((this.wealth || 0) * 0.12);
          this.wealth = Math.max(0, this.wealth - pen);
          ev.captive.ignored = (ev.captive.ignored || 0) + 1;
          result = `你刚摸到石柱边，脚下一枚铜片滚出了声。营地里瞬间亮起火把，你们只能撇下 ${pen} 财富翻墙逃走——人还在他们手里。`;
          kind = 'warn';
        }
        break;
      }
      case 'captiveIgnore': {
        ev.captive.ignored = (ev.captive.ignored || 0) + 1;
        result = '你收回目光，转身走进另一条岔道。身后的呜咽被石壁隔断，但那声音跟着你们走了很远。';
        kind = 'info';
        break;
      }
      // ===== 其他小队被劫掠 =====
      case 'robbedIntervene': {
        this._queueBattle('looter', ev.nodeIdx, { purpose: 'npcDefend', looter: ev.looter, npcSquad: this._squadOf(ev), nodeIdx: ev.nodeIdx });
        result = `你一步跨出，按住离得最近那只手腕。石壁后立刻又闪出两道人影——身旁那支小队也抽出了兵器，喘着粗气站到你们侧后方。`;
        kind = 'warn';
        break;
      }
      case 'robbedWatch': {
        this._flagSquad(ev, 'watched', 0, '曾被掠夺者当面抢走战利品');
        result = `${ev.squad.name} 眼睁睁看着钱袋被搜走，没人敢动。掠夺者吹了声口哨退入黑暗，临走前朝你们藏身的方向瞟了一眼。`;
        kind = 'info';
        break;
      }
      case 'robbedFollow': {
        const agi = unitStats(this.hero).agi;
        if (Math.random() < Math.min(0.85, 0.30 + agi * 0.03)) {
          const gain = 30 + d * 8;
          this.addWealth(gain); this.addXpAll(18 + d * 6);
          result = `你们远远吊在他们后面，等他们在一处暗窖分赃时悄悄摸走了边角的一袋（+${gain} 财富，经验增加）。`;
        } else {
          const pen = Math.min(this.wealth, 25);
          this.wealth = Math.max(0, this.wealth - pen);
          result = `跟到第三个拐角，他们忽然停下脚步回头——你们只能丢下 ${pen} 财富脱身，后颈还惊出一层冷汗。`;
          kind = 'warn';
        }
        break;
      }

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

      // ===== 新增遗迹与旅途事件 =====
      case 'petrifiedTake': {
        const item = generateItem(d, Math.random, 'uncommon');
        const gain = 25 + d * 6;
        this.addWealth(gain);
        this.hero.inventory.push(item);
        if (Math.random() < 0.28) {
          this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.88));
          result = `皮囊到手，石像却从指缝里塌下一把呛人的灰。你咳了半天，胸口发闷（获得【${item.name}】与财富，生命略损）。`;
          kind = 'warn';
        } else {
          result = `你小心解下皮囊，石像纹丝不动。囊里有一叠旧币与一件保存完好的器物（【${item.name}】、${gain} 财富）。`;
        }
        break;
      }
      case 'petrifiedCrack': {
        this.hero.inventory.push(generateItem(d, Math.random, 'rare'));
        result = '石壳应声裂开，里面滚出一件被琥珀封住的器物（稀有装备）。';
        if (Math.random() < 0.5) {
          result += ' 可石像的眼窝同时亮起两点幽光，碎石顺着它的肩甲往下掉……';
          this._queueBattle('elite', ev.nodeIdx);
          kind = 'warn';
        }
        break;
      }
      case 'petrifiedElf':
        this.healParty(0.2); this.addReputation(3); this.hero.freePoints++;
        result = '你把手掌贴上石面，听见它最后一句没能说完的告别。队伍心里一松，你也想通了一件事（生命法力恢复，声誉 +3，自由属性点 +1）。';
        break;
      case 'sporeHarvest':
        if (Math.random() < 0.55) {
          this.potions += 2;
          result = '菌伞完整落入囊中，闻起来辛香提神（获得 2 瓶治疗药剂）。';
        } else {
          this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.85));
          result = '指尖刚碰到菌柄，一整片孢子雾扑了满脸。你呛得眼前发黑，只抓下半朵碎菌（生命受损）。';
          kind = 'warn';
        }
        break;
      case 'sporeBurn': {
        const xp = 26 + d * 8;
        this.addXpAll(xp);
        result = `火舌舔过菌毯，成片菌伞在爆响中卷成焦灰（经验 +${xp}）。`;
        if (Math.random() < 0.35) {
          result += ' 浓烟惊动了洞窟深处的东西，沉重的脚步正朝这边赶来……';
          this._queueBattle('normal', ev.nodeIdx);
          kind = 'warn';
        }
        break;
      }
      case 'sporeBeast':
        this.hero.stats.str += 1;
        if (Math.random() < 0.5) { this.hero.stats.str += 1; result = '你把菌伞嚼碎咽下，一股热流从胃里直冲四肢，骨头都在发痒（力量 +2）。'; }
        else { this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.85)); result = '入口先是一股土腥味，随后喉咙像被火燎了一下。你啐掉残渣，倒觉得筋骨活络了些（力量 +1，生命略损）。'; kind = 'warn'; }
        recalcUnit(this.hero);
        break;
      case 'battlefieldLoot': {
        const gain = 32 + d * 8;
        this.addWealth(gain);
        this.hero.inventory.push(generateItem(d, Math.random, 'uncommon'));
        result = `你从甲片堆里挑出还能用的东西（+${gain} 财富，一件精良装备）。`;
        if (Math.random() < 0.3) {
          result += ' 翻到一半，身下那具“骨骸”的指骨忽然收紧了……';
          this._queueBattle('normal', ev.nodeIdx);
          kind = 'warn';
        }
        break;
      }
      case 'battlefieldHonor':
        this.addReputation(6); this.addXpAll(20 + d * 6);
        result = '你把旗杆一根根扶正，旧日番号在火光里重新立了起来（声誉 +6，经验增加）。';
        if (Math.random() < 0.4) {
          const gain = 25 + d * 6;
          this.addWealth(gain);
          result += ` 最后一面旗倒下时，压在下面的铁匣里滚出几枚旧币（+${gain} 财富）。`;
        }
        break;
      case 'battlefieldHuman':
        this.addReputation(8); this.hero.freePoints++;
        result = '你按古军礼逐一点名，念到最后一个名字时，风忽然停了。像有什么东西终于被妥善安放（声誉 +8，自由属性点 +1）。';
        break;
      case 'lostGuide':
        this.potions += 1; this.addWealth(15 + d * 4);
        result = '你给他比划清路线，他千恩万谢地塞来一瓶药剂和几枚钱（药剂 +1，财富增加）。';
        break;
      case 'lostEscort':
        this.addWealth(35 + d * 8); this.addReputation(2);
        result = '你带着他绕开两处塌方，行商在岔口按约结了账，还朝你们鞠了一躬。';
        break;
      case 'lostGoblin':
        this.addWealth(50 + d * 10); this.addReputation(-4);
        result = '你替他把竹篓“保管”到了自己背上，又在拐角处消失得无影无踪（财富增加，声誉 -4）。';
        kind = 'warn';
        break;
      case 'bountyHunt':
        this.flags.bountyClaim = { guildId: ev.targetGuild?.id || null, guildName: ev.targetGuild?.name || '', depth: d, reward: 60 + d * 14 };
        this._queueBattle('elite', ev.nodeIdx);
        result = '你把悬赏羊皮纸折好塞进怀里，循着爪痕追进岔道深处。';
        kind = 'warn';
        break;
      case 'bountyRead':
        this.addXpAll(20 + d * 6);
        result = `落款压着【${ev.targetGuild?.name || '某家公会'}】的暗记，旁边还有两行被划掉的名字（经验增加）。`;
        break;
      case 'bountyFlip':
        if (Math.random() < 0.5) {
          const gain = 25 + d * 6;
          this.addWealth(gain);
          result = `木牌背面钉着一个小暗袋，里面塞着几枚预防意外的旧币（+${gain} 财富）。`;
        } else {
          this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.9));
          result = '翻开木牌的一瞬，一枚生锈的簧片弹出来划破了你的手背（轻微损血，什么也没找到）。';
          kind = 'warn';
        }
        break;
      case 'beastRelease':
        this.addReputation(4);
        if (Math.random() < 0.55) {
          const gain = 30 + d * 7;
          this.addWealth(gain);
          result = `铁门倒地，野兽没有立刻走，而是回头朝墙根刨了几下，才拖着断链没入黑暗（+${gain} 财富，声誉 +4）。`;
        } else {
          result = '铁门倒地，它头也不回地冲进黑暗。你听见远处传来一声长嗥，像是道谢，也像是道别（声誉 +4）。';
        }
        break;
      case 'beastTame':
        this.hero.stats.str += 1; recalcUnit(this.hero);
        this.addWealth(30 + d * 8); this.addReputation(3);
        result = '你按住项圈，喉咙里滚出一声低沉的呼噜。它嗅了嗅你的手背，安静下来，临走前把埋在墙根的一袋东西刨给了你（力量 +1，财富增加，声誉 +3）。';
        break;
      case 'beastCollar': {
        const gain = 24 + d * 6;
        this.addWealth(gain);
        result = `断链上的铭牌刻着一家早已解散的公会。你撬下几枚磨亮的旧币（+${gain} 财富）。`;
        break;
      }
      case 'stairsListen':
        if (Math.random() < 0.5) {
          this.hero.freePoints++;
          result = '你把每条低语都听到最后，它们连成一段早已失传的调子。某一刻，你忽然想通了一件事（自由属性点 +1）。';
        } else {
          this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.88));
          this.addXpAll(24 + d * 8);
          result = '低语顺着耳道钻进脑海，你听见自己的名字被念了七遍。队伍在恍惚中走完了石阶（经验增加，生命略损）。';
          kind = 'warn';
        }
        break;
      case 'stairsCover':
        this.addXpAll(16 + d * 5);
        result = '布条隔绝了大半声音。等走完最后一级，那些名字忽然一齐安静下来（经验增加）。';
        break;
      case 'stairsBeast':
        this.hero.stats.str += 1; recalcUnit(this.hero);
        this.addXpAll(20 + d * 6); this.addReputation(2);
        result = '长嚎压过满阶低语，石壁上的名字纷纷暗了下去。你舔了舔发麻的牙根，觉得胸口那股力气更沉了（力量 +1，经验增加，声誉 +2）。';
        break;
      case 'vaultEnter':
        if (Math.random() < 0.45) {
          const gain = 60 + d * 12;
          this.addWealth(gain);
          this.hero.inventory.push(generateItem(d + 1, Math.random, 'rare'));
          result = `门后是半间被遗忘的库房（+${gain} 财富，一件稀有装备）。`;
        } else {
          this.hero.hp = Math.max(1, Math.round(this.hero.hp * 0.9));
          result = '你刚侧身挤进去，门后绷紧的机关便弹了起来。等尘埃落定，门里传来沉重的呼吸声……';
          this._queueBattle('elite', ev.nodeIdx);
          kind = 'warn';
        }
        break;
      case 'vaultProbe':
        this.addXpAll(20 + d * 6); this.addWealth(20 + d * 5);
        result = '石头滚进去，回声先空后闷——你据此避开了一处松动的踏板，还在门边捡到几枚旧币（经验增加，财富略增）。';
        break;
      case 'vaultGoblin':
        this.addWealth(70 + d * 12);
        result = `你眯眼把铁丝探进门缝，手腕一抖，几件值钱的东西便顺着地面滑了出来（+${70 + d * 12} 财富）。`;
        break;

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
    if (b) {
      if (b.tier === 'looter' || b.type === 'looter') { this._startLooterBattle(b.context); return; }
      this.startBattle(b.tier, b.nodeIdx);
      return;
    }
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
    if (!this.roster.some(u => u.uid === candidate.uid)) this.roster.push(candidate);
    if (this.party.length - 1 < partyCap && !this.party.some(u => u.uid === candidate.uid)) this.party.push(candidate);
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
