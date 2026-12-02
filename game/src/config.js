// NEON VOIDRUNNER — configuration: arena, zones, enemies, upgrades and relics.
// Every number the game balances on lives here, so tuning never touches the
// simulation or the renderer. All art is drawn in code; there are no assets.

export const VIEW = { width: 1280, height: 800 };
export const ARENA = { x: 24, y: 96, width: 1232, height: 616 };
export const HUD_TOP = 96;
export const HUD_BOTTOM = 712;
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 330,
  fireInterval: 0.16,
  bulletSpeed: 640,
  bulletDamage: 1,
  maxHull: 100,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.6,
  invulnTime: 1.2,
};

export const SCORE = {
  drifter: 50,
  weaver: 80,
  spinner: 120,
  splitter: 100,
  splitterChild: 40,
  mine: 60,
  eliteBonus: 250,
  boss: 5000,
  graze: 25,
  waveClear: 200,
  zoneClear: 1000,
};

// Five zones. Each zone is three waves plus, on zones 2, 4 and 5, a boss.
// `mix` lists enemy kinds with weights; `hp` and `speed` scale the spawns.
export const ZONES = [
  {
    name: 'EMBER DRIFT',
    hue: 18,
    waves: 3,
    mix: { drifter: 10, weaver: 3, mine: 2 },
    hp: 1,
    speed: 1,
    count: 9,
    boss: null,
  },
  {
    name: 'STATIC REEF',
    hue: 190,
    waves: 3,
    mix: { drifter: 8, weaver: 5, spinner: 3, mine: 3 },
    hp: 1.4,
    speed: 1.1,
    count: 12,
    boss: 'VOID MAW',
  },
  {
    name: 'GLASS STORM',
    hue: 280,
    waves: 3,
    mix: { drifter: 6, weaver: 6, spinner: 5, splitter: 3, mine: 3 },
    hp: 1.8,
    speed: 1.2,
    count: 14,
    boss: null,
  },
  {
    name: 'HOLLOW CHOIR',
    hue: 320,
    waves: 3,
    mix: { drifter: 5, weaver: 6, spinner: 6, splitter: 5, mine: 4 },
    hp: 2.3,
    speed: 1.3,
    count: 16,
    boss: 'TWIN SERPENT',
  },
  {
    name: 'NEON CORE',
    hue: 150,
    waves: 3,
    mix: { drifter: 5, weaver: 7, spinner: 7, splitter: 6, mine: 5 },
    hp: 3,
    speed: 1.45,
    count: 18,
    boss: 'NEON OVERLORD',
  },
];

// Enemy kinds: shape, behaviour and colour. `kind` is the stable id the
// world, the renderer and the kill feed all share.
export const ENEMIES = {
  drifter: {
    label: 'DRIFTER',
    radius: 15,
    hp: 2,
    speed: 95,
    score: SCORE.drifter,
    colour: '#ff5a5a',
    shape: 'tri',
  },
  weaver: {
    label: 'WEAVER',
    radius: 14,
    hp: 2,
    speed: 120,
    score: SCORE.weaver,
    colour: '#ff9f1c',
    shape: 'dia',
  },
  spinner: {
    label: 'SPINNER',
    radius: 16,
    hp: 3,
    speed: 70,
    score: SCORE.spinner,
    colour: '#c77dff',
    shape: 'hex',
    shoots: true,
    shootInterval: 2.4,
  },
  splitter: {
    label: 'SPLITTER',
    radius: 20,
    hp: 3,
    speed: 80,
    score: SCORE.splitter,
    colour: '#4cc9f0',
    shape: 'sq',
    splits: 2,
  },
  mine: {
    label: 'MINE',
    radius: 12,
    hp: 1,
    speed: 45,
    score: SCORE.mine,
    colour: '#f72585',
    shape: 'mine',
  },
};

// Bosses: three of them, each with phases that change speed, pattern and
// colour as their hull falls. `phases` are hull fractions, highest first.
export const BOSSES = {
  'VOID MAW': {
    label: 'VOID MAW',
    radius: 64,
    hp: 260,
    speed: 55,
    score: SCORE.boss,
    colour: '#ff3860',
    phases: [0.66, 0.33],
    bulletSpeed: 230,
    pattern: 'ring',
  },
  'TWIN SERPENT': {
    label: 'TWIN SERPENT',
    radius: 56,
    hp: 380,
    speed: 80,
    score: SCORE.boss + 2000,
    colour: '#b5179e',
    phases: [0.7, 0.4],
    bulletSpeed: 260,
    pattern: 'twin',
  },
  'NEON OVERLORD': {
    label: 'NEON OVERLORD',
    radius: 74,
    hp: 560,
    speed: 65,
    score: SCORE.boss + 5000,
    colour: '#06d6a0',
    phases: [0.75, 0.5, 0.25],
    bulletSpeed: 290,
    pattern: 'spiral',
  },
};

