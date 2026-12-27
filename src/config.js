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

// 随机事件库：必含偶遇其他小队（encounterSquad）与救援（rescueSquad / rescuePerson）
export const EVENTS = [
  {
    id: 'encounterSquad', icon: '⚔️', title: '偶遇探索小队', minDepth: 1, weight: 14,
    text: () => `火把的光在拐角处交汇，一支小队正停下脚步。领队抬手示意你们别动，目光在你们的徽记上停留片刻。\n「${['另一支下来的人？','这层归我们探过了。','看装束，不像地牢里的东西。'][Math.floor(Math.random()*3)]}」`,
    speaker: '陌生小队领队',
    build: (g) => {
      const candidate = createCompanion(g.depth);
      return { candidate, intro: `${candidate.name}（${RACES[candidate.raceId].name} · Lv.${candidate.level}）` };
    },
    choices: [
      { label: '友好交谈，试探结盟', key: 'talk', desc: '按魅力/声誉/种族判定招募', outcome: 'recruit' },
      { label: '提出交易：用财富换取同行', key: 'trade', cost: 40, desc: '花费 40 财富，显著提升招募成功率', outcome: 'recruitTrade' },
      { label: '切磋一场，以实力服人', key: 'spar', requires: 'strong', desc: '需队伍实力达到对方要求', outcome: 'spar' },
      { label: '错身而过，各自前行', key: 'leave', desc: '不发生冲突', outcome: 'leave' }
    ]
  },
  {
    id: 'rescueSquad', icon: '🆘', title: '被困的探险小队', minDepth: 2, weight: 13,
    text: () => `甬道深处传来断断续续的敲击声。一队被塌陷石柱困住的人正靠着余烬火把支撑，其中一人手臂流血不止。\n「救……救我们出去！上面的人不会再下来了……」`,
    speaker: '被困者',
    build: (g) => {
      const candidate = createCompanion(g.depth);
      return { candidate, intro: `${candidate.name}（${RACES[candidate.raceId].name} · Lv.${candidate.level}）` };
    },
    choices: [
      { label: '合力搬开石柱（触发招募判定）', key: 'lift', requires: 'strong', desc: '实力足够才可救人，成功后可邀请加入', outcome: 'rescueRecruit' },
      { label: '置办工具撬开缝隙', key: 'dig', cost: 20, desc: '花费 20 财富，成功率更高', outcome: 'rescueRecruit' },
      { label: '留下补给后离开', key: 'supply', desc: '消耗 15 财富，获得声誉', outcome: 'rescueSupply' },
      { label: '视而不见，继续下潜', key: 'ignore', desc: '声誉下降', outcome: 'ignore' }
    ]
  },
  {
    id: 'rescuePerson', icon: '🩹', title: '废墟中的幸存者', minDepth: 1, weight: 12,
    text: () => `一具翻倒的营帐旁，半埋着一名昏迷的${['游侠','学徒','雇佣兵','医师'][Math.floor(Math.random()*4)]}。对方怀里还攥着半张残破的地图，呼吸微弱。`,
    speaker: '幸存者（昏迷）',
    build: (g) => {
      const candidate = createCompanion(g.depth);
      return { candidate, intro: `${candidate.name}（${RACES[candidate.raceId].name} · Lv.${candidate.level}）`, bonus: 0.08 };
    },
    choices: [
      { label: '用药物与魔力救治，并邀请同行', key: 'heal', desc: '救治后按综合数值判定招募', outcome: 'rescueRecruit' },
      { label: '兽族方式唤醒并震慑', key: 'intimidate', raceOnly: 'beast', desc: '兽族专属：实力达标时成功率大幅提升', outcome: 'rescueRecruitBeast' },
      { label: '精灵自然之力安抚', key: 'soothe', raceOnly: 'elf', desc: '精灵专属：免费恢复并提升招募成功率', outcome: 'rescueRecruitElf' },
      { label: '拿走地图与物资离开', key: 'loot', desc: '获得财富，声誉下降', outcome: 'loot' }
    ]
  },
  {
    id: 'abandonedCamp', icon: '🏕️', title: '废弃营地', minDepth: 1, weight: 11,
    text: () => `篝火早已熄灭，帐篷被撕开一道口子。石桌上留着半份干粮、几枚散落的钱币，还有一本写满潦草笔迹的日志。\n「……第七层以下的东西，不该用火照……」`,
    choices: [
      { label: '搜刮营地', key: 'search', desc: '获得财富，有小概率触发伏击', outcome: 'search' },
      { label: '阅读日志', key: 'read', desc: '获得经验与线索', outcome: 'read' },
      { label: '在此短暂休整', key: 'rest', desc: '全队回复 25% 生命与法力', outcome: 'rest' }
    ]
  },
  {
    id: 'ancientAltar', icon: '🕯️', title: '古老祭坛', minDepth: 2, weight: 10,
    text: () => `黑石祭坛上嵌着一枚跳动的晶体，四周刻着早已失传的铭文。靠近时，你听见自己的心跳与它渐渐同频。\n「献上些什么，换取些些什么。」`,
    choices: [
      { label: '献上 30 财富换取祝福', key: 'gold', cost: 30, desc: '随机获得永久属性或技能点', outcome: 'altarGold' },
      { label: '献上一部分生命', key: 'blood', desc: '损失 15% 生命，获得大量经验', outcome: 'altarBlood' },
      { label: '哥布林式顺手拿走晶体', key: 'steal', raceOnly: 'goblin', desc: '哥布林专属：财富大增，但可能惊动守卫', outcome: 'altarSteal' },
      { label: '不打扰，绕行', key: 'leave', desc: '无事发生', outcome: 'leave' }
    ]
  },
  {
    id: 'wishingSpring', icon: '⛲', title: '幽蓝泉眼', minDepth: 1, weight: 10,
    text: () => `一汪幽蓝色的泉水从岩缝中渗出，水面平静得没有一丝波纹。掬一捧在手心，凉意顺着指骨往上爬。`,
    choices: [
      { label: '饮水恢复', key: 'drink', desc: '全队回复 40% 生命与法力', outcome: 'springHeal' },
      { label: '以精灵之力唤醒泉灵', key: 'elf', raceOnly: 'elf', desc: '精灵专属：全队回满并提升声誉', outcome: 'springElf' },
      { label: '投入钱币许愿', key: 'coin', cost: 15, desc: '随机增益', outcome: 'springWish' }
    ]
  },
  {
    id: 'collapsedCaravan', icon: '📦', title: '倾覆的商队', minDepth: 2, weight: 9,
    text: () => `木车侧翻在碎石堆里，货箱散了一地，几匹驮兽的残骸旁还带着商会的火漆印记。空气里有淡淡的香料与血腥味。`,
    choices: [
      { label: '仔细清点货物', key: 'loot', desc: '获得财富与装备', outcome: 'caravanLoot' },
      { label: '寻找幸存者并护送', key: 'escort', desc: '获得声誉与经验', outcome: 'caravanEscort' },
      { label: '人族出面立据归还商会', key: 'guild', raceOnly: 'human', desc: '人族专属：声誉与财富双收', outcome: 'caravanHuman' }
    ]
  },
  {
    id: 'trapCorridor', icon: '⚙️', title: '机关长廊', minDepth: 3, weight: 9,
    text: () => `地砖间有细微的错位，墙缝里隐约可见弩孔。地上散落着几支已经折断的箭矢——有人比你先来过，但没能走过去。`,
    choices: [
      { label: '靠敏捷强行穿越', key: 'dash', desc: '按敏捷判定，失败受伤', outcome: 'trapDash' },
      { label: '哥布林拆解机关', key: 'disable', raceOnly: 'goblin', desc: '哥布林专属：无伤通过并回收部件', outcome: 'trapGoblin' },
      { label: '用护具硬扛过去', key: 'tank', desc: '受到少量伤害，安全通过', outcome: 'trapTank' }
    ]
  },
  {
    id: 'shadowMerchant', icon: '🛒', title: '提灯商人', minDepth: 1, weight: 8,
    text: () => `一件兜帽斗篷从阴影里浮出来，摊位上摆着几件来路不明的器物。\n「不问来处，不问去处。只问你出得起多少。」`,
    choices: [
      { label: '花 45 财富买一件装备', key: 'buy', cost: 45, desc: '获得高于当前层数的装备', outcome: 'merchantBuy' },
      { label: '花 25 财富买两瓶药剂', key: 'potion', cost: 25, desc: '补充治疗药剂', outcome: 'merchantPotion' },
      { label: '哥布林讨价还价', key: 'haggle', raceOnly: 'goblin', desc: '哥布林专属：半价购入装备', outcome: 'merchantHaggle' },
      { label: '离开', key: 'leave', desc: '无事发生', outcome: 'leave' }
    ]
  },
  {
    id: 'cagedMage', icon: '🔮', title: '铁笼中的术士', minDepth: 3, weight: 8,
    text: () => `铁笼悬在半空，里面的老人须发皆白，手腕上锁着抑制魔力的铸环。\n「放我下来，我教你一记不在教科书里的法子。」`,
    choices: [
      { label: '砸开铁笼', key: 'free', desc: '获得技能点与经验', outcome: 'mageFree' },
      { label: '兽族以蛮力撕开锁链', key: 'smash', raceOnly: 'beast', desc: '兽族专属：额外获得力量属性', outcome: 'mageBeast' },
      { label: '交易：给他药剂换法术', key: 'deal', cost: 20, desc: '获得技能点', outcome: 'mageDeal' },
      { label: '离开', key: 'leave', desc: '无事发生', outcome: 'leave' }
    ]
  },
  {
    id: 'memoryStone', icon: '🪨', title: '记忆石碑', minDepth: 2, weight: 8,
    text: () => `石碑上密密麻麻刻着历届下潜者的名字，最新的一行还带着未干的凿痕。指尖触上去，某段不属于你的记忆一闪而过。`,
    choices: [
      { label: '读取记忆', key: 'read', desc: '获得经验与自由属性点', outcome: 'memoryRead' },
      { label: '刻下自己的名字', key: 'carve', cost: 10, desc: '获得声誉', outcome: 'memoryCarve' }
    ]
  },
  {
    id: 'forkedTunnel', icon: '🪜', title: '分岔的巷道', minDepth: 1, weight: 9,
    text: () => `前方裂成两条路：左边飘着烤肉香与微弱灯火，右边只有冷风与更深的黑暗。地上有一行匆忙抹去的脚印。`,
    choices: [
      { label: '走左路：寻找补给', key: 'left', desc: '获得财富与恢复', outcome: 'forkLeft' },
      { label: '走右路：直面危险', key: 'right', desc: '触发一场精英战，奖励丰厚', outcome: 'forkRight' },
      { label: '精灵辨认痕迹', key: 'track', raceOnly: 'elf', desc: '精灵专属：避开伏击并拾取遗失物', outcome: 'forkElf' }
    ]
  }
];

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
