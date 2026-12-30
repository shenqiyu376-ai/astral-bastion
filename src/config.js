// 深渊行会 · 配置与数值模型
// 设计原则：等级无上限 + 无限叠层进化，敌人按层同步缩放；地面公会规模约束招募与组队

export const GAME_TITLE = '深渊行会';

export const STATS = {
  str: { name: '力量', icon: '💪', desc: '物理伤害 +1.7/点' },
  agi: { name: '敏捷', icon: '🌀', desc: '先手 +1/点，暴击 +0.8%/点，闪避 +0.5%/点' },
  vit: { name: '体质', icon: '🛡️', desc: '生命上限 +12/点，防御 +0.55/点' },
  cha: { name: '魅力', icon: '✨', desc: '招募成功率、声誉获取与事件交涉' }
};

export const RACES = {
  human: {
    id: 'human', name: '人族', icon: '🛡️', color: 0x5aa9ff, css: '#5aa9ff',
    tagline: '坚韧与契约之民，擅长谈判与守御',
    base: { str: 8, agi: 7, vit: 9, cha: 10 },
    passive: { name: '坚韧意志', desc: '生命低于 40% 时受到伤害 -25%' },
    skill: 'aegis',
    eventBonus: { recruit: 0.08, trade: 0.05 },
    // 种族进化分支接口预留：本版本不启用，后续按 branchId 挂载
    branches: []
  },
  goblin: {
    id: 'goblin', name: '哥布林', icon: '🪙', color: 0x7dd16a, css: '#7dd16a',
    tagline: '机敏与贪财的拾荒者，擅长偷袭与敛财',
    base: { str: 7, agi: 11, vit: 6, cha: 7 },
    passive: { name: '拾荒本能', desc: '财富获取 +30%，装备掉落率 +15%' },
    skill: 'ambush',
    eventBonus: { recruit: 0.05, trade: 0.18, wealth: 0.30 },
    branches: []
  },
  elf: {
    id: 'elf', name: '精灵', icon: '🌿', color: 0x6fe3c4, css: '#6fe3c4',
    tagline: '自然与共情之裔，暴击与恢复出众',
    base: { str: 6, agi: 12, vit: 6, cha: 9 },
    passive: { name: '自然亲和', desc: '暴击伤害 +20%，休整与事件恢复 +25%' },
    skill: 'arrowRain',
    eventBonus: { recruit: 0.12, heal: 0.25 },
    branches: []
  },
  beast: {
    id: 'beast', name: '兽族', icon: '🪓', color: 0xff8a5c, css: '#ff8a5c',
    tagline: '以血换力的狂战士，越濒死越凶猛',
    base: { str: 12, agi: 6, vit: 12, cha: 4 },
    passive: { name: '血怒', desc: '每损失 10% 生命，造成伤害 +6%' },
    skill: 'rend',
    eventBonus: { recruit: 0.14, intimidate: 0.20 },
    branches: []
  }
};

// 经验曲线：次线性指数，等级无上限但避免后期经验墙
export const XP_BASE = 24;
export const XP_EXP = 1.32;
export function xpNeeded(level) {
  return Math.round(XP_BASE * Math.pow(level, XP_EXP));
}

// 无限叠层进化池（每 3 层三选一，可跨次重复选择，效果永久累加）
export const EVOLUTIONS = [
  { id: 'bloodline', name: '血脉提纯', icon: '🧬', desc: '全属性 +1（可无限叠加）', apply: (h) => { for (const k of ['str','agi','vit','cha']) h.stats[k] += 1; } },
  { id: 'warfare', name: '战意沸腾', icon: '🔥', desc: '造成伤害 +7%', apply: (h) => { h.evo.dmg += 0.07; } },
  { id: 'ironhide', name: '铁皮之躯', icon: '🪨', desc: '最大生命 +12%，防御 +2', apply: (h) => { h.evo.hpMul += 0.12; h.evo.def += 2; } },
  { id: 'swift', name: '迅捷之影', icon: '⚡', desc: '先手 +3，暴击率 +3%', apply: (h) => { h.evo.init += 3; h.evo.crit += 0.03; } },
  { id: 'predator', name: '掠食本能', icon: '🩸', desc: '击杀回复 8% 最大生命', apply: (h) => { h.evo.lifesteal += 0.08; } },
  { id: 'arcane', name: '秘法共鸣', icon: '🔮', desc: '技能伤害 +12%，技能冷却 -1 回合（最低 1）', apply: (h) => { h.evo.skillDmg += 0.12; h.evo.cdr += 1; } },
  { id: 'charm', name: '魅力光环', icon: '💫', desc: '招募成功率 +5%，声誉获取 +20%', apply: (h) => { h.evo.recruit += 0.05; h.evo.rep += 0.20; } },
  { id: 'fortune', name: '寻宝直觉', icon: '💎', desc: '财富获取 +18%，稀有掉落 +4%', apply: (h) => { h.evo.wealth += 0.18; h.evo.luck += 0.04; } },
  { id: 'vigor', name: '不息生机', icon: '🌱', desc: '每回合回复 3% 最大生命', apply: (h) => { h.evo.regen += 0.03; } },
  { id: 'focus', name: '致命专注', icon: '🎯', desc: '暴击伤害 +15%，破甲 +2', apply: (h) => { h.evo.critDmg += 0.15; h.evo.pierce += 2; } }
];

