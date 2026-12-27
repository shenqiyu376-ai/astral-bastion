// 《星垣防线》核心配置：种族、建筑、敌人、肉鸽强化

export const GRID = 11;
export const TILE = 2;
export const MAX_WAVE = 10;
export const CENTER = Math.floor(GRID / 2);

export const RACES = {
  human: {
    id: 'human',
    name: '星耀人族',
    icon: '🛡️',
    color: 0x4da6ff,
    accent: '#4da6ff',
    tagline: '秩序 · 工程 · 火力',
    desc: '均衡稳健的建造派。建筑自带修复，星尘收益更高，专属堡垒炮塔攻守兼备。',
    passive: '所有建筑每秒回复 1.5 HP；星尘产出 +20%',
    coreHp: 120,
    startStardust: 95,
    uniqueBuilding: 'bastion',
    branches: [
      {
        id: 'human_mech',
        name: '机械军团',
        icon: '⚙️',
        desc: '所有炮塔攻速 +40%，壁垒生命翻倍，建筑自动修复速度 ×2',
        apply: (s) => {
          s.mods.rate *= 1.4;
          s.mods.wallHp *= 2;
          s.mods.regen *= 2;
          // 已建成的壁垒同步翻倍，避免只对新建筑生效
          for (const b of s.buildings) {
            if (BUILDINGS[b.type].kind === 'wall') {
              b.maxHp = Math.round(b.maxHp * 2);
              b.hp = Math.min(b.maxHp, b.hp * 2);
            }
          }
        }
      },
      {
        id: 'human_holy',
        name: '圣光议会',
        icon: '✨',
        desc: '每波结束核心恢复 20 HP，所有建筑获得圣盾（受到伤害 -25%）',
        apply: (s) => { s.mods.waveHeal += 20; s.mods.damageReduction += 0.25; }
      }
    ]
  },
  orc: {
    id: 'orc',
    name: '荒原兽裔',
    icon: '🪓',
    color: 0xff6b4a,
    accent: '#ff6b4a',
    tagline: '狂怒 · 图腾 · 血战',
    desc: '以战养战的高攻派。击杀掠夺额外星尘，图腾熔炉为周围建筑提供狂暴增益。',
    passive: '所有建筑伤害 +15%；每次击杀额外 +2 星尘',
    coreHp: 105,
    startStardust: 85,
    uniqueBuilding: 'totem',
    branches: [
      {
        id: 'orc_war',
        name: '血怒战团',
        icon: '🗡️',
        desc: '每波开始召唤 3 名兽人卫士阻挡敌人，卫士阵亡时造成范围怒吼伤害',
        apply: (s) => { s.mods.guardians += 3; }
      },
      {
        id: 'orc_shaman',
        name: '元素萨满',
        icon: '🔥',
        desc: '所有建筑攻击附带范围溅射（半径 1.6），伤害 +10%',
        apply: (s) => { s.mods.globalSplash += 1.6; s.mods.dmg *= 1.1; }
      }
    ]
  },
  astral: {
    id: 'astral',
    name: '虚灵星族',
    icon: '🔮',
    color: 0xb47cff,
    accent: '#b47cff',
    tagline: '棱镜 · 虚空 · 共鸣',
    desc: '高机动的法术派。攻击附带减速，棱镜塔可穿透多个目标，射程更远。',
    passive: '所有攻击减速敌人 20%；建筑射程 +15%',
    coreHp: 90,
    startStardust: 105,
    uniqueBuilding: 'prism',
    branches: [
      {
        id: 'astral_void',
        name: '虚空行者',
        icon: '🌀',
        desc: '每波可触发 3 次虚空放逐：接近核心的敌人被传送回边缘并受到 45 伤害',
        apply: (s) => { s.mods.banish += 3; }
      },
      {
        id: 'astral_resonance',
        name: '星界共鸣',
        icon: '🌟',
        desc: '相邻建筑互相增幅伤害 +25%；每 4 次攻击触发一次星界爆发',
        apply: (s) => { s.mods.resonance = true; s.mods.burstEvery = 4; }
      }
    ]
  }
};

export const BUILDINGS = {
  arrow: {
    id: 'arrow', name: '箭塔', icon: '🏹', key: '1', cost: 30,
    hp: 90, dmg: 13, range: 6.5, rate: 0.8, color: 0x5cd6a0,
    kind: 'tower', desc: '高性价比单体点射，适合前期铺开'
  },
  cannon: {
    id: 'cannon', name: '重炮', icon: '💥', key: '2', cost: 55,
    hp: 130, dmg: 34, range: 7.5, rate: 1.75, splash: 1.8, color: 0xffa64d,
    kind: 'tower', desc: '范围爆炸，克制密集虫群'
  },
  wall: {
    id: 'wall', name: '壁垒', icon: '🧱', key: '3', cost: 12,
    hp: 280, dmg: 0, range: 0, rate: 0, color: 0x8fa3b8,
    kind: 'wall', desc: '阻挡地面敌人，为后排争取时间'
  },
  mine: {
    id: 'mine', name: '星尘矿机', icon: '⛏️', key: '4', cost: 40,
    hp: 75, dmg: 0, range: 0, rate: 0, income: 5, color: 0xffd24d,
    kind: 'econ', desc: '每波结束额外产出 5 星尘，可升级提高产量'
  },
  bastion: {
    id: 'bastion', name: '堡垒炮塔', icon: '🗼', key: '5', cost: 50,
    hp: 170, dmg: 21, range: 7.0, rate: 1.0, color: 0x4da6ff,
    kind: 'tower', race: 'human', desc: '人族专属：厚甲与稳定连射兼备'
  },
  totem: {
    id: 'totem', name: '图腾熔炉', icon: '🔥', key: '5', cost: 45,
    hp: 140, dmg: 0, range: 0, rate: 0, aura: 0.3, auraRange: 4.5, color: 0xff6b4a,
    kind: 'aura', race: 'orc', desc: '兽族专属：周围友军建筑伤害 +30%'
  },
  prism: {
    id: 'prism', name: '棱镜塔', icon: '🔮', key: '5', cost: 55,
    hp: 95, dmg: 25, range: 8.5, rate: 1.2, pierce: 2, color: 0xb47cff,
    kind: 'tower', race: 'astral', desc: '星族专属：光束穿透 2 个目标'
  }
};

