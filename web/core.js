/* 忍界生存战 —— 共享游戏核心
 * 纯逻辑，不依赖任何渲染/输入；浏览器版和 Godot 版共用同一套数值。
 * 世界坐标：竖屏 720 x 1280（与 Godot 版一致）。
 */
(function (root) {
  'use strict';

  var CONFIG = {
    W: 720, H: 1280,
    HUD_H: 172,              // 顶部 HUD 高度
    VIEW_H: 1280 - 172,      // 镜头可见高度
    MAP_TILE: 1024,          // 随机生成地块的边长（可无限平铺）
    MAP_CHUNKS: 8,           // 同风格独立生成的随机地块数量（不镜像、不翻转）
    MAP_SCALE: 1.35,         // 地图放大倍数：世界留出更多空间，人物相对更小
    PLAYER_SPEED: 142.3,     // 保持原玩家移速不变；八咫鸟是移速倍率最高的通灵兽
    PLAYER_RADIUS: 22,
    ENEMY_RADIUS: 20,
    HP_MAX: 100,
    SPAWN_START: 2.5,        // 第一只怪出现时间
    SPAWN_INTERVAL_START: 2.4,
    SPAWN_INTERVAL_MIN: 0.55,
    SPAWN_RAMP_PER_MIN: 0.22, // 每生存 1 分钟刷新间隔减少的秒数
    PAIN_FIRST: 60.0,        // 第一名佩恩
    PAIN_INTERVAL: 60.0,
    DEVA_DELAY: 60.0,        // 击败畜生道后，天道佩恩倒计时
    INTERMISSION: 4.0,       // 击杀佩恩后的喘息时间
    ATTACK_RANGE: 130,
    ATTACK_CD: 0.55,        // 自动攻击频率
    ATTACK_AUTO: true,
    SKILL_CD_NARUTO: 8.0,
    SKILL_CD_HASHIRAMA: 12.0,
    KIRIN_CD: 20.0,
    MADARA_ULT_CD: 30.0, MADARA_MINI_CD: 9.0, MADARA_SUSANOO_DURATION: 10.0,             // 佐助奥义冷却（原 9 秒）
    KIRIN_FALL: 0.8,            // 麒麟从天而降的动画时长
    KIRIN_TICK_INTERVAL: 0.4,   // 落地后每段雷电的间隔
    KIRIN_TICKS: 5,             // 共 5 段持续雷电伤害（合计等于原 200 伤害）
    KIRIN_PARALYZE: 2.0,        // 存活目标麻痹 2 秒
    KIRIN_LINGER: 0.6,          // 最后一段后的雷电余辉
    KIRIN_CAST_RANGE: 600,      // 佐助奥义可拖动选择的最远落点（再乘“奥义范围”强化）
    KIRIN_DRAG_GAIN: 2.4,       // 拖动位移 → 选点位移的倍率（竖屏 720 逻辑像素坐标）
    SAKURA_JUMP_CD: 6.0,        // 主动技能「樱花跃」冷却
    SAKURA_JUMP_DIST: 300,      // 向拖动方向冲刺距离
    SAKURA_JUMP_SPEED: 950,     // 冲刺速度（约 0.32 秒走完）
    SAKURA_JUMP_DAMAGE: 150,    // 路径伤害
    SAKURA_JUMP_EXTRA: 100,     // 撞击大型敌人额外伤害
    SAKURA_KUNAI_RANGE: 97.5,   // 普攻索敌/苦无射程 = 鸣人、佐助普攻距离 130 的 3/4
    SAKURA_KUNAI_SPEED: 760,    // 苦无飞行速度
    SAKURA_PUNCH_RANGE: 92,     // 敌人贴近到该距离时出拳
    SAKURA_CHARGE_MAX: 4.0,     // 最多蓄力4秒
    SAKURA_CHARGE_PER_SEC: 0.25,// 每秒 +25% 攻击力
    SAKURA_AOE_RADIUS: 220,     // 满蓄力命中后的范围伤害半径
    SAKURA_AOE_MIN: 0.5,        // 距离最远处仍为本次攻击伤害的 50%
    SAKURA_LARGE_RADIUS: 24,    // 半径≥24 或 Boss 视为大型敌人
    SAKURA_ULT_CHARGE: 0.65,    // 奥义「怪力·认真一拳」蓄力时间
    SAKURA_ULT_RELEASE: 0.30,   // 出拳后的收势时间（期间不能移动/普攻）
    SAKURA_ULT_RANGE: 780,      // 冲击波路径长度（受奥义范围强化）
    SAKURA_ULT_HALF_WIDTH: 84,  // 冲击波路径半宽（受奥义范围强化）
    SAKURA_ULT_DAMAGE: 520,     // 路径首个命中目标受到的巨额伤害（受奥义强化）
    SAKURA_ULT_SPLASH: 0.8,     // 首个目标身后的路径敌人受到的伤害比例
    NORMAL_HP_MULT: 2.0,        // 普通通灵兽血量倍率（原血量 ×2）
    BOSS_HP_MULT: 2.75,         // 佩恩 Boss 血量倍率（原血量 ×2.75）
    RHINO_DAMAGE_TAKEN: 0.7,    // 犀牛减伤 30%：最终只承受 70% 伤害
    PANDA_DAMAGE_TAKEN: 0.7,    // 熊猫自带 30% 减伤
    CENTIPEDE_DAMAGE_TAKEN: 0.5,// 蜈蚣防御较高：最终只承受 50% 伤害
    HELLHOUND_SPLIT_COUNT: 3,           // 地狱犬死亡分裂数量
    HELLHOUND_SPLIT_STAT_MULT: 0.5,     // 每只子犬的 HP/攻击/速度/体型减半
    HELLHOUND_MAX_SPLIT_DEPTH: 2,       // 最多分裂两次（本体→子犬→孙犬）
    CHAMELEON_STEALTH_VISIBLE_MIN: 2.5, // 变色龙可见时长下限
    CHAMELEON_STEALTH_VISIBLE_MAX: 4.5,
    CHAMELEON_STEALTH_INVISIBLE_MIN: 1.2,
    CHAMELEON_STEALTH_INVISIBLE_MAX: 2.2,
    CENTIPEDE_BURROW_FIRST_MIN: 3.0,    // 蜈蚣首次随机遁地倒计时
    CENTIPEDE_BURROW_FIRST_MAX: 5.5,
    CENTIPEDE_BURROW_NEXT_MIN: 4.5,     // 每次钻出后的下次遁地倒计时
    CENTIPEDE_BURROW_NEXT_MAX: 8.0,
    CENTIPEDE_BURROW_TIME: 1.2,         // 地下无敌移动时间
    CENTIPEDE_WARNING_TIME: 2.0,        // 红圈预警 2 秒后钻出
    CENTIPEDE_EMERGE_DAMAGE: 20,        // 红圈内对玩家造成 20 伤害
    CENTIPEDE_BURROW_RADIUS: 120,       // 红圈半径
    PANDA_SUMMON_INTERVAL: 30.0,        // 熊猫每 30 秒召唤一只熊猫
    RHINO_LOCK_TIME: 2.0,               // 犀牛场外持续锁定 2 秒
    RHINO_WAIT_TIME: 0.75,              // 停止锁定后等待 0.75 秒
    RHINO_CHARGE_SPEED: 900,            // 冲刺速度
    RHINO_CHARGE_PERCENT: 0.5,          // 对路径目标造成 50% 最大生命伤害
    RHINO_OFFSCREEN_MARGIN: 180,        // 犀牛锁定/等待时的场外缓冲距离
    CRAB_SHOT_CD: 2.5,                  // 螃蟹远程攻击间隔
    CRAB_SHOT_SPEED: 260,
    CRAB_SHOT_RANGE: 420,
    CRAB_SHOT_RADIUS: 9,
    CRAB_SHOT_DAMAGE_MULT: 1.0,         // 螃蟹远程伤害 = 自身普通攻击伤害
    // ---------------- v3.7.3 新增 ----------------
    // 奥义全屏背景演出（佐助「千鸟·麒麟」、小樱「怪力·认真一拳」）
    ULT_BG_FADE: 0.18,          // 背景淡入
    ULT_BG_FADE_OUT: 0.22,      // 背景淡出
    ULT_BG_DIM: 0.62,           // 背景压暗强度（0~1）
    ULT_FX_SHAKE_HZ: 9.0,       // 奥义演出期镜头抖动频率（每下抖动的快慢）
    ULT_FX_SHAKE_STRENGTH: 0.85,// 奥义演出期镜头抖动幅度倍率（覆盖普通震屏）
    // 三下震屏节奏：两次抖动（各 JOLT_DUR 秒）+ 收尾一次更强的冲击
    ULT_SHAKE_JOLT_DUR: 0.12,
    ULT_SHAKE_JOLT_GAP: 0.18,
    ULT_SHAKE_END_DUR: 0.30,
    ULT_SHAKE_END_DELAY: 0.12,
    // 春野樱「樱花跃」：冲刺全程无敌
    SAKURA_JUMP_INVULN: true,
    // 宇智波佐助 小技能「火遁·豪火球」
    FIREBALL_CD: 6.0,           // 冷却
    FIREBALL_RADIUS: 34,        // 火球碰撞半径
    FIREBALL_SPEED: 620,        // 飞行速度
    FIREBALL_RANGE: 560,        // 最大射程（吃「奥义范围」强化）
    FIREBALL_EXPLOSION_RADIUS: 150, // 爆炸圆形范围半径（吃「奥义范围」强化）
    FIREBALL_DAMAGE: 100,       // 对范围内敌人的固定伤害
    // 漩涡鸣人 小技能「影分身之术」（升级提升分身数量与继承属性）
    SHADOW_CLONE_BASE_COUNT: 2,     // 初始分身数量
    SHADOW_CLONE_COUNT_PER_LV: 1,   // 每级 +1 个（上限 5 个）
    SHADOW_CLONE_MAX_COUNT: 5,
    SHADOW_CLONE_BASE_INHERIT: 0.5, // 初始继承属性比例（自身一半）
    SHADOW_CLONE_INHERIT_PER_LV: 0.1, // 每级 +10%
    SHADOW_CLONE_MAX_INHERIT: 1.0,
    SHADOW_CLONE_CD: 12.0,          // 冷却
    SHADOW_CLONE_HP_RATIO: 0.5,     // 分身生命 = 对应属性 × 0.5
    SHADOW_CLONE_SPEED: 135,        // 分身索敌移动速度
    SHADOW_CLONE_FOLLOW_DIST: 90,   // 没敌人时跟在鸣人身边的距离
    SHADOW_CLONE_ATTACK_CD: 0.7,    // 分身普攻冷却
    SHADOW_CLONE_ATTACK_RANGE: 150, // 分身普攻射程
    // v3.7.2 普通刷新的相对权重（顺序同 SUMMONS：地狱犬…螃蟹）。
    // 蜈蚣、犀牛会周期性触发震屏，所以降低随机刷新率：1/9≈11.1% → 4.6% / 3.3%；其他七种相应略升。
    SPAWN_WEIGHTS: [1.0, 1.0, 1.0, 0.35, 1.0, 0.25, 1.0, 1.0, 1.0],
    MAX_ENEMIES: 55
  };

  var PAIN_NAMES = ['人间道', '修罗道', '地狱道', '饿鬼道', '畜生道', '天道·佩恩'];
  var PAIN_COLORS = ['#9bb4c7', '#b6a0d5', '#c6a77d', '#8dbcae', '#d69a70', '#e34b4b'];
  var PAIN_HP = [90, 105, 120, 135, 150, 900];
  var PAIN_SPEED = [70, 72, 75, 78, 80, 55];
  var PAIN_RADIUS = [26, 26, 28, 28, 30, 46];
  var PAIN_DMG = [9, 10, 10, 11, 11, 16];
  var PAIN_ATTACK_INTERVAL = 1.0;

  // 畜生道通灵出的九种通灵兽（随机刷新）：name/sprite/r 半径/速度倍率/hp 倍率/dmg
  // 属性顺序：地狱犬、变色龙、八咫鸟、蜈蚣、熊猫、犀牛、龙虾、山椒鱼、螃蟹。
  var SUMMONS = [
    { id: 0, name: '地狱犬', sprite: 'hellhound', color: '#9a4c3c', r: 22, spd: 1.25, hp: 1.10, dmg: 8 },
    { id: 1, name: '变色龙', sprite: 'chameleon', color: '#6aa84f', r: 18, spd: 1.00, hp: 0.75, dmg: 3 },
    { id: 2, name: '八咫鸟', sprite: 'yatagarasu', color: '#52606d', r: 17, spd: 2.10, hp: 0.50, dmg: 4 },
    { id: 3, name: '蜈蚣',   sprite: 'centipede', color: '#d9862e', r: 22, spd: 0.82, hp: 1.25, dmg: 3 },
    { id: 4, name: '熊猫',   sprite: 'panda',     color: '#e8e3d8', r: 27, spd: 0.40, hp: 3.20, dmg: 10 },
    { id: 5, name: '犀牛',   sprite: 'rhino',     color: '#6b625d', r: 28, spd: 0.50, hp: 2.20, dmg: 7 },
    { id: 6, name: '龙虾',   sprite: 'lobster',   color: '#c84e42', r: 20, spd: 0.90, hp: 1.20, dmg: 5 },
    { id: 7, name: '山椒鱼', sprite: 'salamander', color: '#a76a43', r: 24, spd: 0.70, hp: 1.50, dmg: 5 },
    { id: 8, name: '螃蟹',   sprite: 'crab',      color: '#9b6b52', r: 21, spd: 0.85, hp: 0.80, dmg: 4 }
  ];
  var SUMMON_SPRITES = SUMMONS.map(function (s) { return s.sprite; });

  var LEVELS = [
    { id: 1, name: '佩恩入侵', desc: '佩恩六道袭击木叶，鸣人归来迎战', unlock: true }
  ];

  var HERO_SPRITES = {
    naruto: { idle: 'assets/sprites/naruto_idle.png', run: ['assets/sprites/naruto_run1.png', 'assets/sprites/naruto_run2.png', 'assets/sprites/naruto_run3.png', 'assets/sprites/naruto_run4.png'] },
    sasuke: { idle: 'assets/sprites/sasuke_idle.png', run: ['assets/sprites/sasuke_run1.png', 'assets/sprites/sasuke_run2.png', 'assets/sprites/sasuke_run3.png', 'assets/sprites/sasuke_run4.png'] },
    sakura: { idle: 'assets/sprites/sakura_idle.png', run: ['assets/sprites/sakura_run1.png', 'assets/sprites/sakura_run2.png', 'assets/sprites/sakura_run3.png', 'assets/sprites/sakura_run4.png'] },
    hashirama: { idle: 'assets/sprites/hashirama_idle.png', run: ['assets/sprites/hashirama_run1.png', 'assets/sprites/hashirama_run2.png', 'assets/sprites/hashirama_run3.png', 'assets/sprites/hashirama_run4.png'] },
    madara: { idle: 'assets/sprites/madara_idle.png', run: ['assets/sprites/madara_run1.png', 'assets/sprites/madara_run2.png', 'assets/sprites/madara_run3.png', 'assets/sprites/madara_run4.png'] }
  };

  // 每个角色的「普通攻击模组」：type 决定攻击方式
  // rasengan: 螺旋丸（一次打一个最近的敌人）；chidori: 千鸟（一次打一个，带麻痹）
  // punch: 怪力拳（一次打 2 个）；wood: 木遁·树根刺（范围小 AoE）；susanoo: 须佐能乎（横扫 3 个）
  var ATTACK_STYLES = {
    naruto: 'rasengan',
    sasuke: 'chidori',
    sakura: 'punch',
    hashirama: 'wood',
    madara: 'susanoo'
  };

  var HEROES = {
    naruto: {
      name: '漩涡鸣人', skillName: '螺旋丸', color: '#f0a34b',
      skillCd: CONFIG.SKILL_CD_NARUTO, skillRadius: 310, skillDamage: 160,
      skillDesc: '螺旋丸 · 范围 160 伤害',
      miniName: '影分身之术',
      miniDesc: '2 个分身（升级 +数量/属性）· 只放普攻 · 优先被锁定'
    },
    hashirama: {
      name: '千手柱间', skillName: '仙法·木遁·真数千手', color: '#5da66c',
      skillCd: CONFIG.SKILL_CD_HASHIRAMA, skillRadius: 360, skillDamage: 240,
      skillDesc: '真数千手 · 大范围 240 伤害'
    },
    sasuke: {
      name: '宇智波佐助', skillName: '千鸟·麒麟', color: '#6c7fd8',
      skillCd: CONFIG.KIRIN_CD, skillRadius: 330, skillDamage: 200,
      skillDesc: '拖动选点 · 麒麟头雷电 · 5段 + 2秒麻痹',
      miniName: '火遁·豪火球',
      miniDesc: '向指定方向发射大火球 · 爆炸圆形范围 100 伤害'
    },
    sakura: {
      name: '春野樱', skillName: '怪力·认真一拳', color: '#e271a4',
      skillCd: 9.5, skillRadius: CONFIG.SAKURA_ULT_RANGE, skillDamage: CONFIG.SAKURA_ULT_DAMAGE,
      skillDesc: '蓄力冲击波 · 首个命中巨额伤害 · 身后 80% 溅射',
      jumpName: '樱花跃',
      jumpDesc: '拖动冲刺 · 冲刺全程无敌'
    },
    madara: {
      name: '宇智波斑', skillName: '须佐能乎', color: '#9a4a4a',
      skillCd: CONFIG.MADARA_ULT_CD, skillRadius: 99999, skillDamage: 99999,
      skillDesc: '短按天碍震星 · 长按完全体须佐能乎 10 秒', miniName: '双面须佐能乎', miniDesc: '蓝色双面须佐 · 自身周围中范围斩击'
    }
  };

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function isDragSkill(hero) { return hero === 'naruto' || hero === 'sasuke' || hero === 'sakura'; }
  // 只有佐助的奥义是拖动“选点”；鸣人仍是拖动定方向、小樱是拖动定方向后蓄力出拳。
  function isLocationSkill(hero) { return hero === 'sasuke'; }

  /** 创建一整局游戏状态。hero 为 'naruto' | 'hashirama' */
  function createGame(hero) {
    if (!HEROES[hero]) hero = 'naruto';
    var g = {
      hero: hero,
      mode: 'play',
      time: 0,
      player: { x: CONFIG.W / 2, y: 700, hp: CONFIG.HP_MAX, maxHp: CONFIG.HP_MAX },
      facingX: 1, facingY: 0,
      enemies: [],
      minions: [],
      effects: [],
      nextId: 1,
      attackCd: 0,
      skillCd: 0,
      skillFlash: 0,
      hitFlash: 0,
      spawnTimer: CONFIG.SPAWN_START,
      spawnInterval: CONFIG.SPAWN_INTERVAL_START,
      painIndex: 0,
      nextPainAt: CONFIG.PAIN_FIRST,
      animalDefeated: false,
      devaCountdown: -1,
      devaSpawned: false,
      intermission: 0,
      banner: { text: '生存开始！每分钟迎战一名佩恩', t: 3.5, kind: 'info' },
      killCount: 0,
      painKilled: 0,
      victory: false,
      orbId: 1,
      orbs: [],                 // 经验球：{id,x,y,v}
      bloodPacks: [], bloodPackTimer: randRange(8, 14), bloodPackEmergencyUsed: false, bloodPackId: 1,
      xp: 0, xpNext: 12,        // 经验与升级门槛
      level: 1,
      upgrades: {},             // 技能强化等级：{skillId: n}
      pendingLevels: 0,         // 待选升级次数
      choosing: false,
      choices: [],
      attackDmg: 30,
      attackRange: CONFIG.ATTACK_RANGE,
      attackMulti: 1,
      skillRadius: 0,
      skillDamage: 0,
      skillCdMax: 0,
      autoAttack: true,
      projectiles: [],          // 大螺旋丸等需要延时/落地弹道的效果
      kirin: null,              // 佐助麒麟：下落 → 5 段范围雷电 → 余辉
      sakuraUlt: null,          // 小樱奥义：蓄力(charge) → 出拳(release)；命中在蓄力结束时结算
      lastSakuraUlt: null,      // 最近一次认真一拳的结算记录（首个目标/溅射名单，供调试与测试）
      sakuraCharge: 0,          // 小樱蓄力秒数（最多4秒）
      sakuraJumpCd: 0,          // 樱花跃冷却
      sakuraDash: null,         // 进行中的樱花跃：{x,y,dirX,dirY,remaining,startX,startY}
      sakuraAim: { active: false, dx: 0, dy: 0 },  // 拖动瞄准方向（由入口输入层写入）
      skillAim: { active: false, dx: 0, dy: 0 },   // 鸣人/佐助/小樱奥义拖动瞄准（由入口输入层写入）
      screenShake: 0, screenShakeMax: 0,           // 镜头震动剩余时间 / 初始时长
      screenShakeStrength: 0,                       // 震动幅度倍率（认真一拳 > 犀牛 > 蜈蚣破土）
      screenShakeFx: false,                         // 奥义演出期：持续抖动 + 三下冲击节奏（不衰减）
      screenShakeJolts: [],                         // 三下震屏的待触发时间点（相对屏幕时间）
      screenShakeJoltSeq: 0,
      screenFlash: 0, screenFlashMax: 0,           // 认真一拳命中的白闪
      // v3.7.3 奥义全屏背景（佐助/小樱奥义）与新增小技能状态
      ultBg: null,                                  // {kind, age, total, fadeIn, fadeOut, dim, shakeDone}
      fireballCd: 0,                                // 佐助小技能冷却
      fireballAim: { active: false, dx: 0, dy: 0 }, // 小技能拖动瞄准（输入层写入）
      shadowCloneCd: 0,                             // 鸣人小技能冷却
      shadowLevel: 0,                               // 影分身之术等级（升级提升数量与继承属性）
      shadowClones: [],                             // 鸣人影分身
      cloneId: 1,
      playerAtkStyle: '',
      madaraSusanooT: 0, madaraAttackAnim: 0, madaraNormalAttackAnim: 0, madaraSkillLock: 0, madaraMiniCd: 0, madaraMiniLock: 0, madaraMiniImpact: 0, madaraRebornUsed: false, madaraFacingX: 1, madaraFacingY: 0, madaraMeteor: null, madaraMeteorFlash: 0, madaraCinematic: null
    };
    refreshDerived(g);
    return g;
  }

  function setBanner(g, text, t, kind) {
    g.banner = { text: text, t: t || 3, kind: kind || 'info' };
  }

  // 统一的镜头震动入口：同一时刻只保留更强的一次震动，避免蜈蚣/犀牛连续触发时叠加过度。
  // duration 为秒，strength 为幅度倍率（认真一拳 1.15、犀牛冲撞 0.78、蜈蚣破土 0.65）。
  function triggerScreenShake(g, duration, strength) {
    if (!g || g.mode !== 'play') return;
    var d = Math.max(0, Number(duration) || 0);
    var s = Math.max(0, strength === undefined ? 1 : Number(strength) || 0);
    if (!(d > 0) || !(s > 0)) return;
    // 奥义全屏演出期间震屏完全由奥义节奏接管，普通的（蜈蚣/犀牛/拳）不叠加。
    if (g.screenShakeFx) return;
    var currentPower = (g.screenShake || 0) * (g.screenShakeStrength || 0);
    if (d * s >= currentPower) {
      g.screenShake = d;
      g.screenShakeMax = d;
      g.screenShakeStrength = s;
    }
  }

  // 三下震屏节奏（全部由时间点控制）：t0 抖 1 下，间隔 ULT_SHAKE_JOLT_GAP 再抖 1 下，
  // 最后再落一下更重的收尾震。每下都有独立的时间窗口，间隙回落轻抖，
  // 看起来是“震、震、震”三下，而不是一直抖。startDelay 用来让三下对齐到命中时刻。
  function scheduleTripleShake(g, startDelay) {
    var t0 = Math.max(0, Number(startDelay) || 0);
    var gap = CONFIG.ULT_SHAKE_JOLT_DUR + CONFIG.ULT_SHAKE_JOLT_GAP;
    var endAt = t0 + 2 * gap + CONFIG.ULT_SHAKE_END_DELAY;
    g.ultShakeEnd = endAt + CONFIG.ULT_SHAKE_END_DUR + 0.3;
    return [
      { at: t0, start: t0, dur: CONFIG.ULT_SHAKE_JOLT_DUR, amp: 0.7, kind: 'jolt' },
      { at: t0 + gap, start: t0 + gap, dur: CONFIG.ULT_SHAKE_JOLT_DUR, amp: 0.7, kind: 'jolt' },
      { at: endAt, start: endAt, dur: CONFIG.ULT_SHAKE_END_DUR, amp: 1.25, kind: 'impact' }
    ];
  }

  // 第三下：收尾重震（独立于前两下，触发后额外加一段更重更长的抖动）。
  function triggerUltImpactShake(g) {
    if (!g) return;
    g.screenShakeJolts.push({ at: 0, dur: CONFIG.ULT_SHAKE_END_DUR, amp: 1.25, kind: 'impact' });
    g.ultShakesDone = (g.ultShakesDone || 0) + 1;
  }

  // 一个震动窗口的即时强度（0~1）：窗口内线性衰减，窗口外为 0。
  function shakeWindowAmp(g) {
    var list = g.screenShakeJolts || [];
    var best = 0;
    for (var i = 0; i < list.length; i++) {
      var j = list[i];
      if (j.age === undefined) continue;     // 还没开始或已结束
      var k = 1 - j.age / Math.max(0.001, j.dur);
      if (k > 0) best = Math.max(best, k * (j.amp || 1));
    }
    return best;
  }

  // 奥义演出期的角色/怪物抖动幅度（0~1）：演出背景在时按三下节奏抖，间隙回落到很小的轻抖。
  function ultShakeAmp(g) {
    if (!g || !g.ultBg) return 0;
    var w = shakeWindowAmp(g);
    return Math.max(w, 0.12);   // 间隙轻抖，保证画面一直有“在震”的感觉
  }

  // 推进奥义震屏节奏：at 倒计时 → 0 时进入窗口（age 从 0 开始），窗口结束后移除。
  function updateUltShake(g, dt) {
    if (!g.screenShakeFx) return;
    var list = g.screenShakeJolts || [];
    for (var i = list.length - 1; i >= 0; i--) {
      var j = list[i];
      if (j.at > 0.000001) {
        j.at = Math.max(0, j.at - dt);
        if (j.at <= 0.000001) { j.age = 0; j.at = 0; }
        continue;
      }
      j.age = (j.age || 0) + dt;
      if (j.age >= j.dur) list.splice(i, 1);
    }
  }

  // 启动奥义全屏背景：压暗世界、透出专属背景、角色与怪物随演出同步抖动。
  // 震屏节奏由 screenShakeJolts 控制（三下），这里只把演出时钟挂好。
  function startUltFx(g, kind, total) {
    if (!g || g.mode !== 'play') return null;
    var t = Math.max(0.05, Number(total) || 0.5);
    g.ultBg = {
      kind: kind,                 // 'sasuke' 千鸟·麒麟 / 'sakura' 怪力·认真一拳
      age: 0,
      total: t,
      fadeIn: CONFIG.ULT_BG_FADE,
      fadeOut: CONFIG.ULT_BG_FADE_OUT,
      dim: CONFIG.ULT_BG_DIM
    };
    g.screenShakeFx = true;
    g.screenShakeStrength = CONFIG.ULT_FX_SHAKE_STRENGTH;
    g.screenShake = 0;
    g.screenShakeMax = 0;
    g.screenShakeJolts = [];
    g.ultShakesDone = 0;
    return g.ultBg;
  }

  // 清掉奥义演出：恢复普通震屏模式。
  function endUltFx(g) {
    if (!g) return;
    g.ultBg = null;
    g.screenShakeFx = false;
    g.screenShake = 0;
    g.screenShakeMax = 0;
    g.screenShakeJolts = [];
  }

  // 全屏演出的背景强度 0~1（淡入/保持/淡出，中间略收紧）。
  function ultBgAlpha(g) {
    var u = g && g.ultBg;
    if (!u) return 0;
    var a = 1;
    if (u.age < u.fadeIn) a = Math.max(0, u.age / Math.max(0.001, u.fadeIn));
    var left = u.total - u.age;
    if (left < u.fadeOut) a = Math.min(a, Math.max(0, left / Math.max(0.001, u.fadeOut)));
    return clamp(a, 0, 1);
  }

  function updateUltFx(g, dt) {
    var u = g.ultBg;
    if (!u) return;
    u.age += dt;
    if (u.age >= u.total) endUltFx(g);
  }

  // 普通刷新加权选择：r∈[0,1)，返回 SUMMONS 下标。便于单元测试且不依赖 Math.random。
  function summonIdForRoll(r) {
    var weights = CONFIG.SPAWN_WEIGHTS;
    var total = 0;
    for (var i = 0; i < weights.length; i++) total += weights[i];
    var pick = Math.max(0, Math.min(0.999999999999, Number(r) || 0)) * total;
    var acc = 0;
    for (var k = 0; k < weights.length; k++) {
      acc += weights[k];
      if (pick < acc) return k;
    }
    return weights.length - 1;
  }

  // 技能强化表（可重复选择叠加，效果逐级增强）
  var UPGRADES = [
    { id: 'atk', name: '攻击强化', desc: '普通攻击伤害 +25%', max: 10, apply: function (g) { g.atkMult = (g.atkMult || 1) * 1.25; } },
    { id: 'spd', name: '攻击速度', desc: '攻击间隔 -15%', max: 8, apply: function (g) { g.atkCdMult = (g.atkCdMult || 1) * 0.85; } },
    { id: 'rng', name: '攻击范围', desc: '攻击范围 +25%', max: 6, apply: function (g) { g.rangeMult = (g.rangeMult || 1) * 1.25; } },
    { id: 'multi', name: '多重攻击', desc: '每次多打 1 个敌人', max: 5, apply: function (g) { g.attackMulti = (g.attackMulti || 1) + 1; } },
    { id: 'skdmg', name: '奥义强化', desc: '奥义伤害 +30%', max: 8, apply: function (g) { g.skillDmgMult = (g.skillDmgMult || 1) * 1.3; } },
    { id: 'skrad', name: '奥义范围', desc: '奥义范围 +20%', max: 6, apply: function (g) { g.skillRadMult = (g.skillRadMult || 1) * 1.2; } },
    { id: 'skcd', name: '奥义冷却', desc: '奥义冷却 -18%', max: 6, apply: function (g) { g.skillCdMult = (g.skillCdMult || 1) * 0.82; } },
    { id: 'hp', name: '生命强化', desc: '最大生命 +20 并回满', max: 8, apply: function (g) { g.player.maxHp += 20; g.player.hp = g.player.maxHp; } },
    { id: 'heal', name: '回复', desc: '立即恢复 35 点生命', max: 20, apply: function (g) { g.player.hp = Math.min(g.player.maxHp, g.player.hp + 35); } },
    { id: 'pick', name: '吸取范围', desc: '经验拾取范围 +40%', max: 6, apply: function (g) { g.pickMult = (g.pickMult || 1) * 1.4; } },
    { id: 'xp', name: '经验增幅', desc: '获得经验 +20%', max: 6, apply: function (g) { g.xpMult = (g.xpMult || 1) * 1.2; } },
    { id: 'spd2', name: '移动速度', desc: '移动速度 +5%', max: 12, apply: function (g) { g.moveMult = (g.moveMult || 1) * 1.05; } }
  ];

  function effAttackDmg(g) { return 30 * (g.atkMult || 1); }
  // 鸣人「影分身之术」升级（只在鸣人身上、满级后不再出现）
  var SHADOW_UPGRADE = {
    id: 'shadow', name: '影分身之术', hero: 'naruto', max: 4,
    desc: '分身 +1 个、继承属性 +10%（初始 2 个 / 50%）',
    apply: function (g) { g.shadowLevel = Math.min(4, (g.shadowLevel || 0) + 1); }
  };
  function shadowCloneCount(g) {
    return Math.min(CONFIG.SHADOW_CLONE_MAX_COUNT,
      CONFIG.SHADOW_CLONE_BASE_COUNT + CONFIG.SHADOW_CLONE_COUNT_PER_LV * (g.shadowLevel || 0));
  }
  function shadowCloneInherit(g) {
    return Math.min(CONFIG.SHADOW_CLONE_MAX_INHERIT,
      CONFIG.SHADOW_CLONE_BASE_INHERIT + CONFIG.SHADOW_CLONE_INHERIT_PER_LV * (g.shadowLevel || 0));
  }
  function effAttackCd(g) { return CONFIG.ATTACK_CD * (g.hero === 'madara' ? (64/27) : 1) * (g.atkCdMult || 1); }
  function effAttackRange(g) { return CONFIG.ATTACK_RANGE * (g.rangeMult || 1); }
  function effSkillRadius(g) { return HEROES[g.hero].skillRadius * (g.skillRadMult || 1); }
  function effSkillCd(g) { return HEROES[g.hero].skillCd * (g.skillCdMult || 1); }
  function effSkillDmg(g) { return HEROES[g.hero].skillDamage * (g.skillDmgMult || 1); }
  function effPickRange(g) { return 70 * (g.pickMult || 1); }

  function refreshDerived(g) {
    g.attackDmg = effAttackDmg(g);
    g.attackRange = effAttackRange(g);
    g.attackCdMax = effAttackCd(g);
    g.skillRadius = effSkillRadius(g);
    g.skillDamage = effSkillDmg(g);
    g.skillCdMax = effSkillCd(g);
  }

  // 升级三选一：从可选强化里随机 3 个（未满级的优先）
  // 角色专属强化（影分身之术）只在对应角色身上出现。
  function upgradePool(g) {
    var pool = [];
    for (var i = 0; i < UPGRADES.length; i++) {
      var u = UPGRADES[i];
      if (u.hero && u.hero !== g.hero) continue;
      if (g.hero === 'madara' && (u.id === 'skrad' || u.id === 'multi')) continue;
      if (u.id === 'multi' && g.hero !== 'naruto' && g.hero !== 'sasuke') continue;
      if ((g.upgrades[u.id] || 0) < u.max) pool.push(u);
    }
    if (SHADOW_UPGRADE && g.hero === SHADOW_UPGRADE.hero &&
        (g.upgrades[SHADOW_UPGRADE.id] || 0) < SHADOW_UPGRADE.max) pool.push(SHADOW_UPGRADE);
    return pool;
  }

  function rollChoices(g) {
    var pool = upgradePool(g);
    // 洗牌
    for (var k = pool.length - 1; k > 0; k--) {
      var j = (Math.random() * (k + 1)) | 0;
      var t = pool[k]; pool[k] = pool[j]; pool[j] = t;
    }
    return pool.slice(0, 3);
  }

  function chooseUpgrade(g, id) {
    var u = null;
    for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].id === id) u = UPGRADES[i];
    if (!u && SHADOW_UPGRADE && SHADOW_UPGRADE.id === id && g.hero === SHADOW_UPGRADE.hero) u = SHADOW_UPGRADE;
    if (!u) return false;
    if ((g.upgrades[id] || 0) >= u.max) return false;
    g.upgrades[id] = (g.upgrades[id] || 0) + 1;
    u.apply(g);
    refreshDerived(g);
    if (u.hero) refreshShadowClones(g);
    g.choosing = false;
    g.choices = [];
    g.pendingLevels = Math.max(0, g.pendingLevels - 1);
    if (g.pendingLevels > 0) openChoices(g);
    return true;
  }

  function openChoices(g) {
    g.choices = rollChoices(g);
    g.choosing = g.choices.length > 0;
    if (!g.choosing && g.pendingLevels > 0) g.pendingLevels = 0;
  }

  // 获得经验（自动拾取）
  function addXp(g, v) {
    g.xp += v;
    var ups = 0;
    while (g.xp >= g.xpNext) {
      g.xp -= g.xpNext;
      g.level++;
      g.xpNext = Math.round(g.xpNext * 1.35 + 6);
      ups++;
    }
    if (ups > 0) {
      g.pendingLevels += ups;
      if (!g.choosing) openChoices(g);
    }
  }

  // 死亡掉经验球
  function dropOrbs(g, x, y, amount) {
    var n = 1 + (Math.random() < 0.5 ? 1 : 0);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, r = Math.random() * 14;
      g.orbs.push({
        id: g.orbId++, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r,
        v: Math.max(1, Math.round(amount / n)), t: 0, bob: Math.random() * 6.28
      });
    }
  }

  function spawnBloodPack(g, emergency) {
    if (!g.bloodPacks) g.bloodPacks = [];
    var x, y;
    if (emergency) {
      // 紧急血包只触发一次，并固定出现在当前镜头可见范围内。
      var cam = camera(g), vw = CONFIG.W / CONFIG.MAP_SCALE, vh = CONFIG.VIEW_H / CONFIG.MAP_SCALE;
      x = cam.x + randRange(36, vw - 36);
      y = cam.y + randRange(36, vh - 36);
    } else {
      var a = Math.random() * Math.PI * 2, d = randRange(180,360);
      x = g.player.x + Math.cos(a) * d; y = g.player.y + Math.sin(a) * d;
    }
    g.bloodPacks.push({id:g.bloodPackId++,x:x,y:y,t:0,emergency:!!emergency});
    if(g.bloodPacks.length>8)g.bloodPacks.shift();
    if(emergency)setBanner(g,'附近出现紧急血包！',1.5,'info');
  }
  function updateBloodPacks(g,dt) {
    if(!g.bloodPacks)g.bloodPacks=[];
    var p=g.player;
    if(p.hp<p.maxHp*.2&&!g.bloodPackEmergencyUsed){spawnBloodPack(g,true);g.bloodPackEmergencyUsed=true;}
    g.bloodPackTimer=(g.bloodPackTimer||0)-dt;
    if(g.bloodPackTimer<=0){g.bloodPackTimer=randRange(8,14);if(g.bloodPacks.length<5&&Math.random()<.12)spawnBloodPack(g,false);}
    for(var i=g.bloodPacks.length-1;i>=0;i--){var b=g.bloodPacks[i];b.t+=dt;var dx=p.x-b.x,dy=p.y-b.y;
      if(dx*dx+dy*dy<=34*34&&p.hp<p.maxHp){p.hp=Math.min(p.maxHp,p.hp+p.maxHp*.1);g.bloodPacks.splice(i,1);g.effects.push({type:'blood_heal',x:p.x,y:p.y,t:.5,ttl:.5});setBanner(g,'血包恢复 10% 生命值',1.2,'good');}
      else if(b.t>90)g.bloodPacks.splice(i,1);
    }
  }

  function updateOrbs(g, dt) {
    var range = effPickRange(g);
    var pick = g.xpMult || 1;
    for (var i = g.orbs.length - 1; i >= 0; i--) {
      var o = g.orbs[i];
      o.t += dt;
      var dx = g.player.x - o.x, dy = g.player.y - o.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < range) {
        // 靠近自动吸过来
        var pull = 260 + (range - d) * 4;
        if (d > 1) { o.x += dx / d * pull * dt; o.y += dy / d * pull * dt; }
        if (d < 22) {
          g.orbs.splice(i, 1);
          addXp(g, o.v * pick);
          continue;
        }
      }
      // 超时自动回收（防止无限堆积）
      if (o.t > 25 && d > range * 1.6) g.orbs.splice(i, 1);
    }
  }

  function alivePains(g, kind) {
    var n = 0;
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (e.boss && (kind === undefined || e.kind === kind)) n++;
    }
    return n;
  }

  /* ---------------- 刷新系统 ---------------- */

  // 刷新间隔：生存时间越长越频繁
  function spawnIntervalAt(time) {
    var iv = CONFIG.SPAWN_INTERVAL_START - CONFIG.SPAWN_RAMP_PER_MIN * (time / 60);
    return Math.max(CONFIG.SPAWN_INTERVAL_MIN, iv);
  }

  // 镜头视野（世界坐标）。玩家在世界中自由移动，镜头跟着他走。
  // 地图被放大 MAP_SCALE 倍后，镜头能覆盖的世界范围：宽 W/MAP_SCALE、高 VIEW_H/MAP_SCALE
  function camera(g) {
    var vw = CONFIG.W / CONFIG.MAP_SCALE;
    var vh = CONFIG.VIEW_H / CONFIG.MAP_SCALE;
    return {
      x: g.player.x - vw / 2,
      y: g.player.y - vh / 2
    };
  }

  // 在镜头视野的四周随机位置刷怪（世界坐标）
  function randomEdgePoint(g) {
    var cam = camera(g);
    var vw = CONFIG.W / CONFIG.MAP_SCALE;
    var vh = CONFIG.VIEW_H / CONFIG.MAP_SCALE;
    var side = Math.random();
    var x, y;
    if (side < 0.5) {                       // 左 / 右边缘
      x = side < 0.25 ? cam.x - 30 + Math.random() * 60 : cam.x + vw + 30 - Math.random() * 60;
      y = cam.y + 60 + Math.random() * (vh - 120);
    } else {                                // 上 / 下边缘
      x = cam.x + 50 + Math.random() * (vw - 100);
      y = side < 0.75 ? cam.y - 20 + Math.random() * 60 : cam.y + vh + 30 - Math.random() * 60;
    }
    return { x: x, y: y };
  }

  function randRange(a, b) { return a + Math.random() * (b - a); }

  // 犀牛锁定/等待时位于视野之外；从外框再向外留出固定缓冲。
  function randomOffscreenPoint(g) {
    var cam = camera(g);
    var vw = CONFIG.W / CONFIG.MAP_SCALE, vh = CONFIG.VIEW_H / CONFIG.MAP_SCALE;
    var margin = CONFIG.RHINO_OFFSCREEN_MARGIN;
    var side = Math.random();
    if (side < 0.5) {
      var x = side < 0.25 ? cam.x - margin : cam.x + vw + margin;
      return { x: x, y: cam.y - margin * 0.5 + Math.random() * (vh + margin) };
    }
    var y = side < 0.75 ? cam.y - margin : cam.y + vh + margin;
    return { x: cam.x - margin * 0.5 + Math.random() * (vw + margin), y: y };
  }

  function isCentipedeUnderground(e) {
    return !e.boss && e.summon === 3 && (e.burrowState || 0) !== 0;
  }

  function isEnemyTargetable(e) {
    if (!e) return false;
    if (e.summon === 1 && e.stealthed) return false;
    if (isCentipedeUnderground(e)) return false;
    return true;
  }

  // 生成一只指定种类的通灵兽并填好种类专属状态；overrides 用于地狱犬分裂等派生。
  function makeSummonEnemy(g, sid, x, y, overrides) {
    var sp = SUMMONS[sid] || SUMMONS[0];
    var baseHp = sp.hp * 36 * CONFIG.NORMAL_HP_MULT;
    var e = {
      id: g.nextId++, boss: false, kind: -1, summon: sp.id,
      x: x, y: y, hp: baseHp, maxHp: baseHp,
      speed: (62 + Math.random() * 40) * sp.spd, radius: sp.r,
      attackCd: 0.4 + Math.random() * 0.5, name: '', color: sp.color, dmg: sp.dmg,
      splitDepth: 0
    };
    if (sid === 1) {
      e.stealthed = false;
      e.stealthT = randRange(CONFIG.CHAMELEON_STEALTH_VISIBLE_MIN, CONFIG.CHAMELEON_STEALTH_VISIBLE_MAX);
    } else if (sid === 3) {
      e.burrowState = 0; e.burrowT = 0;
      e.burrowCd = randRange(CONFIG.CENTIPEDE_BURROW_FIRST_MIN, CONFIG.CENTIPEDE_BURROW_FIRST_MAX);
    } else if (sid === 4) {
      e.pandaSummonCd = CONFIG.PANDA_SUMMON_INTERVAL;
    } else if (sid === 5) {
      e.rhinoState = 'lock'; e.rhinoT = CONFIG.RHINO_LOCK_TIME;
      e.rhinoDirX = 0; e.rhinoDirY = 0; e.rhinoChargeRemaining = 0; e.rhinoLockDistance = 0;
      e.rhinoChargeHit = {}; e.rhinoHitPlayer = false;
    } else if (sid === 8) {
      e.crabShotCd = 1.2 + Math.random() * 0.8;
    }
    if (overrides) for (var k in overrides) if (Object.prototype.hasOwnProperty.call(overrides, k)) e[k] = overrides[k];
    g.enemies.push(e);
    return e;
  }

  function spawnEnemy(g) {
    // 畜生道通灵兽：按 SPAWN_WEIGHTS 加权随机；蜈蚣、犀牛会震屏，权重更低。犀牛仍从场外开始锁定。
    var sid = summonIdForRoll(Math.random());
    var p = sid === 5 ? randomOffscreenPoint(g) : randomEdgePoint(g);
    return makeSummonEnemy(g, sid, p.x, p.y);
  }

  // 畜生道出场时额外召唤九种怪物各一只；犀牛按规则从场外出现，其余围在 Boss 身边。
  function spawnAnimalPathEntourage(g, boss) {
    var cam = camera(g);
    var vw = CONFIG.W / CONFIG.MAP_SCALE, vh = CONFIG.VIEW_H / CONFIG.MAP_SCALE;
    for (var sid = 0; sid < SUMMONS.length; sid++) {
      var p;
      if (sid === 5) {
        p = randomOffscreenPoint(g);
      } else {
        var a = -Math.PI / 2 + sid / SUMMONS.length * Math.PI * 2;
        var rr = 105 + (sid % 3) * 24;
        p = {
          x: clamp(boss.x + Math.cos(a) * rr, cam.x + 40, cam.x + vw - 40),
          y: clamp(boss.y + Math.sin(a) * rr, cam.y + 40, cam.y + vh - 40)
        };
      }
      makeSummonEnemy(g, sid, p.x, p.y);
    }
  }

  function spawnPain(g, idx) {
    var cam = camera(g);
    var vw = CONFIG.W / CONFIG.MAP_SCALE;
    var p = { x: cam.x + vw / 2, y: cam.y + 60 };
    // 出生点若被玩家占着，就挪开一点
    if (dist(p, g.player) < 110) p = { x: cam.x + vw / 2, y: cam.y + 160 };
    var e = {
      id: g.nextId++, boss: true, kind: idx,
      x: p.x, y: p.y, hp: PAIN_HP[idx] * CONFIG.BOSS_HP_MULT, maxHp: PAIN_HP[idx] * CONFIG.BOSS_HP_MULT,
      speed: PAIN_SPEED[idx], radius: PAIN_RADIUS[idx],
      attackCd: 1.0, name: PAIN_NAMES[idx], color: PAIN_COLORS[idx]
    };
    g.enemies.push(e);
    if (idx === 4) spawnAnimalPathEntourage(g, e);
    setBanner(g, '佩恩来袭：' + PAIN_NAMES[idx], 3.5, 'pain');
  }

  /* ---------------- 玩家动作 ---------------- */

  function playerAttack(g) {
    if (g.attackCd > 0 || g.mode !== 'play' || g.choosing || (g.hero === 'madara' && g.madaraSkillLock > 0)) return false;
    if (g.hero === 'madara') {
      var full=g.madaraSusanooT>0;
      g.attackCd=full?1.5:(g.attackCdMax||CONFIG.ATTACK_CD);
      if(full)g.madaraAttackAnim=0.72;else g.madaraNormalAttackAnim=0.62;
      var hasMove=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05,mdx=hasMove?g.input.x:(g.madaraFacingX||g.facingX||1),mdy=hasMove?g.input.y:(g.madaraFacingY||g.facingY||0);
      var ml=Math.sqrt(mdx*mdx+mdy*mdy)||1;mdx/=ml;mdy/=ml;
      var mr=full?285:190,hits=[];
      for(var mi=0;mi<g.enemies.length;mi++){var me=g.enemies[mi];if(!isEnemyTargetable(me))continue;var vx=me.x-g.player.x,vy=me.y-g.player.y,dd=Math.sqrt(vx*vx+vy*vy);if(dd>mr+me.radius||dd<0.001)continue;if(full&&((vx*mdx+vy*mdy)/dd)<0.342)continue;hits.push({i:mi,d:dd});}
      hits.sort(function(a,b){return a.d-b.d;});
      // 普通形态自动锁定最近目标，攻击方向跟随目标；伤害范围仍覆盖周围整圈敌人。
      if(!full&&hits.length){var aim=g.enemies[hits[0].i],ax=aim.x-g.player.x,ay=aim.y-g.player.y,al=Math.sqrt(ax*ax+ay*ay)||1;mdx=ax/al;mdy=ay/al;g.madaraFacingX=mdx;g.madaraFacingY=mdy;}
      if(full){g.effects.push({type:'madara_blade_fan',x:g.player.x,y:g.player.y,dx:mdx,dy:mdy,t:0.72,ttl:0.72});for(var mf=hits.length-1;mf>=0;mf--)damageEnemy(g,hits[mf].i,999999,true);}
      else{g.effects.push({type:'madara_arm_sweep',x:g.player.x,y:g.player.y,dx:mdx,dy:mdy,t:0.62,ttl:0.62});for(var mn=hits.length-1;mn>=0;mn--)damageEnemy(g,hits[mn].i,(g.attackDmg||30)*1.6);}
      return true;
    }
    if (g.hero === 'sakura') return sakuraAttackNow(g);
    g.attackCd = g.attackCdMax || CONFIG.ATTACK_CD;
    var dmg = g.attackDmg || 30;
    var range = g.attackRange || CONFIG.ATTACK_RANGE;
    var style = ATTACK_STYLES[g.hero] || 'rasengan';
    var h = HEROES[g.hero];
    // 找范围内的敌人，按距离排序
    var cand = [];
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (!isEnemyTargetable(e)) continue;   // 隐身变色龙 / 遁地蜈蚣不能被普攻锁定
      var d = dist(e, g.player) - e.radius;
      if (d < range) cand.push({ i: i, d: d });
    }
    cand.sort(function (a, b) { return a.d - b.d; });
    if (cand.length === 0) {
      // 附近没有敌人时也允许出手（空挥，特效仍显示）
      g.effects.push({ type: 'swing', style: style, x: g.player.x, y: g.player.y, t: 0.2, ttl: 0.2, color: h.color });
      return true;
    }

    // 「多重攻击」升级：每次普通攻击多打 1 个敌人（各角色基础命中数 + attackMulti - 1）
    var multi = Math.max(1, g.attackMulti || 1);

    if (style === 'rasengan') {
      // 鸣人：每个被多重攻击命中的目标各飞出一颗螺旋丸（不再只画第一颗）。
      var hits = cand.slice(0, multi);
      for (var kh = 0; kh < hits.length; kh++) {
        var ht = g.enemies[hits[kh].i];
        if (!ht) continue;
        g.effects.push({ type: 'rasengan', x: g.player.x, y: g.player.y, tx: ht.x, ty: ht.y,
          t: 0.22, ttl: 0.22, color: '#7fd6ff' });
      }
      for (var k0 = hits.length - 1; k0 >= 0; k0--) damageEnemy(g, hits[k0].i, dmg);
      clearMinionsNear(g, range, multi);
    } else if (style === 'chidori') {
      // 佐助：每个被多重攻击命中的目标各射出一道千鸟电弧。
      var hitsC = cand.slice(0, multi);
      for (var kch = 0; kch < hitsC.length; kch++) {
        var ct = g.enemies[hitsC[kch].i];
        if (!ct) continue;
        g.effects.push({ type: 'chidori', x: g.player.x, y: g.player.y, tx: ct.x, ty: ct.y,
          t: 0.25, ttl: 0.25, color: '#9fd0ff' });
      }
      for (var kc = hitsC.length - 1; kc >= 0; kc--) damageEnemy(g, hitsC[kc].i, dmg * 1.1);
      clearMinionsNear(g, range, multi);
    } else if (style === 'punch') {
      // 樱：怪力拳 — 打最近的 2 个
      var hits2 = cand;
      g.effects.push({ type: 'punch', x: g.player.x, y: g.player.y, t: 0.2, ttl: 0.2, color: '#ff9ec4' });
      for (var k = hits2.length - 1; k >= 0; k--) damageEnemy(g, hits2[k].i, dmg * 1.15);
      clearMinionsNear(g, range, 1 + multi);
    } else if (style === 'wood') {
      // 柱间：木遁·树根刺 — 小范围 AoE（多打 count 个最近的）
      g.effects.push({ type: 'wood', x: g.player.x, y: g.player.y, r: range * 0.75, t: 0.28, ttl: 0.28, color: '#5da66c' });
      var hitsW = cand.filter(function (hit) { return hit.d < range * 0.75; });
      for (var w = hitsW.length - 1; w >= 0; w--) {
        if (hitsW[w].d < range * 0.75) damageEnemy(g, hitsW[w].i, dmg * 1.05);
      }
      clearMinionsNear(g, range * 0.8, 99);
    } else {
      // 斑：须佐能乎横扫 — 打最近的 3 个
      var hits3 = cand.slice(0, 2 + multi);
      g.effects.push({ type: 'susanoo', x: g.player.x, y: g.player.y, t: 0.26, ttl: 0.26, color: '#9a4a4a' });
      for (var m2 = hits3.length - 1; m2 >= 0; m2--) damageEnemy(g, hits3[m2].i, dmg * 1.2);
      clearMinionsNear(g, range, 2 + multi);
    }
    return true;
  }

  // 清掉范围内的通灵兽小怪（count 个以内；99 表示全清）
  function clearMinionsNear(g, range, count) {
    var removed = 0;
    for (var m = g.minions.length - 1; m >= 0; m--) {
      if (removed >= count) break;
      if (dist(g.minions[m], g.player) < range + 20) { g.minions.splice(m, 1); removed++; }
    }
  }

  /* ---------------- 春野樱：苦无/近身拳 + 自动蓄力 + 樱花跃 ---------------- */

  function isLargeEnemy(e) {
    return !!(e && (e.boss || e.radius >= CONFIG.SAKURA_LARGE_RADIUS));
  }

  function sakuraKunaiRange(g) {
    return CONFIG.SAKURA_KUNAI_RANGE * (g.rangeMult || 1);
  }

  function sakuraPunchRange(g) {
    return CONFIG.SAKURA_PUNCH_RANGE * (g.rangeMult || 1);
  }

  // 多重攻击：找出射程内最近的 count 个可锁定目标（隐身/遁地目标不可锁定）。
  function findSakuraTargets(g, count) {
    count = Math.max(1, count || 1);
    var cand = [], range = sakuraKunaiRange(g);
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (!isEnemyTargetable(e)) continue;
      var d = dist(e, g.player) - e.radius;
      if (d <= range) cand.push({ e: e, d: d });
    }
    cand.sort(function (a, b) { return a.d - b.d; });
    var out = [];
    for (var k = 0; k < cand.length && k < count; k++) out.push(cand[k].e);
    return out;
  }

  function findSakuraTarget(g) {
    return findSakuraTargets(g, 1)[0] || null;
  }

  function sakuraAttackNow(g) {
    if (g.attackCd > 0 || g.mode !== 'play' || g.choosing) return false;
    var targets = findSakuraTargets(g, 1);
    if (!targets.length) return false;
    return sakuraAttack(g, targets[0], targets);
  }

  function sakuraAttack(g, tgt, targets) {
    var baseDmg = g.attackDmg || 30;
    var multi = 1;
    if (!targets || !targets.length) targets = [tgt];
    g.attackCd = g.attackCdMax || CONFIG.ATTACK_CD;   // 蓄力后的攻击间隔仍是正常攻速

    if (dist(tgt, g.player) - tgt.radius <= sakuraPunchRange(g)) {
      // 近身拳是唯一吃蓄力的普攻：基础攻击 × 蓄力倍率 × 1.25；
      // 多重攻击会同时拳击近身范围内最多 multi 个目标；满蓄力范围伤害只触发一次。
      var charge = Math.max(0, Math.min(CONFIG.SAKURA_CHARGE_MAX, g.sakuraCharge || 0));
      var full = charge >= CONFIG.SAKURA_CHARGE_MAX - 0.0001;
      var mult = 1 + charge * CONFIG.SAKURA_CHARGE_PER_SEC;
      var punchDmg = baseDmg * mult * 1.25;
      g.sakuraCharge = 0;
      g.effects.push({ type: 'punch', x: g.player.x, y: g.player.y, t: 0.2, ttl: 0.2, color: '#ff9ec4' });
      var punchList = [];
      for (var pt = 0; pt < g.enemies.length; pt++) {
        var pe = g.enemies[pt];
        if (isEnemyTargetable(pe) && dist(pe, g.player) - pe.radius <= sakuraPunchRange(g)) punchList.push(pe);
      }
      if (!punchList.length) punchList.push(tgt);
      var directIds = {};
      for (var pd = 0; pd < punchList.length; pd++) directIds[punchList[pd].id] = true;
      for (var pi = 0; pi < punchList.length; pi++) {
        var piIdx = g.enemies.indexOf(punchList[pi]);
        if (piIdx >= 0) damageEnemy(g, piIdx, punchDmg);
      }
      if (full) sakuraBurst(g, tgt.x, tgt.y, punchDmg, tgt, directIds);
      return true;
    }

    // 苦无不吃蓄力、不触发范围伤害、也不消耗已蓄的拳头怒气：
    // 伤害始终为基础攻击力；多重攻击会朝最近的 multi 个目标各投一支苦无。
    var assignTargets = targets.length > 1;   // 多重苦无各追踪自己的目标，避免两发都打在最近目标身上
    for (var kt = 0; kt < 1; kt++) {
      var ke = targets[kt];
      var dx = ke.x - g.player.x, dy = ke.y - g.player.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      g.projectiles.push({
        kind: 'sakura_kunai', x: g.player.x, y: g.player.y,
        vx: dx / len * CONFIG.SAKURA_KUNAI_SPEED, vy: dy / len * CONFIG.SAKURA_KUNAI_SPEED,
        traveled: 0, range: sakuraKunaiRange(g) + 30, damage: baseDmg, full: false, t: 0,
        targetId: assignTargets ? ke.id : undefined
      });
    }
    g.effects.push({ type: 'sakura_throw', x: g.player.x, y: g.player.y, t: 0.14, ttl: 0.14, color: '#ff9ec4' });
    return true;
  }

  // 满蓄力命中后的落点范围伤害：以被命中的敌人为中心、对其它敌人按距离线性衰减到 50%。
  function sakuraBurst(g, cx, cy, damage, primary, directIds) {
    var radius = CONFIG.SAKURA_AOE_RADIUS;
    var primaryId = primary ? primary.id : null;
    for (var i = g.enemies.length - 1; i >= 0; i--) {
      var e = g.enemies[i];
      if (e === primary || (primaryId !== null && e.id === primaryId)) continue;
      if (directIds && directIds[e.id]) continue;
      var d = dist(e, { x: cx, y: cy });
      if (d <= radius + e.radius) {
        var t = Math.min(1, d / radius);
        var factor = 1 - (1 - CONFIG.SAKURA_AOE_MIN) * t;
        damageEnemy(g, i, damage * factor);
      }
    }
    for (var m = g.minions.length - 1; m >= 0; m--) {
      if (dist(g.minions[m], { x: cx, y: cy }) <= radius) g.minions.splice(m, 1);
    }
    g.effects.push({ type: 'nova', x: cx, y: cy, r: radius, t: 0.55, ttl: 0.55, color: '#ff9ec4' });
  }

  function updateSakuraChargeAndAttack(g, dt) {
    var targets = findSakuraTargets(g, Math.max(1, g.attackMulti || 1));
    if (!targets.length) {
      // 攻击范围内没有敌人时才蓄力；出现目标即停止继续蓄力并攻击。
      // 苦无不会消耗这里的蓄力，只有近身拳会消耗并享受加成。
      g.sakuraCharge = Math.min(CONFIG.SAKURA_CHARGE_MAX, (g.sakuraCharge || 0) + dt);
      return;
    }
    if (g.attackCd > 0) return;     // 有目标但还在攻击间隔：等待下一次普攻，期间不继续攒蓄力
    sakuraAttack(g, targets[0], targets);
  }

  // 主动技能「樱花跃」：由拖动输入调用，direction 会被归一化。
  function startSakuraDash(g, dx, dy) {
    if (!g || g.mode !== 'play' || g.choosing || g.hero !== 'sakura') return false;
    if (g.sakuraJumpCd > 0 || g.sakuraDash || g.sakuraUlt) return false;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (!(len > 0.001)) return false;
    var ux = dx / len, uy = dy / len;
    g.sakuraJumpCd = CONFIG.SAKURA_JUMP_CD;
    g.sakuraCharge = 0;
    g.sakuraDash = {
      x: g.player.x, y: g.player.y, startX: g.player.x, startY: g.player.y,
      dirX: ux, dirY: uy, remaining: CONFIG.SAKURA_JUMP_DIST, hit: {},
      startedAt: g.time                    // 樱花跃期间无敌
    };
    if (g.sakuraAim) { g.sakuraAim.active = false; g.sakuraAim.dx = 0; g.sakuraAim.dy = 0; }
    return true;
  }

  // 当前是否处于无敌：樱花跃冲刺期间全程无敌。
  function isPlayerInvulnerable(g) {
    return !!(g && ((g.hero === 'sakura' && (g.sakuraDash || (g.sakuraUlt && g.sakuraUlt.phase === 'charge'))) || (g.hero === 'madara' && (g.madaraSusanooT > 0 || g.madaraMiniLock > 0))));
  }

  function updateSakuraDash(g, dt) {
    var d = g.sakuraDash;
    if (!d) return;
    var step = Math.min(CONFIG.SAKURA_JUMP_SPEED * dt, d.remaining);
    var oldX = d.x, oldY = d.y;
    var nx = oldX + d.dirX * step, ny = oldY + d.dirY * step;
    var sx = nx - oldX, sy = ny - oldY, l2 = sx * sx + sy * sy;
    var cand = [];
    if (l2 > 0) {
      for (var i = 0; i < g.enemies.length; i++) {
        var e = g.enemies[i];
        if (d.hit[e.id]) continue;
        var t = ((e.x - oldX) * sx + (e.y - oldY) * sy) / l2;
        if (t < 0 || t > 1) continue;
        var qx = oldX + sx * t, qy = oldY + sy * t;
        if (Math.sqrt((e.x - qx) * (e.x - qx) + (e.y - qy) * (e.y - qy)) <= e.radius + CONFIG.PLAYER_RADIUS) {
          cand.push({ e: e, t: t });
        }
      }
    }
    cand.sort(function (a, b) { return a.t - b.t; });
    var stopT = 1, stopped = false, dashHitSomething = false;
    for (var c = 0; c < cand.length; c++) {
      var hitE = cand[c].e;
      var idx = g.enemies.indexOf(hitE);
      if (idx < 0) continue;
      d.hit[hitE.id] = true;
      damageEnemy(g, idx, CONFIG.SAKURA_JUMP_DAMAGE);
      dashHitSomething = true;
      if (hitE.hp > 0 && isLargeEnemy(hitE)) {
        var idx2 = g.enemies.indexOf(hitE);
        if (idx2 >= 0) damageEnemy(g, idx2, CONFIG.SAKURA_JUMP_EXTRA);
      }
      if (isLargeEnemy(hitE)) { stopT = Math.min(stopT, cand[c].t); stopped = true; break; }
      if (g.mode !== 'play') break;
    }
    var moveT = stopped ? stopT : 1;
    d.x = oldX + d.dirX * step * moveT;
    d.y = oldY + d.dirY * step * moveT;
    g.player.x = d.x; g.player.y = d.y;
    d.remaining = Math.max(0, d.remaining - step * moveT);
    if (dashHitSomething) {
      g.effects.push({ type: 'punch', x: d.x, y: d.y, t: 0.18, ttl: 0.18, color: '#ff9ec4' });
    }
    if (stopped || g.mode !== 'play' || d.remaining <= 0.001) g.sakuraDash = null;
  }

  // 奥义拖动瞄准：
  // - 鸣人：沿拖动方向前进一个奥义半径后落下（原规则保留）。
  // - 佐助：拖动位移映射为落点位移（2.4 倍），可停在最远 600（吃范围强化）内的任意位置；
  //   落点圆（AoE 半径 330）以选中的位置为圆心，而不是固定在玩家前方。
  // - 小樱：只取方向，不取拖动距离；落点函数返回 null，由 playerSkill 启动蓄力冲击波。
  function skillAimPoint(g, dx, dy) {
    if (!g || !isDragSkill(g.hero)) return null;
    dx = Number(dx) || 0; dy = Number(dy) || 0;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (!(len > 0.001)) return null;
    var radius = g.skillRadius || HEROES[g.hero].skillRadius;
    if (g.hero === 'sakura') return null;
    if (g.hero === 'sasuke') {
      var gain = CONFIG.KIRIN_DRAG_GAIN * (g.skillRadMult || 1);
      var offX = dx * gain, offY = dy * gain;
      var offLen = Math.sqrt(offX * offX + offY * offY);
      var maxRange = kirinCastRange(g);
      if (offLen > maxRange) {
        offX = offX / offLen * maxRange;
        offY = offY / offLen * maxRange;
      }
      return {
        x: g.player.x + offX,
        y: g.player.y + offY,
        r: radius,
        clamped: offLen > maxRange + 0.001
      };
    }
    return {
      x: g.player.x + dx / len * radius,
      y: g.player.y + dy / len * radius,
      r: radius
    };
  }

  function kirinCastRange(g) {
    return CONFIG.KIRIN_CAST_RANGE * (g && g.skillRadMult ? g.skillRadMult : 1);
  }

  function sakuraUltHalfWidth(g) {
    return CONFIG.SAKURA_ULT_HALF_WIDTH * (g && g.skillRadMult ? g.skillRadMult : 1);
  }

  // 奥义只能由入口（点击/拖动松手）调用，不再在 updatePlayer 中自动释放。
  // aimDx/aimDy：三个拖动奥义的原始拖动向量（小樱只使用方向，且必须提供方向）。
  function playerSkill(g, aimDx, aimDy) {
    if (g.skillCd > 0 || g.mode !== 'play' || g.choosing) return false;
    if (g.sakuraUlt || (g.hero === 'sakura' && g.sakuraDash)) return false;
    var aimLen = Math.sqrt((Number(aimDx) || 0) * (Number(aimDx) || 0) + (Number(aimDy) || 0) * (Number(aimDy) || 0));
    if (g.hero === 'sakura' && !(aimLen > 0.001)) return false;   // 必须指定方向，单击不释放
    var h = HEROES[g.hero];
    var radius = g.skillRadius || h.skillRadius;
    var dmg = g.skillDamage || h.skillDamage;
    g.skillCd = g.skillCdMax || h.skillCd;
    g.skillFlash = 0.35;
    if(g.hero==='madara'){var meteorDuration=2.0;var meteorStartY=g.player.y-4200;var meteorTargetY=g.player.y-1180;g.madaraSkillLock=Math.max(g.madaraSkillLock||0,meteorDuration+1.0);g.madaraMiniLock=meteorDuration+1.0;g.skillCd=CONFIG.MADARA_ULT_CD;g.skillCdMax=CONFIG.MADARA_ULT_CD;var meteorDuration=5.0;g.madaraSkillLock=meteorDuration;g.madaraMiniLock=meteorDuration;g.skillCd=CONFIG.MADARA_ULT_CD;g.skillCdMax=CONFIG.MADARA_ULT_CD;g.madaraCinematic={t:0,duration:meteorDuration,nextTick:1,ticks:0,firstImpact:false,secondImpact:false,cracked:false,exploded:false};g.madaraMeteor=null;g.effects.push({type:'madara_cinematic_start',x:g.player.x,y:g.player.y,t:meteorDuration,ttl:meteorDuration});triggerScreenShake(g,0.22,0.5);setBanner(g,'',0,'skill');return true;}

    if (g.hero === 'naruto') {
      // 鸣人奥义：大螺旋丸 —— 沿拖动方向飞到落点，落地后原地旋转、变大 50%，再爆炸

      var aimPoint = skillAimPoint(g, aimDx, aimDy);
      var tx, ty;
      if (aimPoint) {
        tx = aimPoint.x; ty = aimPoint.y;
      } else {
        // 兼容不传方向的调试/旧测试调用：仍飞向最近的敌人；没有敌人则原地爆发。
        var tgt = null;
        var best = 1e9;
        for (var i = 0; i < g.enemies.length; i++) {
          if (!isEnemyTargetable(g.enemies[i])) continue;
          var d = dist(g.enemies[i], g.player);
          if (d < best) { best = d; tgt = g.enemies[i]; }
        }
        if (!tgt) {
          bigRasenganExplode(g, g.player.x, g.player.y, radius, dmg);
          return true;
        }
        tx = tgt.x; ty = tgt.y;
      }
      g.projectiles.push({
        kind: 'big_rasengan',
        x: g.player.x, y: g.player.y,
        tx: tx, ty: ty,
        phase: 'fly', t: 0, spin: 0,
        baseRadius: radius * 0.30,     // 视觉球体缩小约三分之一
        radius: radius * 0.30,
        blastRadius: radius * 0.45, // 保留原始爆炸伤害半径
        damage: dmg,
        hitList: {}
      });
      setBanner(g, '大螺旋丸！', 1.4, 'skill');
      return true;
    }

    if (g.hero === 'sasuke') {
      // 佐助奥义：麒麟落到拖动选定的目标点，落地后持续 5 段雷电；未击败的目标麻痹 2 秒。
      // v3.7.3：释放期间套上全屏背景（角色与怪物都出现），并触发三下震屏。
      var kAim = skillAimPoint(g, aimDx, aimDy);
      var kirinTotal = CONFIG.KIRIN_FALL + (CONFIG.KIRIN_TICKS - 1) * CONFIG.KIRIN_TICK_INTERVAL + CONFIG.KIRIN_LINGER;
      g.kirin = {
        x: kAim ? kAim.x : g.player.x, y: kAim ? kAim.y : g.player.y, radius: radius,
        age: 0, fallDuration: CONFIG.KIRIN_FALL,
        tickInterval: CONFIG.KIRIN_TICK_INTERVAL, ticksTotal: CONFIG.KIRIN_TICKS,
        ticksDone: 0, nextTick: CONFIG.KIRIN_FALL, perTick: dmg / CONFIG.KIRIN_TICKS,
        endAge: kirinTotal,
        shakeDone: false
      };
      startUltFx(g, 'sasuke', kirinTotal);          // 全屏背景：持续到雷电余辉结束
      g.screenShakeJolts = scheduleTripleShake(g, 0); // 第一下现在抖，紧随第二下，落地再震一下
      setBanner(g, '千鸟·麒麟！', 1.4, 'skill');
      return true;
    }

    if (g.hero === 'sakura') {
      // 春野樱奥义：锁定方向 → 短暂蓄力 → 认真一拳冲击波。
      // 命中在蓄力结束瞬间一次性结算：路径首个目标吃全额，其身后的路径目标吃 80% 溅射。
      // v3.7.3：蓄力期间即套上全屏背景（角色与怪物都出现），出拳瞬间三下震屏。
      g.lastSakuraUlt = null;
      g.sakuraUlt = {
        phase: 'charge', t: 0,
        dirX: aimDx / aimLen, dirY: aimDy / aimLen,
        chargeDuration: CONFIG.SAKURA_ULT_CHARGE,
        releaseDuration: CONFIG.SAKURA_ULT_RELEASE,
        damage: dmg, range: radius, halfWidth: sakuraUltHalfWidth(g),
        hit: false, shakeDone: false
      };
      // 蓄力会打断原有自动蓄力；不继承普通近身拳的蓄力倍率。
      g.sakuraCharge = 0;
      startUltFx(g, 'sakura', CONFIG.SAKURA_ULT_CHARGE + 0.18 + 2 * (CONFIG.ULT_SHAKE_JOLT_DUR + CONFIG.ULT_SHAKE_JOLT_GAP) + CONFIG.ULT_SHAKE_END_DELAY + CONFIG.ULT_SHAKE_END_DUR + 0.1);
      g.screenShakeJolts = scheduleTripleShake(g, CONFIG.SAKURA_ULT_CHARGE); // 出拳瞬间：震、震、重震
      setBanner(g, '认真一拳 · 蓄力中…', 0.8, 'skill');
      return true;
    }

    // 其他角色：近身范围爆发（后续各角色会陆续有自己的奥义演出）
    for (var j = g.enemies.length - 1; j >= 0; j--) {
      if (dist(g.enemies[j], g.player) < radius + g.enemies[j].radius) {
        damageEnemy(g, j, dmg);
      }
    }
    for (var m = g.minions.length - 1; m >= 0; m--) {
      if (dist(g.minions[m], g.player) < radius) g.minions.splice(m, 1);
    }
    g.effects.push({ type: 'nova', x: g.player.x, y: g.player.y, r: radius, t: 0.45, ttl: 0.45, color: h.color });
    setBanner(g, h.skillName + '！', 1.4, 'skill');
    return true;
  }

  function castMadaraMini(g){
    if(!g||g.hero!=='madara'||g.mode!=='play'||g.choosing||g.madaraMiniCd>0)return false;
    g.madaraMiniCd=CONFIG.MADARA_MINI_CD;g.madaraSkillLock=Math.max(g.madaraSkillLock||0,0.72);
    if(g.madaraSusanooT>0){
      var dx=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05?g.input.x:(g.madaraFacingX||1);
      var dy=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05?g.input.y:(g.madaraFacingY||0);
      var len=Math.sqrt(dx*dx+dy*dy)||1;dx/=len;dy/=len;
      var sx=g.player.x,sy=g.player.y,ex=sx+dx*690,ey=sy+dy*690,hw=58;
      g.effects.push({type:'madara_ground_crack',x:sx,y:sy,dx:dx,dy:dy,len:690,halfWidth:hw,t:1.5,ttl:1.5});
      g.effects.push({type:'madara_susanoo_slash',x:sx,y:sy,dx:dx,dy:dy,len:690,halfWidth:hw,t:0.5,ttl:0.5});
      var victims=[];
      for(var q=0;q<g.enemies.length;q++){
        var e=g.enemies[q],vx=e.x-sx,vy=e.y-sy,along=vx*dx+vy*dy,side=Math.abs(vx*(-dy)+vy*dx);
        if(along>=0&&along<=690+e.radius&&side<=hw+e.radius)victims.push(e);
      }
      for(var v=victims.length-1;v>=0;v--){var ix=g.enemies.indexOf(victims[v]);if(ix>=0)damageEnemy(g,ix,(g.skillDamage||260)*1.65);}
      setBanner(g,'须佐双刀·地裂斩！',1.4,'skill');
      return true;
    }
    var radius=245*(g.skillRadMult||1);
    g.madaraSkillLock=Math.max(g.madaraSkillLock||0,1.0);g.madaraMiniLock=1.0;g.madaraMiniImpact=0.82;
    g.effects.push({type:'madara_half_slam',x:g.player.x,y:g.player.y,t:1.0,ttl:1.0,r:radius});
    setBanner(g,'半身须佐·重拳砸地！',1.2,'skill');return true;
  }
  function updateMadaraMini(g,dt){
    if(!g||g.hero!=='madara'||g.madaraMiniImpact<=0)return;
    g.madaraMiniImpact=Math.max(0,g.madaraMiniImpact-dt);
    if(g.madaraMiniImpact===0){var radius=245*(g.skillRadMult||1);
      for(var a=g.enemies.length-1;a>=0;a--)if(dist(g.enemies[a],g.player)<=radius+g.enemies[a].radius)damageEnemy(g,a,(g.skillDamage||260)*0.72);
      for(var b=g.minions.length-1;b>=0;b--)if(dist(g.minions[b],g.player)<=radius)g.minions.splice(b,1);
      g.effects.push({type:'madara_half_impact',x:g.player.x,y:g.player.y,r:radius,t:0.55,ttl:0.55});triggerScreenShake(g,0.38,1.0);
    }
  }
  function updateMadaraMeteor(g,dt){
    if(!g||g.hero!=='madara'||!g.madaraCinematic)return;
    var c=g.madaraCinematic,prev=c.t;c.t=Math.min(c.duration,c.t+dt);
    if(!c.firstImpact&&c.t>=1.0){c.firstImpact=true;triggerScreenShake(g,0.42,0.9);g.effects.push({type:'madara_meteor_impact',x:g.player.x,y:g.player.y,r:720,t:0.7,ttl:0.7});}
    if(!c.secondImpact&&c.t>=2.65){c.secondImpact=true;triggerScreenShake(g,0.72,1.25);g.effects.push({type:'madara_meteor_impact',x:g.player.x,y:g.player.y,r:980,t:0.85,ttl:0.85});}
    if(!c.cracked&&c.t>=3.05){c.cracked=true;g.effects.push({type:'madara_meteor_crack',x:g.player.x,y:g.player.y,t:0.85,ttl:0.85});}
    if(!c.exploded&&c.t>=3.65){c.exploded=true;g.madaraMeteorFlash=0.42;g.screenFlash=0.42;g.screenFlashMax=0.42;triggerScreenShake(g,1.0,1.8);g.effects.push({type:'madara_meteor_impact',x:g.player.x,y:g.player.y,r:1450,t:1.25,ttl:1.25});}
    while(c.t+1e-8>=c.nextTick&&c.t<=c.duration+1e-8){
      c.ticks++;c.nextTick+=1;
      for(var i=g.enemies.length-1;i>=0;i--){if(dist(g.enemies[i],g.player)<=2600)damageEnemy(g,i,100,true);}
      for(var j=g.minions.length-1;j>=0;j--){if(dist(g.minions[j],g.player)<=2600){g.minions[j].hp=(g.minions[j].hp||100)-100;if(g.minions[j].hp<=0)g.minions.splice(j,1);}}
    }
    if(c.t>=c.duration-1e-6){c.t=c.duration;g.madaraLastCinematicTicks=c.ticks;g.madaraCinematic=null;g.madaraMiniLock=0;g.madaraSkillLock=0;}
  }
  function activateMadaraSusanoo(g){
    if(!g||g.hero!=='madara'||g.mode!=='play'||g.choosing||g.skillCd>0)return false;
    g.skillCd=CONFIG.MADARA_ULT_CD;g.skillCdMax=CONFIG.MADARA_ULT_CD;g.madaraSusanooT=CONFIG.MADARA_SUSANOO_DURATION;g.madaraMiniLock=0;g.madaraMiniImpact=0;
    g.effects.push({type:'madara_susanoo_on',x:g.player.x,y:g.player.y,t:0,ttl:0.9});setBanner(g,'完全体须佐能乎！无敌 10 秒',2,'skill');triggerScreenShake(g,0.45,0.9);return true;
  }

  /* ---------------- v3.7.3：宇智波佐助 小技能「火遁·豪火球」 ---------------- */

  function fireballRange(g) { return CONFIG.FIREBALL_RANGE * (g.skillRadMult || 1); }
  function fireballExplosionRadius(g) { return CONFIG.FIREBALL_EXPLOSION_RADIUS * (g.skillRadMult || 1); }

  // 释放「火遁·豪火球」：向指定方向发射一个大火球，碰到敌人后在落点爆炸，
  // 对圆形范围内的所有敌人造成 100 点伤害。aimDx/aimDy 为输入层给的拖动方向；
  // 不传时朝最近的敌人（没有敌人就朝下方）。
  function castFireball(g, aimDx, aimDy) {
    if (!g || g.mode !== 'play' || g.choosing) return false;
    if (g.hero !== 'sasuke') return false;
    if (g.fireballCd > 0) return false;
    var dx = Number(aimDx) || 0, dy = Number(aimDy) || 0;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (!(len > 0.001)) {
      var tgt = null, best = 1e9;
      for (var i = 0; i < g.enemies.length; i++) {
        var e = g.enemies[i];
        if (!isEnemyTargetable(e)) continue;
        var d = dist(e, g.player);
        if (d < best) { best = d; tgt = e; }
      }
      if (tgt) { dx = tgt.x - g.player.x; dy = tgt.y - g.player.y; }
      else { dx = 0; dy = 1; }
      len = Math.sqrt(dx * dx + dy * dy) || 1;
    }
    dx /= len; dy /= len;
    g.fireballCd = CONFIG.FIREBALL_CD * (g.skillCdMult || 1);
    g.projectiles.push({
      kind: 'fireball',
      x: g.player.x + dx * 30, y: g.player.y + dy * 30,
      vx: dx * CONFIG.FIREBALL_SPEED, vy: dy * CONFIG.FIREBALL_SPEED,
      radius: CONFIG.FIREBALL_RADIUS,
      traveled: 0, range: fireballRange(g),
      explosionRadius: fireballExplosionRadius(g),
      damage: CONFIG.FIREBALL_DAMAGE,
      t: 0, spin: Math.random() * 6.28
    });
    g.effects.push({ type: 'fire_breathe', x: g.player.x, y: g.player.y, dx: dx, dy: dy, t: 0.22, ttl: 0.22, color: '#ff9a3c' });
    if (g.fireballAim) { g.fireballAim.active = false; g.fireballAim.dx = 0; g.fireballAim.dy = 0; }
    return true;
  }

  // 火球爆炸：圆形范围（半径 explosionRadius）内的敌人各受到 damage 点伤害。
  function fireballExplode(g, x, y, radius, damage) {
    for (var i = g.enemies.length - 1; i >= 0; i--) {
      var e = g.enemies[i];
      if (dist(e, { x: x, y: y }) <= radius + e.radius) damageEnemy(g, i, damage);
      if (g.mode !== 'play') break;
    }
    for (var m = g.minions.length - 1; m >= 0; m--) {
      if (dist(g.minions[m], { x: x, y: y }) <= radius) g.minions.splice(m, 1);
    }
    g.effects.push({ type: 'fire_explosion', x: x, y: y, r: radius, t: 0.55, ttl: 0.55, color: '#ff8a2a' });
    g.lastFireball = { x: x, y: y, radius: radius, damage: damage };
  }

  function updateFireball(g, p, dt, i) {
    var oldX = p.x, oldY = p.y;
    var nx = oldX + p.vx * dt, ny = oldY + p.vy * dt;
    var sx = nx - oldX, sy = ny - oldY, l2 = sx * sx + sy * sy;
    var hit = null, hitT = 2;
    if (l2 > 0) {
      for (var ei = 0; ei < g.enemies.length; ei++) {
        var ee = g.enemies[ei];
        if (!isEnemyTargetable(ee)) continue;   // 隐身变色龙 / 遁地蜈蚣不会撞火球
        var t = ((ee.x - oldX) * sx + (ee.y - oldY) * sy) / l2;
        if (t < 0 || t > 1 || t >= hitT) continue;
        var qx = oldX + sx * t, qy = oldY + sy * t;
        if (Math.sqrt((ee.x - qx) * (ee.x - qx) + (ee.y - qy) * (ee.y - qy)) <= ee.radius + p.radius) {
          hit = ee; hitT = t;
        }
      }
    }
    if (hit) {
      var hx = oldX + sx * hitT, hy = oldY + sy * hitT;
      g.projectiles.splice(i, 1);
      fireballExplode(g, hx, hy, p.explosionRadius, p.damage);
      return;
    }
    p.x = nx; p.y = ny;
    p.traveled += Math.sqrt(p.vx * p.vx + p.vy * p.vy) * dt;
    if (p.traveled >= p.range) {
      g.projectiles.splice(i, 1);
      fireballExplode(g, p.x, p.y, p.explosionRadius, p.damage);
    }
  }

  /* ---------------- v3.7.3：漩涡鸣人 小技能「影分身之术」 ---------------- */

  // 释放影分身：生成 shadowCloneCount 个分身（初始 2 个，升级 +数量），
  // 属性 = 鸣人属性 × shadowCloneInherit（初始 50%，升级 +10%），只会普通攻击；
  // 敌人会优先锁定分身。再次释放会替换掉旧分身。
  function castShadowClones(g) {
    if (!g || g.mode !== 'play' || g.choosing) return false;
    if (g.hero !== 'naruto' || g.shadowCloneCd > 0) return false;
    g.shadowCloneCd = CONFIG.SHADOW_CLONE_CD * (g.skillCdMult || 1);
    spawnShadowClones(g);
    setBanner(g, '影分身之术！', 1.2, 'skill');
    return true;
  }

  function spawnShadowClones(g) {
    var inherit = shadowCloneInherit(g);
    var count = shadowCloneCount(g);
    g.shadowClones = [];
    for (var i = 0; i < count; i++) {
      var a = i / count * Math.PI * 2 + 0.4;
      g.shadowClones.push({
        id: g.cloneId++, x: g.player.x + Math.cos(a) * 46, y: g.player.y + Math.sin(a) * 46,
        hp: g.player.maxHp * CONFIG.SHADOW_CLONE_HP_RATIO * inherit,
        maxHp: g.player.maxHp * CONFIG.SHADOW_CLONE_HP_RATIO * inherit,
        dmg: (g.attackDmg || 30) * inherit,
        speed: CONFIG.SHADOW_CLONE_SPEED * inherit,
        range: CONFIG.SHADOW_CLONE_ATTACK_RANGE * inherit,
        attackCd: 0.3 + i * 0.15, t: Math.random() * 6.28, inherit: inherit, lifeT: 5.0
      });
    }
    g.effects.push({ type: 'clone_puff', x: g.player.x, y: g.player.y, t: 0.4, ttl: 0.4, color: '#f0a34b' });
  }

  // 升级之后，场上已有分身也要按新的数量与继承属性补强。
  function refreshShadowClones(g) {
    if (!g || g.hero !== 'naruto') return;
    if (!g.shadowClones || !g.shadowClones.length) return;
    var inherit = shadowCloneInherit(g);
    var want = shadowCloneCount(g);
    while (g.shadowClones.length < want) {
      var a = g.shadowClones.length / want * Math.PI * 2 + 0.4;
      g.shadowClones.push({
        id: g.cloneId++, x: g.player.x + Math.cos(a) * 46, y: g.player.y + Math.sin(a) * 46,
        hp: g.player.maxHp * CONFIG.SHADOW_CLONE_HP_RATIO * inherit,
        maxHp: g.player.maxHp * CONFIG.SHADOW_CLONE_HP_RATIO * inherit,
        dmg: (g.attackDmg || 30) * inherit,
        speed: CONFIG.SHADOW_CLONE_SPEED * inherit,
        range: CONFIG.SHADOW_CLONE_ATTACK_RANGE * inherit,
        attackCd: 0, t: Math.random() * 6.28, inherit: inherit
      });
    }
    for (var i = 0; i < g.shadowClones.length; i++) {
      var c = g.shadowClones[i];
      c.inherit = inherit;
      c.maxHp = g.player.maxHp * CONFIG.SHADOW_CLONE_HP_RATIO * inherit;
      c.hp = Math.min(c.hp, c.maxHp);
      c.dmg = (g.attackDmg || 30) * inherit;
      c.speed = CONFIG.SHADOW_CLONE_SPEED * inherit;
      c.range = CONFIG.SHADOW_CLONE_ATTACK_RANGE * inherit;
    }
  }

  function updateShadowClones(g, dt) {
    var clones = g.shadowClones || [];
    for (var i = clones.length - 1; i >= 0; i--) {
      var c = clones[i];
      c.lifeT = c.lifeT === undefined ? 5.0 : c.lifeT - dt;
      if (c.lifeT <= 0) { g.effects.push({ type: 'clone_puff', x: c.x, y: c.y, t: 0.3, ttl: 0.3, color: '#f0a34b' }); clones.splice(i, 1); continue; }
      var oldX = c.x, oldY = c.y;
      c.t += dt;
      c.attackCd = Math.max(0, c.attackCd - dt);
      // 找最近的敌人：有就追过去放一次普攻，没有就回到鸣人身边。
      var tgt = null, best = 1e9;
      for (var ei = 0; ei < g.enemies.length; ei++) {
        var e = g.enemies[ei];
        if (!isEnemyTargetable(e)) continue;
        var d = dist(e, c);
        if (d < best) { best = d; tgt = e; }
      }
      if (tgt) {
        var gap = best - tgt.radius - 26;
        if (gap > 4 && best > 0.001) {
          var tx = (tgt.x - c.x) / best, ty = (tgt.y - c.y) / best;
          c.x += tx * c.speed * dt; c.y += ty * c.speed * dt;
        }
        if (best - tgt.radius <= c.range && c.attackCd <= 0) {
          c.attackCd = CONFIG.SHADOW_CLONE_ATTACK_CD;
          g.effects.push({ type: 'rasengan', x: c.x, y: c.y, tx: tgt.x, ty: tgt.y,
            t: 0.2, ttl: 0.2, color: '#f7b267' });
          var idx = g.enemies.indexOf(tgt);
          if (idx >= 0) damageEnemy(g, idx, c.dmg);
          if (g.mode !== 'play') return;
        }
      } else {
        // 没敌人时跟在鸣人身边
        var fdx = g.player.x - c.x, fdy = g.player.y - c.y;
        var fd = Math.sqrt(fdx * fdx + fdy * fdy);
        if (fd > CONFIG.SHADOW_CLONE_FOLLOW_DIST) {
          c.x += fdx / fd * c.speed * dt; c.y += fdy / fd * c.speed * dt;
        }
      }
      var mdx = c.x - oldX, mdy = c.y - oldY;
      c.moving = (mdx * mdx + mdy * mdy) > 0.04;
      if (c.moving) { var ml = Math.sqrt(mdx * mdx + mdy * mdy); c.facingX = mdx / ml; c.facingY = mdy / ml; }
    }
  }
  // 敌人优先锁定分身：返回离敌人最近的分身（没有则返回 null）。
  function nearestClone(g, e) {
    var clones = g.shadowClones || [];
    var found = null, best = 1e9;
    for (var i = 0; i < clones.length; i++) {
      var d = dist(clones[i], e);
      if (d < best) { best = d; found = clones[i]; }
    }
    return found;
  }

  // 分身受伤：先扣分身的血，不死就结束；打掉了才轮到鸣人。
  function hurtClone(g, c, dmg) {
    c.hp -= dmg;
    if (c.hp <= 0) {
      var idx = g.shadowClones.indexOf(c);
      if (idx >= 0) g.shadowClones.splice(idx, 1);
      g.effects.push({ type: 'clone_puff', x: c.x, y: c.y, t: 0.3, ttl: 0.3, color: '#f0a34b' });
    }
  }

  // 大螺旋丸爆炸
  function bigRasenganExplode(g, x, y, radius, dmg) {
    for (var i = g.enemies.length - 1; i >= 0; i--) {
      if (dist(g.enemies[i], { x: x, y: y }) < radius + g.enemies[i].radius) {
        damageEnemy(g, i, dmg);
      }
    }
    for (var m = g.minions.length - 1; m >= 0; m--) {
      if (dist(g.minions[m], { x: x, y: y }) < radius) g.minions.splice(m, 1);
    }
    g.effects.push({ type: 'big_boom', x: x, y: y, r: radius, t: 0.5, ttl: 0.5, color: '#8fd8ff' });
  }

  // 春野樱奥义「怪力·认真一拳」：在蓄力结束的瞬间结算整条路径。
  // 冲击波是从玩家出发点沿锁定方向的一条有限宽走廊：
  //   1) 路径上最先碰到的目标（沿方向投影最小）承受全额巨额伤害；
  //   2) 位于该目标身后的其他路径目标承受全额 × 80% 的溅射伤害；
  //   3) 路径外的目标、首个目标前方/身侧的目标不受影响。
  // 只结算一次，使用命中前的目标快照，因此地狱犬本次被击杀后分裂出的子犬不会被同一拳二次命中。
  function executeSakuraUlt(g, s) {
    var ox = g.player.x, oy = g.player.y;
    var dx = s.dirX, dy = s.dirY;
    var hw = s.halfWidth, range = s.range;
    var candidates = [];
    var primary = null;
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (isCentipedeUnderground(e)) continue;   // 遁地/红圈预警的无敌状态不参与“首个命中”
      var ex = e.x - ox, ey = e.y - oy;
      var along = ex * dx + ey * dy;
      if (along < -e.radius || along > range + e.radius) continue;
      var at = clamp(along, 0, range);
      var lateral = Math.sqrt((ex - dx * at) * (ex - dx * at) + (ey - dy * at) * (ey - dy * at));
      if (lateral > hw + e.radius) continue;
      var c = { id: e.id, along: along, x: e.x, y: e.y };
      candidates.push(c);
      if (!primary || along < primary.along) primary = c;
    }
    // 先固定“首个命中”和其身后的溅射名单，避免目标死亡/分裂改变结算顺序。
    var splash = [];
    if (primary) {
      for (var c1 = 0; c1 < candidates.length; c1++) {
        if (candidates[c1].id !== primary.id && candidates[c1].along > primary.along + 0.001) splash.push(candidates[c1]);
      }
    }
    var primaryDamage = s.damage;
    var splashDamage = s.damage * CONFIG.SAKURA_ULT_SPLASH;
    var primaryHit = false;
    if (primary) {
      var pIdx = enemyIndexById(g, primary.id);
      if (pIdx >= 0) primaryHit = damageEnemy(g, pIdx, primaryDamage);
    }
    if (g.mode === 'play') {
      for (var c2 = 0; c2 < splash.length; c2++) {
        var sIdx = enemyIndexById(g, splash[c2].id);
        if (sIdx >= 0) damageEnemy(g, sIdx, splashDamage);
        if (g.mode !== 'play') break;
      }
    }
    // 畜生道的小怪（minions）也在走廊内被冲击波清掉。
    for (var m = g.minions.length - 1; m >= 0; m--) {
      var mm = g.minions[m];
      var mx = mm.x - ox, my = mm.y - oy;
      var mal = mx * dx + my * dy;
      if (mal < -mm.radius || mal > range + mm.radius) continue;
      var mat = clamp(mal, 0, range);
      var mlat = Math.sqrt((mx - dx * mat) * (mx - dx * mat) + (my - dy * mat) * (my - dy * mat));
      if (mlat <= hw + mm.radius) g.minions.splice(m, 1);
    }

    g.lastSakuraUlt = {
      originX: ox, originY: oy, dirX: dx, dirY: dy, range: range, halfWidth: hw,
      primaryId: primary ? primary.id : null, primaryHit: primaryHit,
      primaryDamage: primaryDamage, splashDamage: splashDamage,
      splashIds: splash.map(function (v) { return v.id; }),
      hitX: primary ? primary.x : ox + dx * Math.min(260, range),
      hitY: primary ? primary.y : oy + dy * Math.min(260, range)
    };
    g.effects.push({
      type: 'sakura_shockwave', x: ox, y: oy, dx: dx, dy: dy, len: range, halfWidth: hw,
      primaryId: primary ? primary.id : null, t: 0.72, ttl: 0.72, color: '#ff9ec4'
    });
    if (primary) {
      g.effects.push({
        type: 'sakura_ult_impact', x: primary.x, y: primary.y, r: Math.max(96, hw * 1.55),
        t: 0.58, ttl: 0.58, color: '#ffd1e2'
      });
    }
    g.effects.push({ type: 'sakura_speedlines', x: ox, y: oy, dx: dx, dy: dy, t: 0.26, ttl: 0.26, color: '#ffffff' });
    triggerScreenShake(g, 0.42, 1.15);
    g.screenFlash = 0.24; g.screenFlashMax = 0.24;
    g.skillFlash = 0.35;
    setBanner(g, '怪力·认真一拳！', 1.6, 'skill');
  }

  function enemyIndexById(g, id) {
    for (var i = 0; i < g.enemies.length; i++) if (g.enemies[i].id === id) return i;
    return -1;
  }

  function updateSakuraUlt(g, dt) {
    var s = g.sakuraUlt;
    if (!s) return;
    s.t += dt;
    if (s.phase === 'charge') {
      if (s.t >= s.chargeDuration) {
        // 蓄力到点 → 出拳并一次性结算冲击波。
        s.phase = 'release';
        s.t = 0;
        s.hit = true;
        executeSakuraUlt(g, s);
      }
    } else if (s.phase === 'release' && s.t >= s.releaseDuration) {
      g.sakuraUlt = null;
    }
  }

  // 每帧更新弹道（大螺旋丸）
  function updateProjectiles(g, dt) {
    for (var i = g.projectiles.length - 1; i >= 0; i--) {
      var p = g.projectiles[i];
      p.t = (p.t || 0) + dt;
      if (p.kind === 'fireball') {
        updateFireball(g, p, dt, i);
        continue;
      }
      if (p.kind === 'big_rasengan') {
        if (p.phase === 'fly') {
          // 飞向目标点
          var dx = p.tx - p.x, dy = p.ty - p.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          var spd = 620;
          if (d <= spd * dt || d < 1) {
            p.x = p.tx; p.y = p.ty;
            p.phase = 'spin';
            p.t = 0;
          } else {
            p.x += dx / d * spd * dt;
            p.y += dy / d * spd * dt;
          }
        } else if (p.phase === 'spin') {
          // 落地旋转 0.6 秒，期间逐渐变大 50%（0.45R -> 0.675R）
          p.spin += dt;
          var k = Math.min(1, p.t / 0.6);
          p.radius = p.baseRadius !== undefined ? p.baseRadius * (1 + 0.5 * k) : p.radius * (1 + 0.5 * k);
          if (p.baseRadius === undefined) p.baseRadius = p.radius / (1 + 0.5 * k);
        }
        if (p.phase === 'spin' && p.t >= 0.6) {
          // 变大 50% 后爆炸
          bigRasenganExplode(g, p.x, p.y, (p.blastRadius || p.radius) * (1 + 0.5 * Math.min(1, p.t / 0.6)) * 1.6, p.damage);
          g.projectiles.splice(i, 1);
        }
      } else if (p.kind === 'sakura_kunai') {
        // 直线飞行的苦无：只命中沿途第一个敌人；不吃蓄力，不触发范围伤害。
        var oldX = p.x, oldY = p.y;
        var nx = oldX + p.vx * dt, ny = oldY + p.vy * dt;
        var sx = nx - oldX, sy = ny - oldY, l2 = sx * sx + sy * sy;
        var hc = null, ht = 2;
        if (l2 > 0) {
          for (var ei = 0; ei < g.enemies.length; ei++) {
            var ee = g.enemies[ei];
            if (!isEnemyTargetable(ee)) continue;   // 苦无不会命中隐身/遁地中的目标
            if (p.targetId !== undefined && ee.id !== p.targetId) continue;
            var t = ((ee.x - oldX) * sx + (ee.y - oldY) * sy) / l2;
            if (t < 0 || t > 1 || t >= ht) continue;
            var qx = oldX + sx * t, qy = oldY + sy * t;
            if (Math.sqrt((ee.x - qx) * (ee.x - qx) + (ee.y - qy) * (ee.y - qy)) <= ee.radius + 9) {
              hc = ee; ht = t;
            }
          }
        }
        if (hc) {
          var hi = g.enemies.indexOf(hc);
          if (hi >= 0) {
            damageEnemy(g, hi, p.damage);
          }
          g.projectiles.splice(i, 1);
          continue;
        }
        p.x = nx; p.y = ny;
        p.traveled += Math.sqrt(p.vx * p.vx + p.vy * p.vy) * dt;
        if (p.traveled >= p.range) g.projectiles.splice(i, 1);
      } else if (p.kind === 'crab_shot') {
        // 螃蟹的远程弹道：命中玩家（有影分身时优先命中分身）后消失。
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.traveled += Math.sqrt(p.vx * p.vx + p.vy * p.vy) * dt;
        var clone = nearestClone(g, p);
        if (clone && dist(p, clone) <= p.radius + 26) {
          hurtClone(g, clone, p.damage);
          g.projectiles.splice(i, 1);
          continue;
        }
        if (!clone && dist(p, g.player) <= p.radius + CONFIG.PLAYER_RADIUS) {
          hurtPlayer(g, p.damage, p.ownerName || '敌方远程攻击');
          g.projectiles.splice(i, 1);
          continue;
        }
        if (p.traveled >= p.range) g.projectiles.splice(i, 1);
      }
    }
  }

  function spawnKirinBolts(g, k) {
    for (var i = 0; i < 6; i++) {
      var a = Math.random() * Math.PI * 2;
      var rr = Math.sqrt(Math.random()) * k.radius * 0.92;
      var tx = k.x + Math.cos(a) * rr, ty = k.y + Math.sin(a) * rr;
      g.effects.push({
        type: 'kirin_bolt', x: tx + (Math.random() - 0.5) * 120, y: ty - 260 - Math.random() * 200,
        tx: tx, ty: ty, t: 0.32, ttl: 0.32, seed: Math.random() * 1000, color: '#bcefff'
      });
    }
  }

  function kirinTick(g, k) {
    for (var i = g.enemies.length - 1; i >= 0; i--) {
      var e = g.enemies[i];
      if (dist(e, { x: k.x, y: k.y }) < k.radius + e.radius) {
        var hitOk = damageEnemy(g, i, k.perTick);
        // 实际受伤且仍存活的目标获得 2 秒麻痹；熊猫免疫控制，后续落雷会刷新计时。
        if (hitOk && e.hp > 0 && !(e.summon === 4 && !e.boss)) e.paralyzeT = CONFIG.KIRIN_PARALYZE;
        if (g.mode !== 'play') break;
      }
    }
    for (var m = g.minions.length - 1; m >= 0; m--) {
      if (dist(g.minions[m], { x: k.x, y: k.y }) < k.radius) g.minions.splice(m, 1);
    }
  }

  function updateKirin(g, dt) {
    var k = g.kirin;
    if (!k) return;
    k.age += dt;
    while (g.mode === 'play' && k.ticksDone < k.ticksTotal && k.age >= k.nextTick) {
      k.ticksDone++;
      k.nextTick += k.tickInterval;
      spawnKirinBolts(g, k);
      kirinTick(g, k);
    }
    if (g.mode !== 'play' || k.age >= k.endAge) g.kirin = null;
  }

  function dropMinion(g, parent) {
    if (g.minions.length >= 22) return;
    var a = Math.random() * Math.PI * 2, r = 45 + Math.random() * 30;
    g.minions.push({
      x: parent.x + Math.cos(a) * r,
      y: parent.y + Math.sin(a) * r,
      radius: 16, speed: 110, attackCd: 1.0, hp: 1
    });
  }

  function damageEnemy(g, i, dmg, bypassReduction) {
    var e = g.enemies[i];
    if (!e) return false;
    // 蜈蚣遁地/红圈预警期间无敌：任何来源伤害均无效。
    if (isCentipedeUnderground(e)) return false;
    // 防御/减伤：熊猫与犀牛 30%，蜈蚣 50%（防御较高）；犀牛冲刺的百分比伤害绕过减伤。
    if (!bypassReduction && !e.boss) {
      if (e.summon === 4) dmg *= CONFIG.PANDA_DAMAGE_TAKEN;
      else if (e.summon === 5) dmg *= CONFIG.RHINO_DAMAGE_TAKEN;
      else if (e.summon === 3) dmg *= CONFIG.CENTIPEDE_DAMAGE_TAKEN;
    }
    e.hp -= dmg;
    if (e.hp > 0) return true;
    // 死亡
    g.enemies.splice(i, 1);
    g.killCount++;
    if (e.boss) {
      dropOrbs(g, e.x, e.y, 14);
    } else {
      dropOrbs(g, e.x, e.y, 3 + (Math.random() < 0.4 ? 2 : 0));
    }
    if (e.boss) {
      g.painKilled++;
      if (e.kind === 4) {           // 畜生道
        g.animalDefeated = true;
        g.devaCountdown = CONFIG.DEVA_DELAY;
        setBanner(g, '畜生道已击败！天道佩恩将在 60 秒后登场', 4, 'good');
      } else if (e.kind === 5) {    // 天道
        g.victory = true;
        g.mode = 'win';
        g.devaCountdown = -1;
      } else {
        setBanner(g, '击败 ' + e.name + '！', 2.5, 'good');
      }
      g.intermission = CONFIG.INTERMISSION;
      if (e.kind !== 5) g.nextPainAt = Math.max(g.nextPainAt, g.time + CONFIG.INTERMISSION);
    }
    // 地狱犬死亡后分裂（最多两次：本体→子犬→孙犬）。
    if (!e.boss && e.summon === 0) splitHellhound(g, e);
    return true;
  }

  /* ---------------- 每帧更新 ---------------- */

  function update(g, dt) {
    if (dt > 0.1) dt = 0.1;   // 切后台回来时避免跳帧
    if (g.mode !== 'play') { g.kirin = null; g.sakuraUlt = null; g.ultBg = null; g.shadowClones = []; decay(g, dt); return; }
    // 升级三选一界面打开时冻结世界（不能动、不会挨打）
    if (g.choosing) { return; }

    g.time += dt;
    g.attackCd = Math.max(0, g.attackCd - dt);
    g.skillCd = Math.max(0, g.skillCd - dt);
    g.sakuraJumpCd = Math.max(0, (g.sakuraJumpCd || 0) - dt);
    g.fireballCd = Math.max(0, (g.fireballCd || 0) - dt);
    g.shadowCloneCd = Math.max(0, (g.shadowCloneCd || 0) - dt);
    g.madaraMiniCd = Math.max(0, (g.madaraMiniCd || 0) - dt);
    g.madaraSkillLock = Math.max(0, (g.madaraSkillLock || 0) - dt);
    if (g.madaraSusanooT > 0) g.madaraSusanooT = Math.max(0, g.madaraSusanooT - dt);
    g.madaraAttackAnim = Math.max(0, (g.madaraAttackAnim || 0) - dt);
    g.madaraNormalAttackAnim = Math.max(0, (g.madaraNormalAttackAnim || 0) - dt);
    g.skillFlash = Math.max(0, g.skillFlash - dt);
    g.hitFlash = Math.max(0, g.hitFlash - dt);
    g.screenShake = Math.max(0, (g.screenShake || 0) - dt);
    g.screenFlash = Math.max(0, (g.screenFlash || 0) - dt);
    // 斑天碍震星爆炸白闪必须随时间衰减，避免奥义结束后残留白屏。
    g.madaraMeteorFlash = Math.max(0, (g.madaraMeteorFlash || 0) - dt);
    g.intermission = Math.max(0, g.intermission - dt);
    if (g.banner.t > 0) g.banner.t = Math.max(0, g.banner.t - dt);
    // 奥义全屏演出 + 三下震屏节奏（先于其它逻辑推进，保证第一下立刻生效）
    updateUltFx(g, dt);
    updateUltShake(g, dt);

    updatePlayer(g, dt);
    if (g.mode !== 'play') return;
    updateBloodPacks(g, dt);
    updateMadaraMini(g, dt);
    updateMadaraMeteor(g, dt);
    if (g.mode !== 'play') return;
    if (g.madaraCinematic) { updateEffects(g, dt); return; }
    updateAutoAttack(g, dt);
    if (g.mode !== 'play') return;
    updateProjectiles(g, dt);
    if (g.mode !== 'play') return;
    updateKirin(g, dt);
    if (g.mode !== 'play') return;
    updateShadowClones(g, dt);
    if (g.mode !== 'play') return;
    updateOrbs(g, dt);
    // 升级选择一出现就冻结世界，避免同一帧后续敌人继续造成伤害。
    if (g.choosing) return;
    updateSpawning(g, dt);
    updatePainSchedule(g, dt);
    updateEnemies(g, dt);
    if (g.mode !== 'play') return;
    updateRhinos(g, dt);
    if (g.mode !== 'play') return;
    updateMinions(g, dt);
    if (g.mode !== 'play') return;
    updateEffects(g, dt);
  }

  function updatePlayer(g, dt) {
    var p = g.player;
    if (g.hero === 'sakura' && g.sakuraUlt) {
      updateSakuraUlt(g, dt);
      if (g.mode !== 'play') return;
      return;   // 认真一拳蓄力/出拳期间：站定不动，也不普攻、不继续自动蓄力
    }
    if (g.hero === 'sakura' && g.sakuraDash) {
      updateSakuraDash(g, dt);
      if (g.mode !== 'play') return;
      return;   // 冲刺期间不做普通移动/蓄力/奥义
    }
    if (g.hero === 'madara' && g.madaraMiniLock > 0) {
      g.madaraMiniLock = Math.max(0, g.madaraMiniLock - dt);
      g.input = { x: 0, y: 0 };
      return; // 半身须佐举臂至砸地结束前玩家完全定身，停止跑步姿态
    }
    var move = g.input || { x: 0, y: 0 };
    var len = Math.sqrt(move.x * move.x + move.y * move.y);
    if (len > 0.01) {
      g.facingX = move.x; g.facingY = move.y;
      if (g.hero === 'madara') { g.madaraFacingX = move.x; g.madaraFacingY = move.y; }
      var k = len > 1 ? 1 / len : 1;
      var spd = CONFIG.PLAYER_SPEED * (g.moveMult || 1);
      if (g.hero === 'madara' && g.madaraSusanooT > 0) spd *= 0.5;
      p.x += move.x * k * spd * dt;
      p.y += move.y * k * spd * dt;
    }
    if (g.hero === 'sakura') {
      updateSakuraChargeAndAttack(g, dt);
      if (g.mode !== 'play') return;
    }
    // 奥义不再自动释放：由入口在点击奥义按钮或拖动松手时手动调用 playerSkill。
  }

  // 自动攻击：冷却好了就打范围内最近的敌人
  function updateAutoAttack(g, dt) {
    if (g.hero === 'sakura') return;   // 春野樱改由蓄力/苦无/拳逻辑处理
    if (g.hero === 'madara' && g.madaraSkillLock > 0) return;
    if (g.attackCd > 0) return;
    var fullMadara=g.hero==='madara'&&g.madaraSusanooT>0;
    var range = g.hero==='madara'?(fullMadara?285:190):g.attackRange;
    var has = false;
    var fx=fullMadara?(g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05?g.input.x:(g.madaraFacingX||1)):0;
    var fy=fullMadara?(g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05?g.input.y:(g.madaraFacingY||0)):0;
    var fl=Math.sqrt(fx*fx+fy*fy)||1;fx/=fl;fy/=fl;
    for (var i = 0; i < g.enemies.length; i++) {
      var target=g.enemies[i]; if (!isEnemyTargetable(target)) continue;
      var tx=target.x-g.player.x,ty=target.y-g.player.y,td=Math.sqrt(tx*tx+ty*ty);
      if (td-target.radius > range) continue;
      // 普通形态自动索敌不看面朝方向；只有完全体攻击保留朝向判定。
      if(fullMadara&&td>0.001&&(tx*fx+ty*fy)/td<0.342)continue;
      has=true;break;
    }
    if (!has) return;
    playerAttack(g);
  }

  function updateSpawning(g, dt) {
    g.spawnInterval = spawnIntervalAt(g.time);
    g.spawnTimer -= dt;
    if (g.spawnTimer <= 0) {
      g.spawnTimer += g.spawnInterval;
      if (g.spawnTimer < 0) g.spawnTimer = g.spawnInterval;
      // 第一分钟每次 1 只，之后每分钟多 1 只，上限 3 只
      var burst = 1 + Math.min(2, Math.floor(g.time / 75));
      // 喘息期间不刷怪
      if (g.intermission <= 0 && alivePains(g) < 2) {
        for (var i = 0; i < burst && g.enemies.length < CONFIG.MAX_ENEMIES; i++) spawnEnemy(g);
      }
    }
  }

  function updatePainSchedule(g, dt) {
    // 每分钟一名佩恩：人间道 → 修罗道 → 地狱道 → 饿鬼道 → 畜生道
    if (g.painIndex < 5) {
      if (g.time >= g.nextPainAt && g.intermission <= 0 && alivePains(g) === 0) {
        spawnPain(g, g.painIndex);
        g.painIndex++;
        g.nextPainAt = CONFIG.PAIN_FIRST + CONFIG.PAIN_INTERVAL * g.painIndex;
      }
    } else if (g.animalDefeated && !g.devaSpawned) {
      // 天道佩恩倒计时
      if (g.devaCountdown > 0) {
        var before = Math.ceil(g.devaCountdown);
        g.devaCountdown = Math.max(0, g.devaCountdown - dt);
        if (g.devaCountdown <= 0) {
          g.devaCountdown = 0;
          if (alivePains(g) === 0 && g.intermission <= 0) {
            g.devaSpawned = true;
            spawnPain(g, 5);
          }
        }
      } else if (g.devaCountdown === 0 && !g.devaSpawned) {
        if (alivePains(g) === 0 && g.intermission <= 0) {
          g.devaSpawned = true;
          spawnPain(g, 5);
        }
      }
    }
  }

  // ---------- 九种新通灵兽的专属行为 ----------

  function spawnCrabShot(g, e) {
    // 敌人优先锁定分身：有影分身就朝最近的分身射，没有才朝鸣人。
    var clone = nearestClone(g, e);
    var aim = clone || g.player;
    var dx = aim.x - e.x, dy = aim.y - e.y;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.001) return;
    var collisionDmg = e.dmg !== undefined ? e.dmg : SUMMONS[8].dmg;
    g.projectiles.push({
      kind: 'crab_shot', x: e.x, y: e.y,
      vx: dx / len * CONFIG.CRAB_SHOT_SPEED, vy: dy / len * CONFIG.CRAB_SHOT_SPEED,
      traveled: 0, range: CONFIG.CRAB_SHOT_RANGE, radius: CONFIG.CRAB_SHOT_RADIUS,
      damage: collisionDmg * CONFIG.CRAB_SHOT_DAMAGE_MULT, ownerName: '通灵兽螃蟹', t: 0, color: e.color || '#b07a5a'
    });
  }

  // 变色龙随机切换隐身/现身；隐身时不能被普攻锁定，但仍会被范围技能命中。
  function updateChameleonStealth(e, dt) {
    if (e.boss || e.summon !== 1) return;
    if (e.stealthT === undefined) {
      e.stealthT = randRange(CONFIG.CHAMELEON_STEALTH_VISIBLE_MIN, CONFIG.CHAMELEON_STEALTH_VISIBLE_MAX);
    }
    e.stealthT -= dt;
    if (e.stealthT <= 0) {
      e.stealthed = !e.stealthed;
      e.stealthT = e.stealthed
        ? randRange(CONFIG.CHAMELEON_STEALTH_INVISIBLE_MIN, CONFIG.CHAMELEON_STEALTH_INVISIBLE_MAX)
        : randRange(CONFIG.CHAMELEON_STEALTH_VISIBLE_MIN, CONFIG.CHAMELEON_STEALTH_VISIBLE_MAX);
    }
  }

  // 蜈蚣：地表 → 随机遁地（无敌、移向玩家）→ 红圈预警 2 秒（仍无敌）→ 钻出。
  // 返回 true 表示本帧跳过普通追击和接触伤害。
  function updateCentipede(g, e, dt) {
    var state = e.burrowState || 0;
    if (state === 1) {
      e.burrowT = (e.burrowT || 0) - dt;
      var dx = g.player.x - e.x, dy = g.player.y - e.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1) {
        var spd = (e.speed || 0) * 1.35;
        e.x += dx / d * spd * dt;
        e.y += dy / d * spd * dt;
      }
      if (e.burrowT <= 0) {
        e.burrowState = 2;
        e.burrowT = CONFIG.CENTIPEDE_WARNING_TIME;
      }
      return true;
    }
    if (state === 2) {
      e.burrowT = (e.burrowT || 0) - dt;
      if (e.burrowT <= 0) {
        // 红圈圆心固定为预警位置；只有玩家中心仍在圈内才受到 20 点伤害。
        // 破土瞬间震屏一次（即使玩家在圈外也触发；伤害仍只对圈内玩家生效）。
        triggerScreenShake(g, 0.30, 0.65);
        if (dist(g.player, e) <= CONFIG.CENTIPEDE_BURROW_RADIUS) {
          hurtPlayer(g, CONFIG.CENTIPEDE_EMERGE_DAMAGE, '蜈蚣');
        }
        e.burrowState = 0;
        e.burrowT = 0;
        e.burrowCd = randRange(CONFIG.CENTIPEDE_BURROW_NEXT_MIN, CONFIG.CENTIPEDE_BURROW_NEXT_MAX);
        g.effects.push({
          type: 'centipede_emerge', x: e.x, y: e.y, r: CONFIG.CENTIPEDE_BURROW_RADIUS,
          t: 0.35, ttl: 0.35, color: '#e07b2a'
        });
      }
      return true;
    }
    if (e.burrowCd === undefined) {
      e.burrowCd = randRange(CONFIG.CENTIPEDE_BURROW_FIRST_MIN, CONFIG.CENTIPEDE_BURROW_FIRST_MAX);
    }
    e.burrowCd -= dt;
    if (e.burrowCd <= 0) {
      e.burrowState = 1;
      e.burrowT = CONFIG.CENTIPEDE_BURROW_TIME;
      return true;
    }
    return false;
  }

  // 地狱犬死亡分裂：三只子犬的当前/最大生命、攻击、移速、体型各减半；最多两次。
  function splitHellhound(g, parent) {
    var depth = parent.splitDepth || 0;
    if (depth >= CONFIG.HELLHOUND_MAX_SPLIT_DEPTH) return;
    var mult = CONFIG.HELLHOUND_SPLIT_STAT_MULT;
    var baseMax = parent.maxHp !== undefined ? parent.maxHp : (parent.hp || 1);
    var childHp = baseMax * mult;
    var parentRadius = parent.radius || 22;
    var offset = parentRadius * 0.7 + 8;
    var baseAngle = Math.random() * Math.PI * 2;
    for (var k = 0; k < CONFIG.HELLHOUND_SPLIT_COUNT; k++) {
      var a = baseAngle + k / CONFIG.HELLHOUND_SPLIT_COUNT * Math.PI * 2;
      makeSummonEnemy(g, 0, parent.x + Math.cos(a) * offset, parent.y + Math.sin(a) * offset, {
        hp: childHp, maxHp: childHp,
        dmg: (parent.dmg || 0) * mult,
        speed: (parent.speed || 0) * mult,
        radius: Math.max(10, parentRadius * mult),
        splitDepth: depth + 1,
        attackCd: 0.5
      });
    }
    g.effects.push({ type: 'hellhound_split', x: parent.x, y: parent.y, t: 0.35, ttl: 0.35, color: '#d86a55' });
  }

  // 熊猫每 30 秒召唤一只新的满属性熊猫（每只新熊猫也独立计时）。
  function updatePandaSummon(g, e, dt) {
    if (e.boss || e.summon !== 4) return;
    if (e.pandaSummonCd === undefined) e.pandaSummonCd = CONFIG.PANDA_SUMMON_INTERVAL;
    e.pandaSummonCd -= dt;
    if (e.pandaSummonCd <= 0) {
      e.pandaSummonCd = CONFIG.PANDA_SUMMON_INTERVAL;
      // 沿用全局 55 只上限，避免无限召唤把游戏拖垮。
      if (g.enemies.length < CONFIG.MAX_ENEMIES) {
        var a = Math.random() * Math.PI * 2, r = 55 + Math.random() * 30;
        makeSummonEnemy(g, 4, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
        g.effects.push({ type: 'panda_summon', x: e.x, y: e.y, t: 0.35, ttl: 0.35, color: '#f4f0e6' });
      }
    }
  }

  // 螃蟹周期性向玩家发射普通攻击弹道。
  function updateCrabShot(g, e, dt, d) {
    if (e.boss || e.summon !== 8) return;
    if (e.crabShotCd === undefined) e.crabShotCd = 1.2;
    e.crabShotCd -= dt;
    if (e.crabShotCd <= 0 && d <= CONFIG.CRAB_SHOT_RANGE) {
      e.crabShotCd = CONFIG.CRAB_SHOT_CD;
      spawnCrabShot(g, e);
    }
  }

  function rhinoBeginLock(g, e) {
    var p = randomOffscreenPoint(g);
    e.x = p.x; e.y = p.y;
    e.rhinoState = 'lock';
    e.rhinoT = CONFIG.RHINO_LOCK_TIME;
    e.rhinoDirX = 0; e.rhinoDirY = 0;
    e.rhinoChargeRemaining = 0;
    e.rhinoChargeHit = {};
    e.rhinoHitPlayer = false;
    if (g.shadowClones) for (var ci = 0; ci < g.shadowClones.length; ci++) g.shadowClones[ci].rhinoHit = false;
  }

  function rhinoFinishCharge(e) {
    if (e && e.rhinoCloneHit) e.rhinoCloneHit = {};
    // 冲刺结束或被打断后不再离场：留在原地，转为普通近战追击。
    e.rhinoState = 'spent';
    e.rhinoChargeRemaining = 0;
    e.rhinoChargeHit = {};
    e.rhinoHitPlayer = false;
    e.attackCd = 1.0;   // 短暂接触冷却，避免冲撞结算后同一瞬间再吃到接触伤害
  }

  function rhinoInterrupt(g, e) {
    // 冲刺被麒麟麻痹等控制打断：取消本次冲刺，留在当前位置；控制结束后恢复普通近战。
    rhinoFinishCharge(e);
  }

  function segmentCircleHit(ax, ay, bx, by, cx, cy, rr) {
    var sx = bx - ax, sy = by - ay, l2 = sx * sx + sy * sy;
    var t = l2 > 0 ? ((cx - ax) * sx + (cy - ay) * sy) / l2 : 0;
    t = clamp(t, 0, 1);
    var dx = cx - (ax + sx * t), dy = cy - (ay + sy * t);
    return dx * dx + dy * dy <= rr * rr;
  }

  // 犀牛在玩家视野外锁定 2 秒 → 冻结方向等待 0.75 秒 → 沿锁定方向冲刺。
  // 冲刺对路径上的玩家和所有非 Boss 怪物（不含自己）造成最大生命 50% 的伤害。
  function updateRhino(g, e, dt) {
    if (e.rhinoState === undefined) {
      e.rhinoState = 'lock'; e.rhinoT = CONFIG.RHINO_LOCK_TIME;
      e.rhinoDirX = 0; e.rhinoDirY = 0;
      e.rhinoChargeRemaining = 0; e.rhinoLockDistance = 0; e.rhinoChargeHit = {}; e.rhinoHitPlayer = false;
    }
    if (e.rhinoState === 'spent') return;
    if (e.rhinoState === 'lock') {
      if (e.rhinoT === undefined) e.rhinoT = CONFIG.RHINO_LOCK_TIME;
      e.rhinoT -= dt;
      // 敌人优先锁定分身：有影分身就锁最近的分身，没有才锁鸣人。
      var rTarget = nearestClone(g, e) || g.player;
      var ldx = rTarget.x - e.x, ldy = rTarget.y - e.y;
      var llen = Math.sqrt(ldx * ldx + ldy * ldy) || 1;
      e.rhinoDirX = ldx / llen; e.rhinoDirY = ldy / llen;   // 持续锁定：方向每帧跟随目标
      if (e.rhinoT <= 0.000001) {
        e.rhinoState = 'wait';
        e.rhinoT = CONFIG.RHINO_WAIT_TIME;                  // 方向冻结
        e.rhinoLockDistance = dist(e, rTarget);             // 锁定落点：冲刺到目标锁定时的位置即停，留在场内
      }
      return;
    }
    if (e.rhinoState === 'wait') {
      if (e.rhinoT === undefined) e.rhinoT = CONFIG.RHINO_WAIT_TIME;
      e.rhinoT -= dt;
      if (e.rhinoT <= 0.000001) {
        e.rhinoState = 'charge';
        e.rhinoChargeRemaining = e.rhinoLockDistance !== undefined ? e.rhinoLockDistance : dist(e, g.player);
        e.rhinoChargeHit = {};
        e.rhinoHitPlayer = false;
        if (g.shadowClones) for (var cj = 0; cj < g.shadowClones.length; cj++) g.shadowClones[cj].rhinoHit = false;
        // 犀牛开始冲撞时震屏一次（只在 wait→charge 转变处触发，冲刺途中不重复）。
        triggerScreenShake(g, 0.36, 0.78);
      }
      return;
    }
    if (e.rhinoState !== 'charge') { e.rhinoState = 'lock'; e.rhinoT = CONFIG.RHINO_LOCK_TIME; return; }
    if (!e.rhinoChargeHit) e.rhinoChargeHit = {};
    var step = Math.min(CONFIG.RHINO_CHARGE_SPEED * dt, e.rhinoChargeRemaining || 0);
    var ox = e.x, oy = e.y;
    var nx = ox + e.rhinoDirX * step, ny = oy + e.rhinoDirY * step;
    if (!e.rhinoHitPlayer && segmentCircleHit(ox, oy, nx, ny, g.player.x, g.player.y, e.radius + CONFIG.PLAYER_RADIUS)) {
      e.rhinoHitPlayer = true;
      hurtPlayer(g, g.player.maxHp * CONFIG.RHINO_CHARGE_PERCENT, '犀牛');
      if (g.mode !== 'play') {
        e.x = nx; e.y = ny;
        e.rhinoChargeRemaining = Math.max(0, (e.rhinoChargeRemaining || 0) - step);
        return;
      }
    }
    // 敌人优先锁定分身：路径上扫到分身先打分身（每个分身本次冲刺只吃一次）。
    var rclones = g.shadowClones || [];
    for (var rc = 0; rc < rclones.length; rc++) {
      var rcn = rclones[rc];
      if (!rcn || rcn.rhinoHit) continue;
      if (segmentCircleHit(ox, oy, nx, ny, rcn.x, rcn.y, e.radius + 26)) {
        rcn.rhinoHit = true;
        hurtClone(g, rcn, rcn.maxHp * CONFIG.RHINO_CHARGE_PERCENT);
      }
    }
    // 先收集被扫过的目标，再结算；地狱犬分裂或目标死亡不会破坏本次扫掠列表。
    var victims = [];
    for (var j = 0; j < g.enemies.length; j++) {
      var t = g.enemies[j];
      if (t === e || t.boss) continue;
      if (e.rhinoChargeHit[t.id]) continue;
      if (segmentCircleHit(ox, oy, nx, ny, t.x, t.y, e.radius + t.radius)) victims.push(t);
    }
    for (var v = 0; v < victims.length; v++) {
      var tv = victims[v];
      if (e.rhinoChargeHit[tv.id]) continue;
      e.rhinoChargeHit[tv.id] = true;
      var vi = g.enemies.indexOf(tv);
      if (vi >= 0) damageEnemy(g, vi, tv.maxHp * CONFIG.RHINO_CHARGE_PERCENT, true);
    }
    if (g.enemies.indexOf(e) < 0) return;
    e.x = nx; e.y = ny;
    e.rhinoChargeRemaining = Math.max(0, (e.rhinoChargeRemaining || 0) - step);
    if (e.rhinoChargeRemaining <= 0.0001) rhinoFinishCharge(e);
  }

  function updateRhinos(g, dt) {
    var ids = [];
    for (var i = 0; i < g.enemies.length; i++) {
      var re = g.enemies[i];
      var rs = re.rhinoState || 'lock';
      if (!re.boss && re.summon === 5 && (rs === 'lock' || rs === 'wait' || rs === 'charge')) ids.push(re.id);
    }
    for (var k = 0; k < ids.length; k++) {
      var idx = -1;
      for (var j = 0; j < g.enemies.length; j++) if (g.enemies[j].id === ids[k]) { idx = j; break; }
      if (idx < 0) continue;
      var r = g.enemies[idx];
      if (r.paralyzeT > 0) continue;   // 被控制：中断已在上一步发生，等待麻痹结束
      updateRhino(g, r, dt);
      if (g.mode !== 'play') return;
    }
  }

  function updateEnemies(g, dt) {
    var p = g.player;
    for (var i = g.enemies.length - 1; i >= 0; i--) {
      var e = g.enemies[i];
      // 变色龙的隐身计时独立推进；场外锁定/等待/冲刺阶段的犀牛由 updateRhinos 处理。
      // 冲刺结束或被打断（spent）后，犀牛不再离场，继续走下面的普通近战追击/接触逻辑。
      if (!e.boss && e.summon === 1) updateChameleonStealth(e, dt);
      if (!e.boss && e.summon === 5 && (e.rhinoState === 'lock' || e.rhinoState === 'wait' || e.rhinoState === 'charge')) {
        if (e.paralyzeT > 0) {
          e.paralyzeT = Math.max(0, e.paralyzeT - dt);
          e.attackCd = Math.max(0, e.attackCd - dt);
          if (e.rhinoState === 'charge') rhinoInterrupt(g, e);
        }
        continue;
      }
      // 麒麟麻痹：无法移动、无法攻击/召唤，也不会造成接触伤害。
      if (e.paralyzeT > 0) {
        e.paralyzeT = Math.max(0, e.paralyzeT - dt);
        e.attackCd = Math.max(0, e.attackCd - dt);
        continue;
      }
      // 蜈蚣的遁地/红圈预警状态机；地下或预警期间跳过普通追击与接触伤害。
      if (!e.boss && e.summon === 3) {
        if (updateCentipede(g, e, dt)) {
          if (g.mode !== 'play') return;
          continue;
        }
        if (g.mode !== 'play') return;
      }
      // 敌人优先锁定影分身：有分身时追最近的、攻击最近的分身；没有分身才追鸣人本人。
      var clone = nearestClone(g, e);
      var tx = clone ? clone.x : p.x, ty = clone ? clone.y : p.y;
      var dx = tx - e.x, dy = ty - e.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1) {
        e.x += dx / d * e.speed * dt;
        e.y += dy / d * e.speed * dt;
      }
      e.attackCd = Math.max(0, e.attackCd - dt);
      // 畜生道：每 6 秒召唤一只通灵兽
      if (e.boss && e.kind === 4) {
        e.summonCd = (e.summonCd === undefined ? 6.0 : e.summonCd) - dt;
        if (e.summonCd <= 0) { e.summonCd = 6.0; dropMinion(g, e); }
      }
      // 螃蟹的远程弹道始终朝最终目标（有分身时优先分身）。
      var playerDist = dist(e, p);
      if (!e.boss && e.summon === 4) updatePandaSummon(g, e, dt);
      if (!e.boss && e.summon === 8) updateCrabShot(g, e, dt, clone ? d : playerDist);
      // 接触伤害：撞到分身就扣分身，撞到鸣人才扣鸣人。
      if (clone) {
        if (d < e.radius + 26 && e.attackCd <= 0) {
          e.attackCd = PAIN_ATTACK_INTERVAL;
          var dmc = e.boss ? PAIN_DMG[e.kind] : (e.dmg !== undefined ? e.dmg : 4);
          hurtClone(g, clone, dmc);
          if (g.mode !== 'play') return;
        }
      } else if (d < e.radius + CONFIG.PLAYER_RADIUS && e.attackCd <= 0) {
        e.attackCd = PAIN_ATTACK_INTERVAL;
        var dmg = e.boss ? PAIN_DMG[e.kind] : (e.dmg !== undefined ? e.dmg : 4);
        hurtPlayer(g, dmg, e.name || (e.boss ? PAIN_NAMES[e.kind] : ((SUMMONS[e.summon] && SUMMONS[e.summon].name) || '通灵兽')));
        if (g.mode !== 'play') return;
      }
    }
  }

  function updateMinions(g, dt) {
    var p = g.player;
    for (var i = g.minions.length - 1; i >= 0; i--) {
      var m = g.minions[i];
      var dx = p.x - m.x, dy = p.y - m.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1) { m.x += dx / d * m.speed * dt; m.y += dy / d * m.speed * dt; }
      m.attackCd = Math.max(0, m.attackCd - dt);
      if (d < m.radius + CONFIG.PLAYER_RADIUS && m.attackCd <= 0) {
        m.attackCd = 1.0;
        hurtPlayer(g, 2, '熊猫');
        if (g.mode !== 'play') return;
      }
    }
  }

  function hurtPlayer(g, dmg, killer) {
    // 胜负一旦确定，本帧后续伤害不能把已胜利/已结束的结果覆盖掉。
    if (g.mode !== 'play') return;
    // 樱花跃冲刺期间全程无敌：任何来源的伤害（接触、红圈、犀牛冲撞、弹道）都不生效。
    if ((CONFIG.SAKURA_JUMP_INVULN && isPlayerInvulnerable(g)) || (g.hero==='madara' && g.madaraSusanooT>0)) return;
    g.player.hp -= dmg;
    g.hitFlash = 0.15;
    if(g.player.hp<=0&&g.hero==='madara'&&!g.madaraRebornUsed){g.madaraRebornUsed=true;g.player.hp=Math.max(1,Math.ceil(g.player.maxHp*0.65));g.hitFlash=0;g.effects.push({type:'madara_rebirth',x:g.player.x,y:g.player.y,t:0,ttl:1});setBanner(g,'秽土转生！斑复活了',2.6,'skill');return;}
    if (g.player.hp <= 0) {
      g.player.hp = 0;
      g.mode = 'over';
      g.killerName = killer || '未知敌人';
      if (g.killerName.indexOf('通灵兽') !== 0 && SUMMONS.some(function (s) { return s.name === g.killerName; })) g.killerName = '通灵兽' + g.killerName;
      g.deathMessage = '你被' + g.killerName + '击杀';
      setBanner(g, g.deathMessage, 3.5, 'bad');
    }
  }

  function updateEffects(g, dt) {
    for (var i = g.effects.length - 1; i >= 0; i--) {
      g.effects[i].t -= dt;
      if (g.effects[i].t <= 0) g.effects.splice(i, 1);
    }
  }

  function decay(g, dt) {
    if (g.banner.t > 0) g.banner.t = Math.max(0, g.banner.t - dt);
    g.hitFlash = Math.max(0, g.hitFlash - dt);
    g.skillFlash = Math.max(0, g.skillFlash - dt);
    g.screenShake = Math.max(0, (g.screenShake || 0) - dt);
    g.screenFlash = Math.max(0, (g.screenFlash || 0) - dt);
    if (g.ultBg) { g.ultBg.age += dt; if (g.ultBg.age >= g.ultBg.total) endUltFx(g); }
    for (var i = g.effects.length - 1; i >= 0; i--) {
      g.effects[i].t -= dt;
      if (g.effects[i].t <= 0) g.effects.splice(i, 1);
    }
  }

  /* ---------------- HUD 文本 ---------------- */

  function hudInfo(g) {
    var nextPain = null;
    if (g.painIndex < 5) nextPain = { label: '下一名佩恩', name: PAIN_NAMES[g.painIndex], left: Math.max(0, g.nextPainAt - g.time) };
    var deva = null;
    if (g.animalDefeated && !g.devaSpawned && g.devaCountdown >= 0) deva = { left: g.devaCountdown };
    return {
      hp: Math.ceil(g.player.hp), hpMax: g.player.maxHp,
      time: g.time, nextPain: nextPain, deva: deva,
      skillName: HEROES[g.hero].skillName, skillCd: g.skillCd, attackCd: g.attackCd,
      heroName: HEROES[g.hero].name, moveSpeed: CONFIG.PLAYER_SPEED * (g.moveMult || 1)
    };
  }

  var core = {
    CONFIG: CONFIG, HEROES: HEROES, PAIN_NAMES: PAIN_NAMES, PAIN_COLORS: PAIN_COLORS,
    createGame: createGame, update: update, playerAttack: playerAttack, playerSkill: playerSkill,
    spawnIntervalAt: spawnIntervalAt, hudInfo: hudInfo, setBanner: setBanner, camera: camera,
    chooseUpgrade: chooseUpgrade, addXp: addXp, UPGRADES: UPGRADES, SUMMONS: SUMMONS,
    SUMMON_SPRITES: SUMMON_SPRITES, isEnemyTargetable: isEnemyTargetable,
    LEVELS: LEVELS, HERO_SPRITES: HERO_SPRITES, ATTACK_STYLES: ATTACK_STYLES,
    refreshDerived: refreshDerived, startSakuraDash: startSakuraDash,
    isDragSkill: isDragSkill, isLocationSkill: isLocationSkill, skillAimPoint: skillAimPoint,
    kirinCastRange: kirinCastRange, sakuraUltHalfWidth: sakuraUltHalfWidth,
    triggerScreenShake: triggerScreenShake, summonIdForRoll: summonIdForRoll,
    // v3.7.3
    castFireball: castFireball, fireballRange: fireballRange, fireballExplosionRadius: fireballExplosionRadius,
    castShadowClones: castShadowClones, shadowCloneCount: shadowCloneCount, shadowCloneInherit: shadowCloneInherit,
    castMadaraMini: castMadaraMini, activateMadaraSusanoo: activateMadaraSusanoo,
    isPlayerInvulnerable: isPlayerInvulnerable, ultBgAlpha: ultBgAlpha, ultShakeAmp: ultShakeAmp,
    startUltFx: startUltFx, endUltFx: endUltFx, scheduleTripleShake: scheduleTripleShake,
    SHADOW_UPGRADE: SHADOW_UPGRADE, upgradePool: upgradePool
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  else root.NarutoCore = core;
})(typeof window !== 'undefined' ? window : this);