// 装备系统：3 槽 × 5 品质，词条随深度缩放
export const SLOTS = { weapon: '武器', armor: '护甲', trinket: '饰品' };
export const QUALITIES = [
  { id: 'common', name: '普通', color: '#cbd5e1', mult: 1.0, weight: 52 },
  { id: 'uncommon', name: '精良', color: '#4ade80', mult: 1.35, weight: 28 },
  { id: 'rare', name: '稀有', color: '#60a5fa', mult: 1.8, weight: 13 },
  { id: 'epic', name: '史诗', color: '#c084fc', mult: 2.4, weight: 5.5 },
  { id: 'legend', name: '传说', color: '#fbbf24', mult: 3.2, weight: 1.5 }
];
export const ITEM_NAMES = {
  weapon: ['锈蚀短剑', '铁制长刃', '猎手弯刀', '战锤', '细剑', '符文巨斧', '月影刃', '裂空枪'],
  armor: ['破旧皮甲', '锁子甲', '游侠外套', '精钢胸甲', '藤纹护甲', '黑曜重铠', '星纹法袍'],
  trinket: ['铜质护符', '狼牙坠饰', '萤火指环', '古老徽章', '血玉吊坠', '深渊之眼', '时砂沙漏']
};
const AFFIX_POOL = [
  { key: 'str', label: '力量', base: 2 },
  { key: 'agi', label: '敏捷', base: 2 },
  { key: 'vit', label: '体质', base: 2 },
  { key: 'cha', label: '魅力', base: 2 },
  { key: 'atk', label: '攻击', base: 5 },
  { key: 'def', label: '防御', base: 3 },
  { key: 'hp', label: '生命', base: 18 },
  { key: 'crit', label: '暴击率', base: 0.02, pct: true }
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function itemScale(depth) { return 1 + 0.14 * (depth - 1); }

export function generateItem(depth, rng = Math.random, forcedQuality = null) {
  let q = QUALITIES[0];
  if (forcedQuality) q = QUALITIES.find(x => x.id === forcedQuality) || q;
  else {
    const luckBonus = 1 + Math.max(0, depth - 1) * 0.03;
    let roll = rng() * 100;
    for (const cand of QUALITIES) {
      const w = cand.weight * (cand.id === 'common' ? 1 / luckBonus : luckBonus);
      roll -= w;
      if (roll <= 0) { q = cand; break; }
    }
  }
  const slot = ['weapon','armor','trinket'][Math.floor(rng() * 3)];
  const names = ITEM_NAMES[slot];
  const name = names[Math.floor(rng() * names.length)] + (q.id === 'legend' ? ' · 遗珍' : '');
  const scale = itemScale(depth) * q.mult;
  const affixes = [];
  const count = q.mult >= 1.8 ? 2 : 1;
  const pool = [...AFFIX_POOL].sort(() => rng() - 0.5).slice(0, count);
  for (const a of pool) {
    let val = a.base * scale;
    if (a.pct) val = Math.min(0.25, val);
    else val = Math.max(1, Math.round(val));
    affixes.push({ key: a.key, label: a.label, val, pct: !!a.pct });
  }
  return {
    id: 'it_' + Math.random().toString(36).slice(2, 9),
    name, slot, quality: q.id, qualityName: q.name, depth,
    affixes,
    value: Math.round((12 + depth * 7) * q.mult)
  };
}

// 主动技能库：消耗 MP、冷却回合，按种族与事件/升级解锁
export const SKILLS = {
  aegis:      { id: 'aegis', name: '圣盾', icon: '🛡️', mp: 8, cd: 3, desc: '2 回合内减伤 50%，回复 10% 生命', kind: 'shield' },
  ambush:     { id: 'ambush', name: '诡袭', icon: '🗡️', mp: 7, cd: 2, desc: '1.9 倍单体伤害并掠夺财富', kind: 'steal' },
  arrowRain:  { id: 'arrowRain', name: '箭雨', icon: '🏹', mp: 10, cd: 3, desc: '对全体敌人造成 0.85 倍伤害', kind: 'aoe' },
  rend:       { id: 'rend', name: '裂地斩', icon: '🪓', mp: 8, cd: 2, desc: '1.7 倍伤害并破甲 4 点', kind: 'pierce' },
  heavy:      { id: 'heavy', name: '重击', icon: '💥', mp: 5, cd: 1, desc: '1.5 倍单体伤害', kind: 'strike' },
  heal:       { id: 'heal', name: '治愈', icon: '💚', mp: 8, cd: 2, desc: '为一名队友回复 30% 最大生命', kind: 'heal' },
  fireball:   { id: 'fireball', name: '火球', icon: '🔥', mp: 9, cd: 2, desc: '对全体敌人造成 0.7 倍伤害', kind: 'aoe' },
  taunt:      { id: 'taunt', name: '战吼', icon: '📢', mp: 6, cd: 3, desc: '吸引敌方火力 2 回合，自身减伤 35%', kind: 'taunt' },
  venom:      { id: 'venom', name: '毒刃', icon: '🧪', mp: 6, cd: 2, desc: '1.1 倍伤害并附加 3 回合中毒', kind: 'poison' },
  rally:      { id: 'rally', name: '鼓舞', icon: '🎺', mp: 7, cd: 3, desc: '全队造成伤害 +20%，持续 2 回合', kind: 'rally' }
};
export const COMMON_SKILL_IDS = ['heavy', 'heal', 'fireball', 'taunt', 'venom', 'rally'];

// 敌人：按层缩放（HP 指数温和增长，伤害线性增长，避免一击必杀）
export function enemyScale(depth) {
  return { hp: Math.pow(1.16, depth - 1), dmg: 1 + 0.12 * (depth - 1), def: 0.6 * (depth - 1) };
}
export const ENEMY_TYPES = [
  { id: 'rat', name: '地牢噬鼠', icon: '🐀', hp: 26, atk: 6, def: 0, xp: 10, wealth: 6, color: 0x9ca3af },
  { id: 'skeleton', name: '骸骨兵', icon: '💀', hp: 40, atk: 9, def: 2, xp: 16, wealth: 10, color: 0xd1d5db },
  { id: 'goblin', name: '掠袭哥布林', icon: '👺', hp: 36, atk: 11, def: 1, xp: 18, wealth: 14, color: 0x84cc16 },
  { id: 'spider', name: '洞穴毒蛛', icon: '🕷️', hp: 34, atk: 10, def: 1, xp: 17, wealth: 9, color: 0xa855f7, poison: true },
  { id: 'gargoyle', name: '石像鬼', icon: '🗿', hp: 62, atk: 13, def: 5, xp: 28, wealth: 18, color: 0x94a3b8 },
  { id: 'mage', name: '暗影术士', icon: '🧙', hp: 48, atk: 16, def: 2, xp: 32, wealth: 22, color: 0x818cf8, caster: true },
  { id: 'knight', name: '深渊骑士', icon: '⚔️', hp: 88, atk: 18, def: 7, xp: 42, wealth: 30, color: 0xef4444 },
  { id: 'entity', name: '虚空畸变体', icon: '👁️', hp: 105, atk: 22, def: 5, xp: 55, wealth: 38, color: 0xf472b6 }
];

export const BOSSES = [
  { id: 'boneLord', name: '腐骨领主', icon: '☠️', hp: 190, atk: 16, def: 5, xp: 120, wealth: 110, color: 0xe2e8f0,
    quote: '「又一群踏进墓穴的活人……你们的骨头会成为我的王座。」', mechanic: 'charge' },
  { id: 'weaver', name: '深渊织梦者', icon: '🕸️', hp: 340, atk: 22, def: 8, xp: 240, wealth: 200, color: 0xa855f7,
    quote: '「梦境与深渊本无边界，醒来吧——不，永远别醒。」', mechanic: 'summon' },
  { id: 'colossus', name: '铁血巨像', icon: '🤖', hp: 560, atk: 29, def: 14, xp: 420, wealth: 340, color: 0xf59e0b,
    quote: '「检测……入侵者。开始粉碎程序。」', mechanic: 'charge' },
  { id: 'overlord', name: '深渊主宰', icon: '👑', hp: 880, atk: 36, def: 18, xp: 700, wealth: 560, color: 0xef4444,
    quote: '「每一层都是我的肋骨，你走到这里，不过是回到我的掌心。」', mechanic: 'both' }
];

export function generateEnemy(depth, tier = 'normal') {
  const sc = enemyScale(depth);
  const isBoss = tier === 'boss';
  const isElite = tier === 'elite';
  let def;
  if (isBoss) def = BOSSES[Math.min(BOSSES.length - 1, Math.floor(depth / 5) - 1)];
  else {
    const maxIdx = Math.min(ENEMY_TYPES.length - 1, Math.floor((depth - 1) / 2.2));
    const minIdx = Math.max(0, maxIdx - 3);
    def = ENEMY_TYPES[minIdx + Math.floor(Math.random() * (maxIdx - minIdx + 1))];
  }
  const mult = isBoss ? 1 : isElite ? 1.55 : 1;
  const countScale = isBoss ? 1 : Math.min(3, 1 + Math.floor(depth / 7) + (isElite ? 1 : 0));
  const hp = Math.round(def.hp * sc.hp * mult * (isBoss ? 1 : 1 / Math.sqrt(countScale)));
  const atk = Math.max(2, Math.round(def.atk * sc.dmg * (isElite ? 1.25 : 1)));
  return {
    uid: 'e_' + Math.random().toString(36).slice(2, 9),
    type: def.id, name: isElite ? '精英·' + def.name : def.name, icon: def.icon,
    color: def.color, boss: isBoss, elite: isElite,
    hp, maxHp: hp, atk, def: Math.round(def.def + sc.def * (isBoss ? 1.2 : 0.5)),
    xp: Math.round(def.xp * (1 + 0.16 * (depth - 1)) * mult),
    wealth: Math.round(def.wealth * (1 + 0.14 * (depth - 1)) * mult),
    mechanic: def.mechanic || null, quote: def.quote || null,
    poison: !!def.poison, caster: !!def.caster,
    intent: 'attack', charging: false, poisonTurns: 0, tauntedBy: null,
    alive: true
  };
}

export function generateEncounter(depth, tier = 'normal') {
  if (tier === 'boss') return [generateEnemy(depth, 'boss')];
  const n = tier === 'elite' ? Math.min(2, 1 + Math.floor(depth / 10)) : Math.min(3, 1 + Math.floor(depth / 6));
  return Array.from({ length: n }, () => generateEnemy(depth, tier));
}

// 公会：规模同时约束「可招募总人数」与「下潜同行人数」
export const GUILD = {
  createWealth: 150,
  createRep: 10,
  recruitCap: (level) => level > 0 ? 3 + 2 * level : 3,
  partyCap: (level) => level > 0 ? 3 + level : 3,
  upgradeCost: (level) => Math.round(150 * Math.pow(level, 1.6)),
  upgradeRep: (level) => 20 * level
};

// 单位构造：主角与同伴共用结构
export function createUnit(raceId, name, opts = {}) {
  const race = RACES[raceId] || RACES.human;
  const stats = { ...race.base, ...(opts.stats || {}) };
  const u = {
    uid: opts.uid || 'u_' + Math.random().toString(36).slice(2, 9),
    raceId, name, isHero: !!opts.isHero,
    level: opts.level || 1, xp: 0,
    stats,
    freePoints: opts.freePoints || 0,
    skillPoints: opts.skillPoints || 0,
    skills: opts.skills ? [...opts.skills] : [race.skill],
    cooldowns: {},
    equipment: { weapon: null, armor: null, trinket: null },
    inventory: [],
    evo: { dmg: 0, hpMul: 0, def: 0, init: 0, crit: 0, lifesteal: 0, skillDmg: 0, cdr: 0,
           recruit: 0, rep: 0, wealth: 0, luck: 0, regen: 0, critDmg: 0, pierce: 0 },
    evoCount: 0,
    hp: 0, maxHp: 0, mp: 0, maxMp: 0,
    shield: 0, shieldTurns: 0, tauntTurns: 0, rallyTurns: 0, poisonTurns: 0,
    alive: true
  };
  recalcUnit(u);
  u.hp = u.maxHp;
  u.mp = u.maxMp;
  return u;
}

export function unitStats(u) {
  const s = { ...u.stats };
  for (const item of Object.values(u.equipment)) {
    if (!item) continue;
    for (const a of item.affixes) {
      if (['str','agi','vit','cha'].includes(a.key)) s[a.key] += a.val;
    }
  }
  return s;
}

export function recalcUnit(u) {
  const s = unitStats(u);
  const eq = { atk: 0, def: 0, hp: 0, crit: 0 };
  for (const item of Object.values(u.equipment)) {
    if (!item) continue;
    for (const a of item.affixes) {
      if (eq[a.key] !== undefined) eq[a.key] += a.val;
    }
  }
  const prevMax = u.maxHp || 1;
  u.maxHp = Math.round((40 + 12 * s.vit + (u.level - 1) * 8 + eq.hp) * (1 + u.evo.hpMul));
  u.maxMp = Math.round(20 + (u.level - 1) * 3 + s.cha * 1.5);
  u.atk = Math.round(6 + 1.7 * s.str + eq.atk + (u.level - 1) * 1.2);
  u.def = Math.round(1 + 0.55 * s.vit + eq.def + u.evo.def);
  u.init = Math.round(s.agi + u.evo.init);
  u.crit = Math.min(0.6, 0.05 + 0.008 * s.agi + eq.crit + u.evo.crit);
  u.evade = Math.min(0.35, 0.02 + 0.005 * s.agi);
  u.critDmg = 1.5 + u.evo.critDmg + (u.raceId === 'elf' ? 0.2 : 0);
  if (u.hp > 0) u.hp = Math.min(u.maxHp, Math.round(u.hp * (u.maxHp / prevMax)));
  else u.hp = u.maxHp;
  u.mp = Math.min(u.maxMp, u.mp === 0 ? u.maxMp : u.mp);
  u.alive = u.hp > 0;
  return u;
}

export function unitPower(u) {
  return Math.round(u.level * 8 + u.stats.str * 2 + u.stats.vit * 2 + u.stats.agi * 1.5 +
    u.evoCount * 12 + Object.values(u.equipment).filter(Boolean).reduce((s, i) => s + i.value / 6, 0));
}

export function partyPower(party) {
  return party.reduce((s, u) => s + unitPower(u), 0);
}

// 招募判定：实力门槛 + 魅力/财富/声誉/种族/队伍规模
export function recruitChance(game, candidate, bonus = 0) {
  const hero = game.hero;
  const s = unitStats(hero);
  const race = RACES[hero.raceId];
  const power = partyPower(game.party);
  const strong = power >= candidate.targetPower;
  // 财富与声誉用对数收益递减，避免长线数值膨胀让招募判定失去区分度
  const repTerm = 0.04 * Math.log10(1 + game.reputation / 10);
  const wealthTerm = 0.04 * Math.log10(1 + game.wealth / 50);
  let p = 0.14 + 0.006 * s.cha + repTerm + wealthTerm +
    hero.evo.recruit + (race.eventBonus.recruit || 0) - 0.04 * Math.max(0, game.party.length - 1);
  if (strong) p += 0.14;
  p += bonus;
  return Math.max(0.05, Math.min(0.90, p));
}

export const COMPANION_NAMES = [
  '莱恩', '米拉', '格罗姆', '艾琳', '索尔', '薇拉', '巴尔', '希娅', '卡德', '诺拉',
  '奥托', '莉娜', '崔斯特', '萨莎', '邓肯', '菲奥娜', '罗伊', '伊芙', '加尔', '苔丝'
];
export const COMPANION_TITLES = ['佣兵', '斥候', '游侠', '医师', '咒术师', '守卫', '盗贼', '吟游诗人', '铁匠', '学徒'];

export function createCompanion(depth, forcedRace = null) {
  const raceIds = Object.keys(RACES);
  const raceId = forcedRace || raceIds[Math.floor(Math.random() * raceIds.length)];
  const name = COMPANION_NAMES[Math.floor(Math.random() * COMPANION_NAMES.length)];
  const title = COMPANION_TITLES[Math.floor(Math.random() * COMPANION_TITLES.length)];
  const level = Math.max(1, Math.round(depth * 0.85 + Math.random() * 2));
  const u = createUnit(raceId, `${name}·${title}`, { level, freePoints: level * 2 });
  u.equipment.weapon = generateItem(Math.max(1, depth - 1), Math.random, 'common');
  recalcUnit(u);
  u.hp = u.maxHp; u.mp = u.maxMp;
  u.targetPower = Math.round(45 + depth * 28);
  u.title = title;
  return u;
}

// ---------- 世界公会：开局即存在，随游玩竞争演化 ----------
// 前五强展示在榜上；其余为小公会，只计入总数，会不断被前五吞并，也会有新血补位
export const WORLD_GUILD_TEMPLATES = [
  // ===== 五大公会（开局占据前五榜） =====
  { id: 'wg_iron', tier: 'major', name: '铁誓佣兵团', icon: '🛡️', css: '#60a5fa', raceBias: 'human',
    motto: '契约重于性命', power: 120, wealth: 220, reputation: 28, stance: 'friendly',
    relation: 1, depthRange: [1, 6], members: 18 },
  { id: 'wg_verdant', tier: 'major', name: '苍翠之环', icon: '🌿', css: '#6fe3c4', raceBias: 'elf',
    motto: '深渊亦有季候', power: 135, wealth: 160, reputation: 32, stance: 'friendly',
    relation: 1, depthRange: [3, 10], members: 15 },
  { id: 'wg_cinder', tier: 'major', name: '灰烬牙', icon: '🪓', css: '#ff8a5c', raceBias: 'beast',
    motto: '弱者不配分食', power: 165, wealth: 130, reputation: 8, stance: 'rival',
    relation: -1, depthRange: [2, 9], members: 22 },
  { id: 'wg_coin', tier: 'major', name: '金鳞商会', icon: '🪙', css: '#fbbf24', raceBias: 'goblin',
    motto: '没有买不到的路', power: 118, wealth: 340, reputation: 18, stance: 'neutral',
    relation: 0, depthRange: [1, 7], members: 20 },
  { id: 'wg_veil', tier: 'major', name: '星帷秘会', icon: '🔮', css: '#c084fc', raceBias: null,
    motto: '凝视深渊者亦被凝视', power: 180, wealth: 190, reputation: 20, stance: 'neutral',
    relation: 0, depthRange: [6, 15], members: 12 },

  // ===== 小公会（不上榜，总数可见；会被前五吞并） =====
  { id: 'wg_s01', tier: 'small', name: '铜钉互助会', icon: '🔨', css: '#b08968', raceBias: null,
    motto: '修门补甲，也替人拼命', power: 62, wealth: 85, reputation: 7, stance: 'neutral',
    relation: 0, depthRange: [1, 5], members: 8 },
  { id: 'wg_s02', tier: 'small', name: '蕨影猎团', icon: '🏹', css: '#4ade80', raceBias: 'elf',
    motto: '林下无回声', power: 58, wealth: 72, reputation: 9, stance: 'neutral',
    relation: 0, depthRange: [2, 7], members: 7 },
  { id: 'wg_s03', tier: 'small', name: '黑水渡鸦', icon: '🐦', css: '#64748b', raceBias: 'human',
    motto: '渡水不留名', power: 54, wealth: 96, reputation: 5, stance: 'neutral',
    relation: 0, depthRange: [1, 5], members: 8 },
  { id: 'wg_s04', tier: 'small', name: '半牙氏族', icon: '🦴', css: '#d97706', raceBias: 'beast',
    motto: '咬住就不松口', power: 70, wealth: 60, reputation: 4, stance: 'rival',
    relation: -1, depthRange: [1, 6], members: 9 },
  { id: 'wg_s05', tier: 'small', name: '拾穗人', icon: '🌾', css: '#a3a36a', raceBias: null,
    motto: '别人漏下的，我们捡', power: 46, wealth: 70, reputation: 3, stance: 'neutral',
    relation: 0, depthRange: [1, 4], members: 6 },
  { id: 'wg_s06', tier: 'small', name: '断锚兄弟会', icon: '⚓', css: '#38bdf8', raceBias: 'human',
    motto: '上了岸才算数', power: 66, wealth: 88, reputation: 6, stance: 'neutral',
    relation: 0, depthRange: [2, 6], members: 8 },
  { id: 'wg_s07', tier: 'small', name: '灰耳洞窟团', icon: '🐀', css: '#84cc16', raceBias: 'goblin',
    motto: '耳朵尖，手更快', power: 52, wealth: 110, reputation: 2, stance: 'neutral',
    relation: -1, depthRange: [1, 6], members: 9 },
  { id: 'wg_s08', tier: 'small', name: '月苔哨队', icon: '🌙', css: '#818cf8', raceBias: 'elf',
    motto: '只在月色里换岗', power: 60, wealth: 64, reputation: 10, stance: 'friendly',
    relation: 1, depthRange: [3, 8], members: 6 },
  { id: 'wg_s09', tier: 'small', name: '铁砂帮', icon: '⛓️', css: '#f59e0b', raceBias: 'beast',
    motto: '沙里淘铁，铁里淘命', power: 72, wealth: 58, reputation: 3, stance: 'rival',
    relation: -1, depthRange: [2, 7], members: 10 },
  { id: 'wg_s10', tier: 'small', name: '白石守夜人', icon: '🕯️', css: '#e2e8f0', raceBias: 'human',
    motto: '灯灭之前，人不退', power: 64, wealth: 80, reputation: 11, stance: 'friendly',
    relation: 1, depthRange: [2, 7], members: 7 },
  { id: 'wg_s11', tier: 'small', name: '棘刺佣队', icon: '🌵', css: '#65a30d', raceBias: 'beast',
    motto: '碰一下要疼三天', power: 56, wealth: 70, reputation: 4, stance: 'neutral',
    relation: 0, depthRange: [1, 5], members: 7 },
  { id: 'wg_s12', tier: 'small', name: '暮钟学会', icon: '🕰️', css: '#94a3b8', raceBias: null,
    motto: '钟响三声，各安其位', power: 68, wealth: 120, reputation: 13, stance: 'neutral',
    relation: 0, depthRange: [3, 9], members: 6 },
  { id: 'wg_s13', tier: 'small', name: '鼹鼠工坊', icon: '⛏️', css: '#ca8a04', raceBias: 'goblin',
    motto: '往下挖，总有钱', power: 48, wealth: 95, reputation: 4, stance: 'neutral',
    relation: 0, depthRange: [1, 5], members: 8 },
  { id: 'wg_s14', tier: 'small', name: '雾松游骑', icon: '🐎', css: '#5eead4', raceBias: 'elf',
    motto: '雾起时我们在', power: 65, wealth: 68, reputation: 8, stance: 'friendly',
    relation: 1, depthRange: [2, 8], members: 6 },
  { id: 'wg_s15', tier: 'small', name: '盐井护卫', icon: '🧂', css: '#cbd5e1', raceBias: null,
    motto: '守住一口井，就是守住一条路', power: 50, wealth: 76, reputation: 6, stance: 'neutral',
    relation: 0, depthRange: [1, 4], members: 7 },
  { id: 'wg_s16', tier: 'small', name: '空棺佣队', icon: '⚰️', css: '#a78bfa', raceBias: null,
    motto: '棺材是给别人留的', power: 74, wealth: 64, reputation: 1, stance: 'rival',
    relation: -1, depthRange: [3, 8], members: 9 },
  { id: 'wg_s17', tier: 'small', name: '赤苔矿帮', icon: '🪨', css: '#fb7185', raceBias: 'goblin',
    motto: '矿脉之下不分你我', power: 44, wealth: 82, reputation: 2, stance: 'neutral',
    relation: -1, depthRange: [1, 4], members: 7 },
  { id: 'wg_s18', tier: 'small', name: '风蚀旅团', icon: '🌪️', css: '#7dd3fc', raceBias: 'human',
    motto: '走过的地方只剩风', power: 57, wealth: 74, reputation: 5, stance: 'neutral',
    relation: 0, depthRange: [2, 6], members: 6 },
  { id: 'wg_s19', tier: 'small', name: '幽苔药庐', icon: '🌱', css: '#34d399', raceBias: 'elf',
    motto: '毒与药只隔一层皮', power: 42, wealth: 90, reputation: 9, stance: 'friendly',
    relation: 1, depthRange: [1, 5], members: 5 },
  { id: 'wg_s20', tier: 'small', name: '石喉部落', icon: '🗿', css: '#78716c', raceBias: 'beast',
    motto: '石头不开口，我们开口', power: 61, wealth: 52, reputation: 2, stance: 'rival',
    relation: -1, depthRange: [2, 6], members: 8 }
];

export function createInitialWorldGuilds() {
  return WORLD_GUILD_TEMPLATES.map(g => ({
    ...g, status: 'active', age: 0, foundedTurn: 0,
    absorbedBy: null, absorbedTurn: null
  }));
}

// 综合实力评分：决定前五榜排名与吞并判定
export function guildScore(g) {
  return Math.round((g.power || 0) + (g.wealth || 0) * 0.12 + (g.reputation || 0) * 1.1);
}
export function activeWorldGuilds(g) {
  return (g.worldGuilds || []).filter(x => x.status === 'active');
}
export function rankedWorldGuilds(g, n = 5) {
  return activeWorldGuilds(g)
    .sort((a, b) => guildScore(b) - guildScore(a) || (b.power || 0) - (a.power || 0))
    .slice(0, n);
}

// ---------- 掠夺者：躲在暗处抢战利品的小队 ----------
export const LOOTER = {
  // 普通/精英战胜利后的伏击概率（Boss 战不触发）
  ambushChance: (tier) => tier === 'elite' ? 0.30 : tier === 'normal' ? 0.22 : 0,
  // 不阻拦时被夺走的大半
  lossShare: 0.78,
  // 赎人时要求队伍整体战力高于对方多少
  ransomPowerRatio: 1.08,
  ransomCost: (cap) => Math.round(45 + (cap.captor?.depth || 1) * 16 + (cap.unit?.level || 1) * 10),
  killChance: (brutal) => brutal ? 0.25 : 0.04
};

const LOOTER_BANDS = ['无徽劫掠队', '断手拾荒帮', '黑巷客', '灰手帮', '拾血者'];

export function createLooterSquad(g, opts = {}) {
  const depth = opts.depth || g.depth || 1;
  const guilds = activeWorldGuilds(g);
  const withGuild = opts.withGuild !== undefined ? opts.withGuild : Math.random() < 0.58;
  let guild = null;
  if (withGuild && guilds.length) {
    // 劫掠者更常打着关系一般、声誉偏低或敌对小公会的旗号
    const bleak = guilds.filter(x => (x.relation || 0) <= 0 || x.stance === 'rival' || (x.reputation || 0) < 15);
    guild = pick(bleak.length ? bleak : guilds);
  }
  const raceId = opts.raceId || pick(Object.keys(RACES));
  const race = RACES[raceId];
  const brutal = opts.brutal !== undefined ? opts.brutal : Math.random() < 0.35;
  const power = Math.round((58 + (depth - 1) * 22 + Math.random() * 10) * (brutal ? 1.14 : 1));
  return {
    id: 'lt_' + Math.random().toString(36).slice(2, 9),
    name: guild ? `${guild.name}·黑手` : `${race.name}${pick(LOOTER_BANDS)}`,
    leaderName: pick(COMPANION_NAMES) + '·蒙面',
    raceId,
    guildId: guild ? guild.id : null,
    guildName: guild ? guild.name : null,
    brutal, power, depth,
    memberCount: 2 + (depth >= 5 ? 1 : 0),
    status: 'atLarge'
  };
}

export function looterIntro(l) {
  if (!l) return '';
  const race = RACES[l.raceId] || RACES.human;
  return `${l.name}（${race.icon}${race.name} · ${l.guildId ? '隶属【' + l.guildName + '】' : '无公会'}${l.brutal ? ' · 出手狠辣' : ''}）`;
}

// 掠夺者战的敌人：按层缩放，头目更硬，残暴队伍可能多一人
export function generateLooterEnemies(depth, looter) {
  const count = Math.min(3, 2 + (depth >= 6 || looter?.brutal ? 1 : 0));
  const raceIds = Object.keys(RACES);
  const start = Math.max(0, raceIds.indexOf(looter?.raceId));
  return Array.from({ length: count }, (_, i) => {
    const e = generateEnemy(depth, 'normal');
    const r = RACES[raceIds[(start + i) % raceIds.length]];
    const leader = i === 0;
    const hp = Math.max(12, Math.round(e.maxHp * (leader ? 1.35 : 0.92) * (looter?.brutal ? 1.1 : 1)));
    e.uid = 'ltu_' + Math.random().toString(36).slice(2, 9);
    e.name = (leader ? '劫掠头目·' : '劫掠者·') + r.name;
    e.icon = leader ? '🗡️' : r.icon;
    e.color = r.color;
    e.hp = hp; e.maxHp = hp;
    e.atk = Math.max(2, Math.round(e.atk * (leader ? 1.18 : 0.95) * (looter?.brutal ? 1.08 : 1)));
    e.xp = 0; e.wealth = 0;
    e.elite = false; e.boss = false; e.isLooter = true;
    e.mechanic = null; e.quote = null; e.poison = false; e.caster = false;
    e.intent = 'attack'; e.charging = false; e.poisonTurns = 0; e.tauntedBy = null; e.alive = true;
    return e;
  });
}

const SQUAD_SUFFIX = ['斥候组', '先行队', '拾荒小队', '巡弋队', '掘深层小队', '火把队', '游侠组', '猎团'];

// 小队档案：有公会 / 无公会两种来源；档案可序列化，用于日后重逢解锁额外选项
export function createSquadProfile(g, opts = {}) {
  const depth = g.depth || 1;
  const guilds = activeWorldGuilds(g);
  const withGuild = opts.withGuild !== undefined ? opts.withGuild : Math.random() < 0.5;
  let guild = null;
  if (withGuild && guilds.length) {
    // 名门更容易在地牢里挂牌，但小公会也会出现
    const notable = [...guilds].sort((a, b) => guildScore(b) - guildScore(a)).slice(0, 8);
    const pool = Math.random() < 0.7 ? notable : guilds;
    // 有公会时优先匹配该公会的种族倾向，让世界设定自洽
    const biased = opts.raceId ? pool.filter(x => x.raceBias === opts.raceId) : [];
    guild = biased.length && Math.random() < 0.65 ? pick(biased) : pick(pool);
  }
  const raceId = opts.raceId || (guild?.raceBias && Math.random() < 0.55 ? guild.raceBias : null);
  const candidate = createCompanion(depth, raceId);
  const race = RACES[candidate.raceId];
  const memberCount = 2 + Math.floor(Math.random() * 2);
  const squadName = guild
    ? `${guild.name}·${SQUAD_SUFFIX[Math.floor(Math.random() * SQUAD_SUFFIX.length)]}`
    : `${race.name}${SQUAD_SUFFIX[Math.floor(Math.random() * SQUAD_SUFFIX.length)]}`;
  const squad = {
    id: 'sq_' + Math.random().toString(36).slice(2, 9),
    name: squadName,
    raceId: candidate.raceId,
    leaderName: candidate.name,
    guildId: guild ? guild.id : null,
    guildName: guild ? guild.name : null,
    memberCount,
    candidate,
    flags: {},
    bond: 0,
    firstDepth: depth,
    lastDepth: depth,
    lastSeenTurn: g.worldTurn || 0,
    note: ''
  };
  candidate.squadId = squad.id;
  candidate.guildId = squad.guildId;
  candidate.guildName = squad.guildName;
  return squad;
}

export function squadIntro(squad) {
  const race = RACES[squad.raceId];
  const c = squad.candidate;
  return `${squad.name}（${race.icon}${race.name} · ${c.name} Lv.${c.level} · ${squad.guildId ? '隶属【' + squad.guildName + '】' : '无公会 · 独立组队'}）`;
}

export const BOND_LABELS = {
  helped: '曾并肩退敌', rescued: '曾出手相救', cardGiven: '收过公会名片',
  traded: '有过交易', sharedFire: '共宿篝火', refused: '曾婉拒邀约',
  intel: '交换过情报', betrayed: '有过旧怨', escort: '曾护送同行'
};

// ---------- 随机事件库 ----------
// 设计约束：所有选项在「选择前」只描述行动意图，不泄露奖励、惩罚、成功率或是否触发战斗；
// 结果统一在选择后由 game.js 结算并揭示。special 事件额外挂靠小队档案与长期后果。
export const EVENTS = [
  // ========== 一、小队与人际关系（特殊事件，带长期后果） ==========
  {
    id: 'encounterSquad', icon: '⚔️', title: '偶遇探索小队', minDepth: 1, weight: 14,
    squadEvent: true, special: true,
    text: (g, ctx) => ctx?.isReunion
      ? `转过石柱，你们又撞见了${ctx.squad.name}。${ctx.squad.candidate.name}一眼认出你们的徽记，抬手示意随从暂且按住兵刃。\n「又是你们。这回是同行，还是别的事？」`
      : `火把的光在拐角处交汇，一支小队正停下脚步。领队抬手示意你们别动，目光在你们的徽记上停留片刻。\n「${['另一支下来的人？','这层归我们探过了。','看装束，不像地牢里的东西。'][Math.floor(Math.random()*3)]}」`,
    speaker: '陌生小队领队',
    build: (g, acq) => {
      const squad = acq || createSquadProfile(g);
      return { candidate: squad.candidate, squad, intro: squadIntro(squad), isReunion: !!acq };
    },
    choices: [
      { label: '上前攀谈，问问这层的见闻', key: 'talk', desc: '以交谈试探彼此的立场', outcome: 'recruit' },
      { label: '提议分摊补给，换取一段同行', key: 'trade', cost: 40, desc: '拿出一笔补给作为诚意', outcome: 'recruitTrade' },
      { label: '邀对方切磋一两招', key: 'spar', requires: 'strong', desc: '以实力开口，不靠言辞', outcome: 'spar' },
      { label: '点头致意，错身而过', key: 'leave', desc: '各走各的路', outcome: 'leave' }
    ]
  },
  {
    id: 'rescueSquad', icon: '🆘', title: '被困的探险小队', minDepth: 2, weight: 13,
    squadEvent: true, special: true,
    text: (g, ctx) => `甬道深处传来断断续续的敲击声。${ctx?.squad?.name || '一队下潜者'}被塌陷石柱困在余烬火把旁，其中一人手臂流血不止。\n「救……救我们出去！上面的人不会再下来了……」`,
    speaker: '被困者',
    build: (g, acq) => {
      const squad = acq || createSquadProfile(g);
      return { candidate: squad.candidate, squad, intro: squadIntro(squad), isReunion: !!acq };
    },
    choices: [
      { label: '合力搬开压顶的石柱', key: 'lift', requires: 'strong', desc: '靠队伍的臂力硬撑', outcome: 'rescueRecruit' },
      { label: '置办撬杠与绳索，慢慢凿开缝隙', key: 'dig', cost: 20, desc: '先备齐工具再动手', outcome: 'rescueRecruit' },
      { label: '把干粮与药剂从缝隙递进去', key: 'supply', desc: '留下能撑到救援的物资', outcome: 'rescueSupply' },
      { label: '记下方位，继续下潜', key: 'ignore', desc: '不介入此事', outcome: 'ignore' }
    ]
  },
  {
    id: 'rescuePerson', icon: '🩹', title: '废墟中的幸存者', minDepth: 1, weight: 11,
    special: true,
    text: () => `一具翻倒的营帐旁，半埋着一名昏迷的${['游侠','学徒','雇佣兵','医师'][Math.floor(Math.random()*4)]}。对方怀里还攥着半张残破的地图，呼吸微弱。`,
    speaker: '幸存者（昏迷）',
    build: (g) => {
      const squad = createSquadProfile(g, { withGuild: Math.random() < 0.35, memberCount: 1 });
      squad.name = squad.leaderName;
      return { candidate: squad.candidate, squad, intro: squadIntro(squad), bonus: 0.08 };
    },
    choices: [
      { label: '用药物与魔力救治，再问是否愿同行', key: 'heal', desc: '先救人，再开口', outcome: 'rescueRecruit' },
      { label: '以兽族的方式把她摇醒', key: 'intimidate', raceOnly: 'beast', desc: '粗野，但直接', outcome: 'rescueRecruitBeast' },
      { label: '以精灵的安抚之语唤回神识', key: 'soothe', raceOnly: 'elf', desc: '顺着自然的节拍低语', outcome: 'rescueRecruitElf' },
      { label: '取走地图与钱袋', key: 'loot', desc: '不唤醒对方', outcome: 'loot' }
    ]
  },
  {
    id: 'squadAmbush', icon: '⚔️', title: '被围攻的小队', minDepth: 2, weight: 14,
    squadEvent: true, special: true,
    text: (g, ctx) => `甬道尽头杀声骤起。${ctx?.squad?.name || '一支小队'}被三头深渊兽逼进死角，领队一侧已经见血，长柄武器抵着石壁勉强招架。\n他们看见了你们，却没来得及喊话。`,
    speaker: '混战中的领队',
    build: (g, acq) => {
      const squad = acq || createSquadProfile(g);
      return { candidate: squad.candidate, squad, intro: squadIntro(squad), isReunion: !!acq };
    },
    choices: [
      { label: '从侧翼切入，与她们背靠背作战', key: 'help', desc: '先把眼前的怪物解决掉', outcome: 'helpSquadRecruit' },
      { label: '高声呼应，佯作包抄牵制敌群', key: 'flank', desc: '不必贴身，先乱其阵脚', outcome: 'helpSquadRecruit' },
      { label: '退到石门后静观其变', key: 'watch', desc: '不表态', outcome: 'squadWatch' },
      { label: '趁乱从她们身后取走行囊', key: 'rob', desc: '混战是最好的掩护', outcome: 'squadRob' }
    ]
  },
  {
    id: 'squadCampfire', icon: '🏕️', title: '同一堆篝火', minDepth: 1, weight: 10,
    squadEvent: true, special: true,
    text: (g, ctx) => `安全屋的火堆旁已经坐着人。${ctx?.squad?.name || '另一支小队'}把武器横在膝上，往火里添了一块干柴，给你们挪出半边石阶。\n「火是共用的，话随你说。」`,
    speaker: '篝火旁的领队',
    build: (g, acq) => {
      const squad = acq || createSquadProfile(g);
      return { candidate: squad.candidate, squad, intro: squadIntro(squad), isReunion: !!acq };
    },
    choices: [
      { label: '坐下分食，交换各层见闻', key: 'share', desc: '把情报摊在火光里', outcome: 'campShare' },
      { label: '拿出物资，谈一笔买卖', key: 'trade', desc: '以物易物', outcome: 'campTrade' },
      { label: '比试一场，点到为止', key: 'spar', desc: '以招式会友', outcome: 'campSpar' },
      { label: '向对方提起同行的可能', key: 'recruit', desc: '把话往长远里说', outcome: 'recruit' },
      { label: '道谢后另找角落歇脚', key: 'leave', desc: '保持距离', outcome: 'leave' }
    ]
  },
  {
    id: 'rivalSquad', icon: '💎', title: '同一件遗物', minDepth: 2, weight: 9,
    squadEvent: true, special: true,
    text: (g, ctx) => `石匣刚被撬开一半，另一支小队的手也按了上来。${ctx?.squad?.name || '对方领队'}眯起眼，指节扣紧了刀柄。\n匣中只剩一件东西，火把把两边的影子拉得很长。`,
    speaker: '石匣旁的领队',
    build: (g, acq) => {
      const squad = acq || createSquadProfile(g);
      return { candidate: squad.candidate, squad, intro: squadIntro(squad), isReunion: !!acq };
    },
    choices: [
      { label: '收手退开，让对方先取', key: 'yield', desc: '不为此物翻脸', outcome: 'rivalYield' },
      { label: '出价买下这份归属', key: 'bid', cost: 30, desc: '先谈一个价', outcome: 'rivalBid' },
      { label: '谁也不让，直接亮兵刃', key: 'contest', desc: '凭本事定归属', outcome: 'rivalContest' },
      { label: '提议各出一半人力，共享此物', key: 'propose', desc: '把对手变成伙伴', outcome: 'rivalPropose' }
    ]
  },
  {
    id: 'woundedMessenger', icon: '✉️', title: '受伤的公会信使', minDepth: 2, weight: 8,
    special: true,
    text: (g, ctx) => {
      const guild = ctx?.targetGuild || pick(rankedWorldGuilds(g, 8)) || createInitialWorldGuilds()[0];
      return `一个胸口缠着渗血布条的人倚在墙根，怀里死死捂着封有【${guild.name}】火漆的密函。\n「帮我……把它送到上层联络点。别让灰烬里的人截去……」`;
    },
    speaker: '垂死的信使',
    build: (g) => ({ targetGuild: pick(rankedWorldGuilds(g, 8)) || createInitialWorldGuilds()[0] }),
    choices: [
      { label: '替他护送密函到联络点', key: 'escort', desc: '接过火漆封好的信', outcome: 'messengerEscort' },
      { label: '替他回报口信，不碰那封信', key: 'deliver', desc: '只带一句口头交代', outcome: 'messengerEscort' },
      { label: '拆开火漆，看看写了什么', key: 'intercept', desc: '先读内容再说', outcome: 'messengerIntercept' },
      { label: '扶他到通风处，其余不插手', key: 'ignore', desc: '只做举手之劳', outcome: 'messengerIgnore' }
    ]
  },
  {
    id: 'guildEnvoy', icon: '🎴', title: '递名片的使节', minDepth: 3, weight: 8,
    special: true,
    text: (g, ctx) => {
      const guild = ctx?.targetGuild || pick(rankedWorldGuilds(g, 8)) || createInitialWorldGuilds()[0];
      return `一个衣饰整洁得与地牢格格不入的人拦在石阶上，双手呈上一张压印徽记的名片。\n「【${guild.name}】听说了你们的事。${guild.motto}——不知阁下可有意坐下来谈？」`;
    },
    speaker: '公会使节',
    build: (g) => {
      const guild = pick(rankedWorldGuilds(g, 8)) || createInitialWorldGuilds()[0];
      const squad = createSquadProfile(g, { withGuild: true, raceId: guild.raceBias });
      squad.guildId = guild.id; squad.guildName = guild.name;
      squad.candidate.guildId = guild.id; squad.candidate.guildName = guild.name;
      squad.candidate.squadId = squad.id;
      return { targetGuild: guild, squad, candidate: squad.candidate, intro: squadIntro(squad) };
    },
    choices: [
      { label: '接过名片，听听对方的条件', key: 'accept', desc: '先坐下来谈', outcome: 'envoyAccept' },
      { label: '反问：你们能替我们做什么', key: 'counter', desc: '把话题扳回自己这边', outcome: 'envoyCounter' },
      { label: '借机打探他们队里有没有愿换门庭的人', key: 'recruit', desc: '把话头引向人心', outcome: 'recruit' },
      { label: '婉言谢绝，径直下潜', key: 'decline', desc: '不结这个缘', outcome: 'envoyDecline' }
    ]
  },
  {
    id: 'deserter', icon: '🏳️', title: '脱队者', minDepth: 3, weight: 7,
    special: true,
    text: (g, ctx) => {
      const guild = ctx?.targetGuild || pick(rankedWorldGuilds(g, 8)) || createInitialWorldGuilds()[0];
      return `一个卸了徽章的人蹲在岔口，盔甲上还留着【${guild.name}】的印记。\n「我不回去了……这层以下没人管我们死活。你们收不收我？」`;
    },
    speaker: '卸下徽章的人',
    build: (g) => {
      const guild = pick(rankedWorldGuilds(g, 8)) || createInitialWorldGuilds()[0];
      const squad = createSquadProfile(g, { withGuild: false });
      squad.guildId = guild.id; squad.guildName = guild.name;
      squad.name = `${guild.name}·脱队者`;
      squad.candidate.guildId = guild.id; squad.candidate.guildName = guild.name;
      squad.candidate.squadId = squad.id;
      return { candidate: squad.candidate, squad, intro: squadIntro(squad), targetGuild: guild };
    },
    choices: [
      { label: '收留他，不问旧账', key: 'shelter', desc: '给他一个位置', outcome: 'deserterShelter' },
      { label: '按规矩把他交还原公会', key: 'return', desc: '不替人背弃契约', outcome: 'deserterReturn' },
      { label: '索要一笔「带路费」再放人', key: 'ransom', desc: '先谈价钱', outcome: 'deserterRansom' },
      { label: '不理会，继续赶路', key: 'leave', desc: '与他无关', outcome: 'leave' }
    ]
  },
  {
    id: 'reunionSquad', icon: '🤝', title: '旧识重逢', minDepth: 2, weight: 10,
    squadEvent: true, special: true, reunionOnly: true,
    available: (g) => Object.keys(g.acquaintances || {}).length > 0,
    text: (g, ctx) => `火把转过一道弯，你认出了那面熟悉的队旗。${ctx.squad.name}正停在水渍前清点装备，${ctx.squad.candidate.name}抬头看见你，愣了一瞬，随即扬了扬下巴。\n「${ctx.squad.flags.helped || ctx.squad.flags.rescued ? '又见面了。上回的账，我一直记着。' : ctx.squad.flags.cardGiven ? '名片还留着吧？这次总该多聊两句。' : '巧了，这层又撞上你们。'}」`,
    speaker: '旧识领队',
    build: (g, acq) => {
      const squad = acq;
      return { candidate: squad.candidate, squad, intro: squadIntro(squad), isReunion: true, choices: reunionChoices(g, squad) };
    },
    choices: []
  },

  // ========== 二、遗迹与深层探索 ==========
  {
    id: 'abandonedCamp', icon: '🏕️', title: '废弃营地', minDepth: 1, weight: 10,
    text: () => `篝火早已熄灭，帐篷被撕开一道口子。石桌上留着半份干粮、几枚散落的钱币，还有一本写满潦草笔迹的日志。\n「……第七层以下的东西，不该用火照……」`,
    choices: [
      { label: '翻遍帐篷与石桌', key: 'search', desc: '仔细搜一遍', outcome: 'search' },
      { label: '就着余光读那本日志', key: 'read', desc: '看清前人的笔迹', outcome: 'read' },
      { label: '添些柴火，在此歇脚', key: 'rest', desc: '让队伍缓一缓', outcome: 'rest' }
    ]
  },
  {
    id: 'ancientAltar', icon: '🕯️', title: '古老祭坛', minDepth: 2, weight: 9,
    text: () => `黑石祭坛上嵌着一枚跳动的晶体，四周刻着早已失传的铭文。靠近时，你听见自己的心跳与它渐渐同频。\n「献上些什么，换取些些什么。」`,
    choices: [
      { label: '把钱币放进祭坛凹槽', key: 'gold', cost: 30, desc: '按铭文所示献金', outcome: 'altarGold' },
      { label: '以指尖血沿刻痕抹过', key: 'blood', desc: '让血代替语言', outcome: 'altarBlood' },
      { label: '把那枚晶体撬下来', key: 'steal', raceOnly: 'goblin', desc: '先下手为强', outcome: 'altarSteal' },
      { label: '收起手，绕开祭坛', key: 'leave', desc: '不打扰它', outcome: 'leave' }
    ]
  },
  {
    id: 'wishingSpring', icon: '⛲', title: '幽蓝泉眼', minDepth: 1, weight: 9,
    text: () => `一汪幽蓝色的泉水从岩缝中渗出，水面平静得没有一丝波纹。掬一捧在手心，凉意顺着指骨往上爬。`,
    choices: [
      { label: '俯身饮下泉水', key: 'drink', desc: '让队伍都喝一点', outcome: 'springHeal' },
      { label: '以精灵之语呼唤泉底的东西', key: 'elf', raceOnly: 'elf', desc: '轻声与它对话', outcome: 'springElf' },
      { label: '投一枚钱币进泉眼', key: 'coin', cost: 15, desc: '按旧俗许个愿', outcome: 'springWish' }
    ]
  },
  {
    id: 'collapsedCaravan', icon: '📦', title: '倾覆的商队', minDepth: 2, weight: 8,
    text: () => `木车侧翻在碎石堆里，货箱散了一地，几匹驮兽的残骸旁还带着商会的火漆印记。空气里有淡淡的香料与血腥味。`,
    choices: [
      { label: '逐一清点散落的货箱', key: 'loot', desc: '看看还剩下什么', outcome: 'caravanLoot' },
      { label: '顺着血迹寻找活口', key: 'escort', desc: '先救人', outcome: 'caravanEscort' },
      { label: '以人族商契名义整理失物', key: 'guild', raceOnly: 'human', desc: '按规矩立据', outcome: 'caravanHuman' }
    ]
  },
  {
    id: 'trapCorridor', icon: '⚙️', title: '机关长廊', minDepth: 3, weight: 8,
    text: () => `地砖间有细微的错位，墙缝里隐约可见弩孔。地上散落着几支已经折断的箭矢——有人比你先来过，但没能走过去。`,
    choices: [
      { label: '贴着墙缝快步冲过去', key: 'dash', desc: '靠身法抢时间', outcome: 'trapDash' },
      { label: '蹲下拆解地砖下的机括', key: 'disable', raceOnly: 'goblin', desc: '先从根上断掉它', outcome: 'trapGoblin' },
      { label: '举盾护住要害，一步步踏过去', key: 'tank', desc: '以厚度换安稳', outcome: 'trapTank' }
    ]
  },
  {
    id: 'memoryStone', icon: '🪨', title: '记忆石碑', minDepth: 2, weight: 7,
    text: () => `石碑上密密麻麻刻着历届下潜者的名字，最新的一行还带着未干的凿痕。指尖触上去，某段不属于你的记忆一闪而过。`,
    choices: [
      { label: '把掌心按在碑面上', key: 'read', desc: '读一段前人的记忆', outcome: 'memoryRead' },
      { label: '借凿子在最末刻下名字', key: 'carve', cost: 10, desc: '留下自己的痕迹', outcome: 'memoryCarve' }
    ]
  },
  {
    id: 'forkedTunnel', icon: '🪜', title: '分岔的巷道', minDepth: 1, weight: 8,
    text: () => `前方裂成两条路：左边飘着烤肉香与微弱灯火，右边只有冷风与更深的黑暗。地上有一行匆忙抹去的脚印。`,
    choices: [
      { label: '往有灯火的那侧走', key: 'left', desc: '先看看有没有补给', outcome: 'forkLeft' },
      { label: '往更黑的那侧走', key: 'right', desc: '不避开未知', outcome: 'forkRight' },
      { label: '蹲下细辨被抹去的足迹', key: 'track', raceOnly: 'elf', desc: '让痕迹自己说话', outcome: 'forkElf' }
    ]
  },
  {
    id: 'sunkenLibrary', icon: '📚', title: '沉没藏书室', minDepth: 4, weight: 7,
    text: () => `半浸在冷水里的书架歪斜着，羊皮卷被水汽泡得发胀。其中一册仍摊在石台上，墨迹像刚干不久：「层非尽头，誓才是。」`,
    choices: [
      { label: '逐卷辨读尚能辨认的文字', key: 'study', desc: '沉下心读', outcome: 'libraryStudy' },
      { label: '抄录残页带回', key: 'copy', desc: '把能带走的都记下', outcome: 'libraryCopy' },
      { label: '把受潮的卷册拢起焚掉', key: 'burn', desc: '让它们归于灰', outcome: 'libraryBurn' }
    ]
  },
  {
    id: 'crystalCavern', icon: '💠', title: '晶簇洞窟', minDepth: 3, weight: 7,
    text: () => `一整面岩壁长满幽紫晶簇，每一步都把火光折成数十道碎影。晶根深处有极轻的嗡鸣，像有什么正在缓慢呼吸。`,
    choices: [
      { label: '敲下最外层的晶簇', key: 'mine', desc: '取走能带走的部分', outcome: 'crystalMine' },
      { label: '静立片刻，不动一物', key: 'leave', desc: '让嗡鸣自己平息', outcome: 'crystalLeave' },
      { label: '以精灵之力与嗡鸣应和', key: 'elf', raceOnly: 'elf', desc: '试着听懂它的节拍', outcome: 'crystalElf' },
      { label: '寻晶脉最密处下手', key: 'goblin', raceOnly: 'goblin', desc: '挑最值钱的那几根', outcome: 'crystalGoblin' }
    ]
  },
  {
    id: 'forgottenForge', icon: '⚒️', title: '遗忘锻炉', minDepth: 3, weight: 7,
    text: () => `炉膛里竟还有暗红的余烬，铁砧上搁着一把未打完的短刃。风箱旁压着半张字条：「炉火认血，不认金。」`,
    choices: [
      { label: '把随身兵器架上铁砧重淬', key: 'temper', desc: '借余火再炼一次', outcome: 'forgeTemper' },
      { label: '拆下金属件熔成锭子', key: 'melt', desc: '按重量算价值', outcome: 'forgeMelt' },
      { label: '加固护甲与扣环', key: 'repair', desc: '先把身上要紧处补牢', outcome: 'forgeRepair' }
    ]
  },
  {
    id: 'echoChamber', icon: '🔊', title: '回音密室', minDepth: 4, weight: 6,
    text: () => `圆顶石室把最轻的呼吸都反复送回耳边。你说出一个字，回声却比你多停顿了半拍，仿佛有谁在墙后学着你的口型。`,
    choices: [
      { label: '朝圆顶喊一声', key: 'call', desc: '看回声怎样答你', outcome: 'echoCall' },
      { label: '闭上眼，静静听它重复什么', key: 'listen', desc: '不打断它', outcome: 'echoListen' },
      { label: '以兽族长啸压过回声', key: 'beast', raceOnly: 'beast', desc: '用声浪正面撞回去', outcome: 'echoBeast' }
    ]
  },
  {
    id: 'boneOssuary', icon: '🦴', title: '无名骨冢', minDepth: 3, weight: 6,
    text: () => `层层叠叠的骸骨砌成半人高的墙，每一具额骨上都刻着同一枚断环徽记。风穿过骨缝，发出近似叹息的声响。`,
    choices: [
      { label: '搬开碎石，把散落的遗骨归拢安葬', key: 'bury', desc: '给它们一个整齐的收束', outcome: 'ossuaryBury' },
      { label: '从骨堆里挑出尚可用的器物', key: 'loot', desc: '只取有用之物', outcome: 'ossuaryLoot' },
      { label: '拈起一枚额骨细看断环刻痕', key: 'read', desc: '追溯这枚徽记的来历', outcome: 'ossuaryRead' }
    ]
  },

  // ========== 三、交易、势力与道德抉择 ==========
  {
    id: 'shadowMerchant', icon: '🛒', title: '提灯商人', minDepth: 1, weight: 8,
    text: () => `一件兜帽斗篷从阴影里浮出来，摊位上摆着几件来路不明的器物。\n「不问来处，不问去处。只问你出得起多少。」`,
    choices: [
      { label: '挑一件带兜帽的器物', key: 'buy', cost: 45, desc: '问价，然后付账', outcome: 'merchantBuy' },
      { label: '要两瓶封口的小药瓶', key: 'potion', cost: 25, desc: '按摊上的价拿货', outcome: 'merchantPotion' },
      { label: '哥布林式地跟摊主磨半天价', key: 'haggle', raceOnly: 'goblin', desc: '从话缝里抠出便宜', outcome: 'merchantHaggle' },
      { label: '看一眼便走开', key: 'leave', desc: '不接话', outcome: 'leave' }
    ]
  },
  {
    id: 'cagedMage', icon: '🔮', title: '铁笼中的术士', minDepth: 3, weight: 7,
    text: () => `铁笼悬在半空，里面的老人须发皆白，手腕上锁着抑制魔力的铸环。\n「放我下来，我教你一记不在教科书里的法子。」`,
    choices: [
      { label: '抬手砸开铁笼的锁扣', key: 'free', desc: '先让人下来', outcome: 'mageFree' },
      { label: '以蛮力把整条锁链崩断', key: 'smash', raceOnly: 'beast', desc: '不必费心找钥匙', outcome: 'mageBeast' },
      { label: '递去药剂，换他一句口诀', key: 'deal', cost: 20, desc: '按他开的价交易', outcome: 'mageDeal' },
      { label: '任由铁笼悬在原地', key: 'leave', desc: '不涉此事', outcome: 'leave' }
    ]
  },
  {
    id: 'dungeonBroker', icon: '📜', title: '深渊掮客', minDepth: 3, weight: 7,
    special: true,
    text: (g, ctx) => {
      const guild = ctx?.targetGuild || pick(rankedWorldGuilds(g, 8)) || createInitialWorldGuilds()[0];
      return `石壁凹槽里塞着一卷悬赏羊皮纸，落款没有姓名，只压着一枚各公会都认的暗记。\n「最近【${guild.name}】的巡逻队在这一带很活跃。活儿不少，看你们接不接。」`;
    },
    speaker: '掮客的留字',
    build: (g) => ({ targetGuild: pick(rankedWorldGuilds(g, 8)) || createInitialWorldGuilds()[0] }),
    choices: [
      { label: '接下悬赏，去寻那支巡逻队', key: 'bounty', desc: '按羊皮纸上的方位动身', outcome: 'brokerBounty' },
      { label: '只买一份各层势力与公会情报', key: 'intel', desc: '先弄清局面', outcome: 'brokerIntel' },
      { label: '把别队的行踪卖给掮客', key: 'sell', desc: '换一笔干脆的报酬', outcome: 'brokerSell' },
      { label: '把羊皮纸塞回凹槽', key: 'leave', desc: '不接这单', outcome: 'leave' }
    ]
  },
  {
    id: 'starvingRefugees', icon: '🍲', title: '断粮的避难者', minDepth: 2, weight: 8,
    special: true,
    text: () => `坍塌的石拱下蜷着几个人，火堆只剩青烟。见你们过来，最先站起的那位把空水囊晃了晃，没敢开口要什么。\n其中一名腰间挂着剑，目光一直落在你们的装备上。`,
    speaker: '避难者',
    build: (g) => {
      const squad = createSquadProfile(g, { withGuild: false });
      return { candidate: squad.candidate, squad, intro: squadIntro(squad) };
    },
    choices: [
      { label: '把随身的干粮与药剂分给他们', key: 'feed', desc: '先填饱肚子', outcome: 'refugeFeed' },
      { label: '向腰间带剑的那位提出同行邀请', key: 'recruit', desc: '问问她愿不愿走', outcome: 'refugeRecruit' },
      { label: '向附近公会报信，让他们来处置', key: 'report', desc: '把这批人交出去', outcome: 'refugeReport' },
      { label: '绕开石拱继续赶路', key: 'leave', desc: '不停留', outcome: 'leave' }
    ]
  },
  {
    id: 'poisonedWell', icon: '☠️', title: '泛绿的水潭', minDepth: 3, weight: 6,
    text: () => `一潭积水浮着薄薄的绿膜，潭边散着几只翻肚的噬鼠。石壁上有人用炭条草草画了一枚公会徽记，又被狠狠划掉。`,
    choices: [
      { label: '用法术与药剂把水净化', key: 'purify', desc: '费些力气处理干净', outcome: 'wellPurify' },
      { label: '忍着异味掬水饮用', key: 'drink', desc: '赌一把', outcome: 'wellDrink' },
      { label: '在潭边补上另一支小队的徽记', key: 'blame', desc: '把这事栽到别人头上', outcome: 'wellBlame' }
    ]
  },
  {
    id: 'ancientPact', icon: '🗝️', title: '石门上的旧誓', minDepth: 4, weight: 6,
    special: true,
    text: () => `一道半掩的石门上刻着逐层下潜的誓词，末尾留了一行空位：「后来者，若承此约——」。门缝里透出的风带着铁锈与香灰的味道。`,
    choices: [
      { label: '以血在空位按下指印', key: 'blood', desc: '按旧礼立誓', outcome: 'pactBlood' },
      { label: '念出誓词，不留下痕迹', key: 'oath', desc: '只许诺，不立契', outcome: 'pactOath' },
      { label: '把刻字凿毁，推门而入', key: 'break', desc: '不认这道约束', outcome: 'pactBreak' }
    ]
  },
  {
    id: 'mirrorPool', icon: '🪞', title: '镜像之池', minDepth: 4, weight: 6,
    text: () => `黑水如镜，映出的却不是此刻的你们：镜中的队伍更疲惫，也更锋利。水面下似乎还有另一层光在缓慢翻转。`,
    choices: [
      { label: '俯身凝视镜中的自己', key: 'gaze', desc: '看清另一种可能', outcome: 'mirrorGaze' },
      { label: '把一件随身之物沉入池底', key: 'offer', desc: '做个交换', outcome: 'mirrorOffer' },
      { label: '以精灵之语问镜中之影', key: 'elf', raceOnly: 'elf', desc: '先开口的一方未必输', outcome: 'mirrorElf' }
    ]
  },
  {
    id: 'bellTower', icon: '🔔', title: '深渊钟楼', minDepth: 3, weight: 6,
    text: () => `半截铜钟斜挂在裂开的石梁上，钟身覆满青锈，钟舌却仍悬得端正。旁人用炭笔记了一句：「一声唤敌，三声引路。」`,
    choices: [
      { label: '用力撞响铜钟', key: 'ring', desc: '让声音传出去', outcome: 'bellRing' },
      { label: '卸下钟舌收进背包', key: 'silent', desc: '让钟从此安静', outcome: 'bellSilent' },
      { label: '按人族旧仪辨听钟身裂纹', key: 'human', raceOnly: 'human', desc: '读懂铸钟人的记号', outcome: 'bellHuman' }
    ]
  },

  // ========== 四、掠夺者与黑吃黑 ==========
  {
    id: 'robbedByLooters', icon: '🗡️', title: '黄雀在后', minDepth: 2, weight: 11,
    squadEvent: true, special: true,
    text: (g, ctx) => `拐角的火把还亮着，${ctx?.squad?.name || '一支小队'}刚把最后一头怪物按倒在地，正蹲下去翻检战利品。\n石壁的暗影里忽然滑出几道人影，一柄短刀先抵住了领队的后颈——他们甚至没看你们一眼，只顾着把地上的钱袋往怀里塞。`,
    speaker: '暗处的掠夺者',
    build: (g, acq) => {
      const squad = acq || createSquadProfile(g);
      const looter = createLooterSquad(g);
      return { squad, candidate: squad.candidate, looter, intro: squadIntro(squad), isReunion: !!acq };
    },
    choices: [
      { label: '一把按住最近那人的手腕', key: 'stop', desc: '先把刀架开', outcome: 'robbedIntervene' },
      { label: '站在原地，看这笔买卖怎么收场', key: 'watch', desc: '不急着表态', outcome: 'robbedWatch' },
      { label: '绕到暗处，等他们分完赃再跟上', key: 'follow', desc: '看看他们往哪儿走', outcome: 'robbedFollow' }
    ]
  },
  {
    id: 'captiveRansom', icon: '⛓️', title: '掠夺者的巢穴', minDepth: 1, weight: 20,
    special: true,
    available: (g) => (g.captives || []).length > 0,
    text: (g, ctx) => {
      const cap = ctx?.captive, captor = ctx?.captor;
      if (!cap || !captor) return '一条岔路尽头亮着松明的光。';
      return `一条岔路尽头亮着松明的光。${captor.name} 的营地就在岩壁凹处，被反绑着双手的 ${cap.unit.name} 靠在石柱边，脚边压着你们的旧行囊。\n「想把人带走？${captor.guildName ? '【' + captor.guildName + '】不做亏本买卖。' : '这行的规矩，从不做亏本买卖。'}要么拿钱，要么留下点别的东西。」`;
    },
    speaker: '蒙面劫掠者',
    build: (g) => {
      const cap = (g.captives || [])[0];
      if (!cap) return { choices: [] };
      const cost = LOOTER.ransomCost(cap);
      const captor = cap.captor;
      return {
        captor, captive: cap,
        intro: `${cap.unit.name}（${RACES[cap.unit.raceId].icon}${RACES[cap.unit.raceId].name} · Lv.${cap.unit.level}）被${captor.name}扣押`,
        choices: [
          { label: '把赎金放在约定处，换人回来', key: 'ransom', cost, requires: 'captorPower', desc: '按他们开的价付账', outcome: 'captiveRansom' },
          { label: '直接动手，把人抢回来', key: 'raid', desc: '不再谈条件', outcome: 'captiveRaid' },
          { label: '等入夜后摸进营地，偷偷放人', key: 'sneak', desc: '不惊动他们', outcome: 'captiveSneak' },
          { label: '不作理会，继续下潜', key: 'ignore', desc: '把这事搁下', outcome: 'captiveIgnore' }
        ]
      };
    },
    choices: []
  },

  // ========== 五、更多遗迹与旅途事件 ==========
  {
    id: 'petrifiedTraveler', icon: '🗿', title: '石化的旅人', minDepth: 2, weight: 7,
    text: () => `半截人形嵌在岩壁里，石化的手指还扣着腰间一只皮囊，指缝间露出一枚没来得及取出的钥匙。石面布满细裂，像随时会碎。`,
    choices: [
      { label: '小心取下那只皮囊', key: 'take', desc: '只动皮囊', outcome: 'petrifiedTake' },
      { label: '用剑柄敲开石壳，看看里面', key: 'crack', desc: '碎石之下或许还有东西', outcome: 'petrifiedCrack' },
      { label: '以精灵的感知贴近石面倾听', key: 'elf', raceOnly: 'elf', desc: '听它最后留下的声音', outcome: 'petrifiedElf' }
    ]
  },
  {
    id: 'sporeGrotto', icon: '🍄', title: '孢子洞窟', minDepth: 2, weight: 7,
    text: () => `洞顶垂着成片苍白的菌伞，脚下每一步都踩出淡绿的雾。雾气贴着地面流动，像在试探你们的呼吸。`,
    choices: [
      { label: '屏住呼吸，采下几朵完整菌伞', key: 'harvest', desc: '挑最完整的拿走', outcome: 'sporeHarvest' },
      { label: '用火把点燃这片菌毯', key: 'burn', desc: '一了百了', outcome: 'sporeBurn' },
      { label: '兽族直接嚼一朵尝尝', key: 'beast', raceOnly: 'beast', desc: '先尝一口再说', outcome: 'sporeBeast' }
    ]
  },
  {
    id: 'oldBattlefield', icon: '⚔️', title: '旧战场', minDepth: 3, weight: 7,
    text: () => `折断的旗杆插满斜坡，锈蚀的甲片与白骨混在泥里。有人在这里打过一场没有赢家的仗。`,
    choices: [
      { label: '翻检还算完整的装备', key: 'loot', desc: '看看还有什么能用', outcome: 'battlefieldLoot' },
      { label: '把倒下的旗杆重新立起来', key: 'honor', desc: '总得有人做这件事', outcome: 'battlefieldHonor' },
      { label: '以人族古军礼逐一点名残骸', key: 'human', raceOnly: 'human', desc: '按旧军册的规矩来', outcome: 'battlefieldHuman' }
    ]
  },
  {
    id: 'lostMerchant', icon: '🧭', title: '迷路的行商', minDepth: 1, weight: 8,
    text: () => `一个背着高过人头的竹篓的行商蹲在地上，正把一张受潮的地图翻来覆去地看。听见脚步，他先护住了篓子。\n「几位……认得去第三层安全屋的路吗？」`,
    choices: [
      { label: '给他指路，顺便换点东西', key: 'guide', desc: '比划一下方向', outcome: 'lostGuide' },
      { label: '提出带他走一段，按路程收钱', key: 'escort', desc: '送佛送到西', outcome: 'lostEscort' },
      { label: '哥布林提议替他「保管」竹篓', key: 'goblin', raceOnly: 'goblin', desc: '丢了多可惜', outcome: 'lostGoblin' },
      { label: '摇摇头，继续赶路', key: 'leave', desc: '各走各的', outcome: 'leave' }
    ]
  },
  {
    id: 'bountyBoard', icon: '📜', title: '悬赏木牌', minDepth: 2, weight: 7,
    text: () => `一块钉在石门上的木牌被反复涂改，最上面一行墨迹最新：「本层盘踞精英一头，取其首级者，凭尸骨到任一公会联络点领赏。」`,
    build: (g) => ({ targetGuild: pick(rankedWorldGuilds(g, 6)) || createInitialWorldGuilds()[0] }),
    choices: [
      { label: '撕下悬赏，循着爪痕追去', key: 'hunt', desc: '先把活干了', outcome: 'bountyHunt' },
      { label: '只看落款，猜是哪家公会贴的', key: 'read', desc: '先认一认笔迹', outcome: 'bountyRead' },
      { label: '把木牌翻过来，看看背面有没有私货', key: 'flip', desc: '总有人留暗记', outcome: 'bountyFlip' },
      { label: '绕开木牌，不接这单', key: 'leave', desc: '不凑这个热闹', outcome: 'leave' }
    ]
  },
  {
    id: 'cagedBeast', icon: '🐺', title: '困兽笼', minDepth: 2, weight: 6,
    text: () => `铁笼里关着一头肩高及人的野兽，项圈上嵌着半截断链。它没有吼，只盯着你们手里的火把，喉咙里滚着低沉的呜咽。`,
    choices: [
      { label: '砍断笼门，放它走', key: 'release', desc: '打开笼子', outcome: 'beastRelease' },
      { label: '打开笼门，试着按住它的项圈', key: 'tame', raceOnly: 'beast', desc: '用兽族的法子说话', outcome: 'beastTame' },
      { label: '蹲下检查项圈上的断链', key: 'collar', desc: '看看是谁锁的它', outcome: 'beastCollar' },
      { label: '不去碰它，绕道离开', key: 'leave', desc: '不惹麻烦', outcome: 'leave' }
    ]
  },
  {
    id: 'whisperingStairs', icon: '🪜', title: '低语石阶', minDepth: 3, weight: 6,
    text: () => `向下的石阶两侧刻满极小的名字，每踩一级，那些名字就轻轻念出半句听不清的话。越往下，声音越像在叫你们自己的名字。`,
    choices: [
      { label: '停下来，把每个名字听完整', key: 'listen', desc: '弄明白它们在说什么', outcome: 'stairsListen' },
      { label: '用布条塞住耳朵，快步通过', key: 'cover', desc: '不听', outcome: 'stairsCover' },
      { label: '兽族长嚎一声，盖过那些低语', key: 'beast', raceOnly: 'beast', desc: '比谁声音大', outcome: 'stairsBeast' }
    ]
  },
  {
    id: 'halfOpenVault', icon: '🔐', title: '半开的石门', minDepth: 4, weight: 6,
    text: () => `两扇石门之间夹着一道刚够侧身的缝，门后透出暖黄的光，还有极轻的金属碰撞声。门框上的封蜡已经被人从里面撞裂了。`,
    choices: [
      { label: '侧身挤进去', key: 'enter', desc: '看看里面到底有什么', outcome: 'vaultEnter' },
      { label: '先往缝里丢块石头，听听回声', key: 'probe', desc: '稳一点', outcome: 'vaultProbe' },
      { label: '哥布林伸进铁丝，把门后的东西拨出来', key: 'goblin', raceOnly: 'goblin', desc: '不必进去', outcome: 'vaultGoblin' },
      { label: '记住位置，先离开', key: 'leave', desc: '回头再说', outcome: 'leave' }
    ]
  }
];

// 重逢事件的动态选项：只描述行动意图，依据既往抉择解锁，结果仍在选择后揭晓
export function reunionChoices(g, squad) {
  const f = squad.flags || {};
  const list = [
    { label: '打声招呼，问起她们近来的下行路线', key: 'reunionTalk', desc: '先寒暄', outcome: 'reunionTalk' },
    { label: '提议这一段路并肩走', key: 'reunionAid', desc: '把队伍并到一处', outcome: 'reunionAid' }
  ];
  if (f.helped || f.rescued) {
    list.push({ label: '把上回未说完的邀请再提一次', key: 'reunionRecruit', desc: '旧话重提', outcome: 'reunionRecruit' });
    list.push({ label: '请她们替你们照看侧翼', key: 'reunionFight', desc: '把后背交给旧识', outcome: 'reunionFight' });
  }
  if (f.cardGiven && squad.guildId) {
    list.push({ label: '亮出那张公会名片，托她们递句话', key: 'reunionCard', desc: '借名片搭线', outcome: 'reunionCard' });
  }
  if (squad.guildId && (g.worldGuilds || []).some(x => x.id === squad.guildId && x.relation >= 2)) {
    list.push({ label: '请她们引荐，拜访所属公会的联络点', key: 'reunionVisit', desc: '顺着关系往上走', outcome: 'reunionVisit' });
  }
  if (f.refused && !f.joined) {
    list.push({ label: '再谈一次入队的事', key: 'reunionRetry', desc: '给彼此一个新的答复', outcome: 'reunionRetry' });
  }
  if (f.betrayed) {
    list.push({ label: '把旧账摆到台面上', key: 'reunionFeud', desc: '正面面对那段过往', outcome: 'reunionFeud' });
  }
  list.push({ label: '道个别，各自下潜', key: 'leave', desc: '不多停留', outcome: 'leave' });
  return list;
}

// 探索节点类型权重
export const NODE_TYPES = [
  { id: 'battle', name: '遭遇战', icon: '⚔️', weight: 40 },
  { id: 'elite', name: '精英怪', icon: '💀', weight: 12 },
  { id: 'event', name: '随机事件', icon: '❓', weight: 28 },
  { id: 'treasure', name: '宝箱', icon: '🎁', weight: 12 },
  { id: 'rest', name: '安全屋', icon: '🔥', weight: 8 }
];

export function generateNodes(depth) {
  const count = 3 + Math.min(2, Math.floor(depth / 5));
  const nodes = [];
  for (let i = 0; i < count; i++) {
    const r = Math.random() * 100;
    let acc = 0, type = 'battle';
    for (const t of NODE_TYPES) { acc += t.weight; if (r <= acc) { type = t.id; break; } }
    nodes.push({ id: 'n' + i, type, done: false });
  }
  // 保底：每层至少 1 个事件与 1 场战斗（保证核心玩法节奏）
  if (!nodes.some(n => n.type === 'event')) nodes[Math.floor(Math.random() * count)].type = 'event';
  if (!nodes.some(n => n.type === 'battle' || n.type === 'elite')) nodes[0].type = 'battle';
  // 传送机关固定层：3、5、10、15…（每 5 层）
  const portalDepth = depth >= 5 ? depth % 5 === 0 : depth === 3;
  if (portalDepth) nodes.push({ id: 'portal', type: 'portal', done: false });
  // Boss 层：每 5 层
  if (depth % 5 === 0) nodes.push({ id: 'boss', type: 'boss', done: false });
  return nodes;
}