export const ENEMIES = {
  swarm: {
    id: 'swarm', name: '星虫', hp: 30, speed: 2.15, dmg: 7, reward: 6,
    color: 0x86efac, size: 0.36, attacking: false
  },
  brute: {
    id: 'brute', name: '重甲兽', hp: 130, speed: 1.2, dmg: 18, reward: 16,
    color: 0xf97316, size: 0.62, armor: 2
  },
  flyer: {
    id: 'flyer', name: '幽影蝠', hp: 48, speed: 2.75, dmg: 10, reward: 10,
    color: 0xf472b6, size: 0.42, flying: true
  },
  boss: {
    id: 'boss', name: '虚空巨兽', hp: 780, speed: 0.95, dmg: 42, reward: 130,
    color: 0xef4444, size: 1.15, boss: true
  }
};

export const RELICS = [
  { id: 'overload', name: '超载核心', icon: '⚡', desc: '所有建筑伤害 +20%', apply: (s) => { s.mods.dmg *= 1.2; } },
  { id: 'rapid', name: '疾风装填', icon: '⏩', desc: '所有建筑攻速 +18%', apply: (s) => { s.mods.rate *= 1.18; } },
  { id: 'goldrush', name: '星尘富矿', icon: '💰', desc: '每波结束额外获得 25 星尘', apply: (s) => { s.mods.waveIncome += 25; } },
  { id: 'shield', name: '护盾矩阵', icon: '🛡️', desc: '核心最大生命 +25 并立即回复 25', apply: (s) => { s.coreMax += 25; s.coreHp = Math.min(s.coreMax, s.coreHp + 25); } },
  { id: 'gravity', name: '引力场', icon: '🧲', desc: '所有敌人移动速度 -15%', apply: (s) => { s.mods.enemySpeed *= 0.85; } },
  { id: 'chain', name: '连锁电弧', icon: '🌩️', desc: '箭塔 / 堡垒攻击有 35% 概率弹射至附近敌人', apply: (s) => { s.mods.chain += 0.35; } },
  { id: 'precision', name: '精准制导', icon: '🎯', desc: '所有建筑射程 +15%', apply: (s) => { s.mods.range *= 1.15; } },
  { id: 'fortify', name: '城墙加固', icon: '🏰', desc: '所有建筑最大生命 +30% 并回满', apply: (s) => { s.mods.buildingHp *= 1.3; s.buildings.forEach(b => { b.maxHp = Math.round(b.maxHp * 1.3); b.hp = b.maxHp; }); } },
  { id: 'burst', name: '爆裂弹头', icon: '🧨', desc: '重炮溅射范围 +40%，伤害 +10%', apply: (s) => { s.mods.splash *= 1.4; s.mods.dmg *= 1.1; } },
  { id: 'siphon', name: '能量虹吸', icon: '💚', desc: '每次击杀回复核心 1.5 HP', apply: (s) => { s.mods.lifesteal += 1.5; } },
  { id: 'refract', name: '棱镜折射', icon: '🔷', desc: '棱镜塔穿透目标 +1，伤害 +10%', apply: (s) => { s.mods.pierceBonus += 1; s.mods.dmg *= 1.1; } },
  { id: 'expand', name: '战地扩建', icon: '📦', desc: '立即获得 45 星尘，下一波敌人数量 -20%', apply: (s) => { s.stardust += 45; s.mods.nextWaveReduce += 0.2; } }
];

export function defaultMods() {
  return {
    dmg: 1,
    rate: 1,
    range: 1,
    buildingHp: 1,
    wallHp: 1,
    regen: 1,
    enemySpeed: 1,
    waveIncome: 0,
    waveHeal: 0,
    damageReduction: 0,
    globalSplash: 0,
    chain: 0,
    splash: 1,
    lifesteal: 0,
    pierceBonus: 0,
    nextWaveReduce: 0,
    guardians: 0,
    banish: 0,
    resonance: false,
    burstEvery: 0
  };
}

export function waveComposition(wave) {
  const count = 6 + wave * 3;
  const list = [];
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    if (wave >= 3 && r < 0.16 + wave * 0.015) list.push('flyer');
    else if (wave >= 2 && r < 0.32 + wave * 0.02) list.push('brute');
    else list.push('swarm');
  }
  if (wave % 5 === 0) list.push('boss');
  return list;
}

export function enemyScale(wave) {
  return 1 + (wave - 1) * 0.19;
}