// Sixteen shop upgrades. `max` is how many ranks can be bought; `cost`
// grows per rank. `apply` is a key the world reads, never a function, so
// the dossier outline stays readable and the shop stays data.
export const UPGRADES = [
  { id: 'rapid', name: 'RAPID TRIGGER', desc: '+18% fire rate', cost: 60, max: 5, apply: 'fireRate' },
  { id: 'twin', name: 'TWIN BARREL', desc: '+1 bullet per shot', cost: 140, max: 2, apply: 'multishot' },
  { id: 'pierce', name: 'PIERCING ROUNDS', desc: 'Shots pass through 1 more foe', cost: 120, max: 3, apply: 'pierce' },
  { id: 'heavy', name: 'HEAVY SHELLS', desc: '+1 bullet damage', cost: 110, max: 5, apply: 'damage' },
  { id: 'crit', name: 'CRIT CORE', desc: '+10% crit chance (x2 dmg)', cost: 90, max: 4, apply: 'crit' },
  { id: 'hull', name: 'HULL PLATING', desc: '+25 max hull, repair 25', cost: 80, max: 5, apply: 'maxHull' },
  { id: 'regen', name: 'NANO WEAVE', desc: 'Regenerate 1.2 hull / sec', cost: 130, max: 3, apply: 'regen' },
  { id: 'magnet', name: 'MAGNET CORE', desc: '+60% shard pickup radius', cost: 70, max: 3, apply: 'magnet' },
  { id: 'thrust', name: 'TURBO THRUSTERS', desc: '+12% move speed', cost: 70, max: 4, apply: 'speed' },
  { id: 'dash', name: 'DASH COILS', desc: '-25% dash cooldown', cost: 80, max: 3, apply: 'dashCd' },
  { id: 'phase', name: 'PHASE DASH', desc: 'Dash grants 0.5s invulnerability', cost: 150, max: 1, apply: 'phaseDash' },
  { id: 'bomb', name: 'NOVA BOMB', desc: '+1 bomb (Q: clear the screen)', cost: 100, max: 3, apply: 'bombs' },
  { id: 'over', name: 'OVERDRIVE', desc: '+25% damage while combo x4+', cost: 160, max: 2, apply: 'overdrive' },
  { id: 'greed', name: 'SHARD DOUBLER', desc: '+25% shards from kills', cost: 100, max: 3, apply: 'shardGain' },
  { id: 'guard', name: 'AEGIS FIELD', desc: 'Block one hit every 20s', cost: 180, max: 2, apply: 'aegis' },
  { id: 'focus', name: 'DEADEYE', desc: 'Graze window +40%, graze x2 score', cost: 90, max: 2, apply: 'graze' },
];

// Twelve relics: rare drops from elites and bosses. One of each at most;
// they stack with upgrades and are shown as icons in the bottom bar.
export const RELICS = [
  { id: 'voidheart', name: 'VOID HEART', desc: 'Kills restore 1 hull' },
  { id: 'compass', name: 'STAR COMPASS', desc: 'Combo decays 50% slower' },
  { id: 'ember', name: 'EMBER COIL', desc: 'Bullets leave a burning trail' },
  { id: 'mirror', name: 'MIRROR SHARD', desc: 'Every 5th shot fires backwards too' },
  { id: 'anchor', name: 'ANCHOR CORE', desc: 'You cannot be knocked back' },
  { id: 'lumen', name: 'LUMEN LENS', desc: '+1 wave-clear shard bonus' },
  { id: 'thorn', name: 'THORN RING', desc: 'Touching foes hurts them too' },
  { id: 'pulse', name: 'PULSE ENGINE', desc: 'Dash recharges 30% faster' },
  { id: 'crown', name: 'SCRAP CROWN', desc: 'Elites drop double shards' },
  { id: 'veil', name: 'NEON VEIL', desc: 'First hit of each wave is free' },
  { id: 'fang', name: 'VOID FANG', desc: 'Crits explode for area damage' },
  { id: 'hourglass', name: 'HOURGLASS', desc: 'Slow time 3s after taking a hit' },
];

export const SHOP_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8'];
