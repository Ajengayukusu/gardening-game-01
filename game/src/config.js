// Sunpetal Acres: every tuning number, crop and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One garden year: four seasons of seven days each. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_DAYS = DAYS_PER_SEASON * SEASONS.length;

/** Coins the gardener starts with, and the year-end goal the game is scored against. */
export const START_COINS = 40;
export const GOAL_COINS = 600;

/** Energy: each plant, water and harvest costs one; dawn refills it. Shooing grubs is free. */
export const ENERGY_MAX = 24;

/** A day lasts this long in real seconds before the gardener may sleep; sleeping is instant. */
export const DAY_LENGTH_SECONDS = 75;

/** The garden beds: five rows of eight plots. */
export const GARDEN = {
  cols: 8,
  rows: 5,
  x: 264,
  y: 88,
  plotWidth: 118,
  plotHeight: 96,
  gap: 6,
};

/** Layout of the chrome around the beds. */
export const LAYOUT = {
  topBarHeight: 68,
  sideBarWidth: 252,
  bottomBarHeight: 58,
};

/**
 * The four crops. Each has its own look, price, schedule and favourite season:
 * a crop planted in its favourite season grows half a day faster per day and
 * sells for half as much again, so the choice of what to plant now is a real
 * choice against what the season rewards.
 */
export const CROPS = {
  sunpetal: {
    key: 'sunpetal',
    name: 'Sunpetal',
    plural: 'Sunpetals',
    cost: 5,
    sell: 6,
    growDays: 3,
    favourite: 'Spring',
    sprout: '#7ec850',
    leaf: '#3f9e3a',
    bloom: '#ffd23e',
    bloomCore: '#e8862e',
    blurb: 'Fast and sunny. Loves Spring.',
  },
  moonberry: {
    key: 'moonberry',
    name: 'Moonberry',
    plural: 'Moonberries',
    cost: 9,
    sell: 12,
    growDays: 4,
    favourite: 'Summer',
    sprout: '#6fae5e',
    leaf: '#2f7d4f',
    bloom: '#8f7bff',
    bloomCore: '#4b2fb3',
    blurb: 'Sweet night berries. Loves Summer.',
  },
  ember: {
    key: 'ember',
    name: 'Ember Squash',
    plural: 'Ember Squash',
    cost: 16,
    sell: 22,
    growDays: 6,
    favourite: 'Autumn',
    sprout: '#8fae4e',
    leaf: '#4a7d2f',
    bloom: '#ff7a2e',
    bloomCore: '#c24e12',
    blurb: 'Slow, heavy, worth it. Loves Autumn.',
  },
  cloudmint: {
    key: 'cloudmint',
    name: 'Cloudmint',
    plural: 'Cloudmint',
    cost: 8,
    sell: 11,
    growDays: 4,
    favourite: 'Winter',
    sprout: '#7fc9a8',
    leaf: '#3d9b7a',
    bloom: '#bfefff',
    bloomCore: '#5fb8c9',
    blurb: 'Hardy and cool. Loves Winter.',
  },
};

/** The order the seed shelf shows the crops in. */
export const CROP_ORDER = ['sunpetal', 'moonberry', 'ember', 'cloudmint'];

/** Watering and soil rules. */
export const WATER = {
  plantMoisture: 40,
  waterAdd: 55,
  max: 100,
  dailyLossSunny: 35,
  dailyLossCloudy: 25,
  rainAdd: 45,
  /** Days a thirsty crop survives with no water before it withers. */
  dryDaysToWither: 2,
};

/** Pests: grubs that appear overnight and eat a crop if nobody shoos them by dawn. */
export const PEST = {
  /** Chance per planted plot each dawn. */
  spawnChance: 0.09,
  maxActive: 3,
};

/** Growth stages a crop passes through, for the renderer and the HUD. */
export const STAGES = ['Sprout', 'Growing', 'Budding', 'Ready'];

export const PALETTE = {
  backdrop: '#1d2b1f',
  sky: '#bfe3c8',
  skySummer: '#cfeecb',
  skyAutumn: '#f2d8a0',
  skyWinter: '#cdd9e8',
  soil: '#6b4a2f',
  soilDark: '#54371f',
  soilWet: '#4a2f1c',
  furrow: '#7d5a38',
  grass: '#79b657',
  grassDark: '#5d9c42',
  panel: '#f7f3e3',
  panelEdge: '#d9cba4',
  text: '#2e3a26',
  muted: '#6d7a5e',
  gold: '#e8a91c',
  coin: '#f2c94c',
  water: '#4fa8e0',
  danger: '#d94f3d',
  highlight: '#fff3b0',
  gardenerHat: '#f2c94c',
  gardenerShirt: '#4f8f5a',
  gardenerSkin: '#f2c09a',
  can: '#7d9bb5',
  canDark: '#5a7a94',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best year-end score is kept between visits (this browser only). */
export const BEST_KEY = 'sunpetal-acres.best';
