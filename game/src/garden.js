// Sunpetal Acres: the garden's rules and state, with no drawing and no browser
// in it. Plots hold crops, moisture and pests; days advance growth, dry the
// soil and bring weather and grubs; coins, seeds and harvests are the economy.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (and play sounds) without the garden knowing about screens.

import {
  CROPS,
  CROP_ORDER,
  DAY_LENGTH_SECONDS,
  DAYS_PER_SEASON,
  ENERGY_MAX,
  GARDEN,
  GOAL_COINS,
  PEST,
  SEASONS,
  SEASON_DAYS,
  START_COINS,
  WATER,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_PEST = 8;
export const EVENT_SHOO = 16;
export const EVENT_WITHER = 32;
export const EVENT_DAY = 64;
export const EVENT_BOUGHT = 128;
export const EVENT_DENIED = 256;

export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';

/** Weather for a day: sun dries the soil, cloud is gentle, rain waters everything. */
export const WEATHER_SUNNY = 'sunny';
export const WEATHER_CLOUDY = 'cloudy';
export const WEATHER_RAINY = 'rainy';

function plotIndex(col, row) {
  return row * GARDEN.cols + col;
}

function seasonName(day) {
  return SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length];
}

function seasonDay(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Price a harvest fetches, with the favourite-season bonus applied. */
export function sellPrice(crop, day) {
  const base = crop.sell;
  return seasonName(day) === crop.favourite ? Math.round(base * 1.5) : base;
}

/** Growth a crop gains at one dawn: a favourite-season crop grows half as fast again. */
export function dailyGrowth(crop, day) {
  return seasonName(day) === crop.favourite ? 1.5 : 1;
}

/** Stage 0..3 from growth so far: sprout, growing, budding, ready. */
export function cropStage(crop, growth) {
  if (growth >= crop.growDays) return 3;
  return Math.min(2, Math.floor((growth / crop.growDays) * 3));
}

export function createGarden(random) {
  const plots = [];
  for (let index = 0; index < GARDEN.cols * GARDEN.rows; index += 1) {
    plots.push({ crop: null, growth: 0, moisture: 0, dryDays: 0, pest: false, withered: false, sparkle: 0 });
  }
  const seeds = {};
  const harvested = {};
  for (const key of CROP_ORDER) {
    seeds[key] = 0;
    harvested[key] = 0;
  }
  const state = {
    plots,
    seeds,
    harvested,
    day: 1,
    dayTime: 0,
    coins: START_COINS,
    earned: 0,
    spent: 0,
    energy: ENERGY_MAX,
    harvestCount: 0,
    plantedCount: 0,
    wateredCount: 0,
    lostToPests: 0,
    witheredCount: 0,
    cursor: { col: 3, row: 2 },
    tool: TOOL_WATER,
    selectedCrop: 'sunpetal',
    weather: WEATHER_SUNNY,
    message: '',
    messageKind: '',
    over: false,
    score: 0,
    rating: '',
  };

  // A starting shelf, so the first day can be planted without shopping.
  state.seeds.sunpetal = 3;
  state.seeds.moonberry = 2;
  state.seeds.ember = 1;
  state.seeds.cloudmint = 2;

  function plotAt(col, row) {
    if (col < 0 || col >= GARDEN.cols || row < 0 || row >= GARDEN.rows) return null;
    return plots[plotIndex(col, row)];
  }

  function say(text, kind) {
    state.message = text;
    state.messageKind = kind || '';
  }

  function reset() {
    for (const plot of plots) {
      plot.crop = null;
      plot.growth = 0;
      plot.moisture = 0;
      plot.dryDays = 0;
      plot.pest = false;
      plot.withered = false;
      plot.sparkle = 0;
    }
    for (const key of CROP_ORDER) {
      state.seeds[key] = 0;
      state.harvested[key] = 0;
    }
    state.seeds.sunpetal = 3;
    state.seeds.moonberry = 2;
    state.seeds.ember = 1;
    state.seeds.cloudmint = 2;
    state.day = 1;
    state.dayTime = 0;
    state.coins = START_COINS;
    state.earned = 0;
    state.spent = 0;
    state.energy = ENERGY_MAX;
    state.harvestCount = 0;
    state.plantedCount = 0;
    state.wateredCount = 0;
    state.lostToPests = 0;
    state.witheredCount = 0;
    state.cursor = { col: 3, row: 2 };
    state.tool = TOOL_WATER;
    state.selectedCrop = 'sunpetal';
    state.weather = WEATHER_SUNNY;
    state.message = '';
    state.messageKind = '';
    state.over = false;
    state.score = 0;
    state.rating = '';
  }

  function rollWeather() {
    const roll = random();
    if (roll < 0.25) return WEATHER_RAINY;
    if (roll < 0.5) return WEATHER_CLOUDY;
    return WEATHER_SUNNY;
  }

  function buySeed(key) {
    const crop = CROPS[key];
    if (state.coins < crop.cost) return false;
    state.coins -= crop.cost;
    state.spent += crop.cost;
    state.seeds[key] += 1;
    return true;
  }

  /** One unit of energy, or a refusal when the gardener is spent for the day. */
  function spendEnergy() {
    if (state.energy <= 0) {
      say('Out of energy. Sleep until dawn to rest.', 'bad');
      return false;
    }
    state.energy -= 1;
    return true;
  }

  /** Plant the selected crop on the cursor plot, buying a seed first when the shelf is empty. */
  function plant() {
    const plot = plotAt(state.cursor.col, state.cursor.row);
    if (plot === null) return 0;
    if (plot.pest) {
      plot.pest = false;
      say('Shooed the grub away.', 'good');
      return EVENT_SHOO;
    }
    if (plot.crop !== null) return 0;
    const crop = CROPS[state.selectedCrop];
    if (state.seeds[state.selectedCrop] === 0 && state.coins < crop.cost) {
      say(`Need ${crop.cost} coins for a ${crop.name} seed.`, 'bad');
      return EVENT_DENIED;
    }
    if (!spendEnergy()) return EVENT_DENIED;
    if (state.seeds[state.selectedCrop] === 0) buySeed(state.selectedCrop);
    state.seeds[state.selectedCrop] -= 1;
    plot.crop = crop;
    plot.growth = 0;
    plot.moisture = WATER.plantMoisture;
    plot.dryDays = 0;
    plot.withered = false;
    plot.sparkle = 0.6;
    state.plantedCount += 1;
    say(`Planted ${crop.name}. Water it to grow.`, 'good');
    return EVENT_PLANT;
  }

  function water() {
    const plot = plotAt(state.cursor.col, state.cursor.row);
    if (plot === null) return 0;
    if (plot.pest) {
      plot.pest = false;
      say('Shooed the grub away.', 'good');
      return EVENT_SHOO;
    }
    if (plot.crop === null) return 0;
    if (plot.moisture >= WATER.max) {
      say('This soil is soaked already.', '');
      return 0;
    }
    if (!spendEnergy()) return EVENT_DENIED;
    plot.moisture = Math.min(WATER.max, plot.moisture + WATER.waterAdd);
    plot.dryDays = 0;
    plot.sparkle = 0.4;
    state.wateredCount += 1;
    say('Watered. The soil drinks it in.', 'good');
    return EVENT_WATER;
  }

  function harvest() {
    const plot = plotAt(state.cursor.col, state.cursor.row);
    if (plot === null) return 0;
    if (plot.pest) {
      plot.pest = false;
      say('Shooed the grub away.', 'good');
      return EVENT_SHOO;
    }
    if (plot.withered) {
      plot.withered = false;
      plot.crop = null;
      plot.growth = 0;
      plot.moisture = 0;
      say('Cleared the withered plant.', '');
      return EVENT_HARVEST;
    }
    if (plot.crop === null) return 0;
    if (cropStage(plot.crop, plot.growth) < 3) {
      say(`${plot.crop.name} is not ripe yet.`, 'bad');
      return EVENT_DENIED;
    }
    if (!spendEnergy()) return EVENT_DENIED;
    const price = sellPrice(plot.crop, state.day);
    state.coins += price;
    state.earned += price;
    state.harvested[plot.crop.key] += 1;
    state.harvestCount += 1;
    plot.crop = null;
    plot.growth = 0;
    plot.moisture = 20;
    plot.dryDays = 0;
    plot.sparkle = 0.9;
    say(`Harvested! Sold for ${price} coins.`, 'good');
    return EVENT_HARVEST;
  }

  /** Apply the current tool to the cursor plot. */
  function applyTool() {
    if (state.tool === TOOL_WATER) return water();
    if (state.tool === TOOL_HARVEST) return harvest();
    return plant();
  }

  function activePests() {
    let count = 0;
    for (const plot of plots) if (plot.pest) count += 1;
    return count;
  }

  /** One dawn: rain, growth, drying, withering, grubs eating, new grubs, the new day. */
  function endDay() {
    if (state.over) return EVENT_DAY;
    const weather = state.weather;
    let events = EVENT_DAY;
    for (const plot of plots) {
      if (plot.pest && plot.crop !== null) {
        // A grub left overnight eats the crop it sat on.
        plot.crop = null;
        plot.growth = 0;
        plot.pest = false;
        plot.withered = false;
        plot.moisture = 0;
        state.lostToPests += 1;
        events |= EVENT_PEST;
      }
      if (plot.crop === null) {
        plot.pest = false;
        continue;
      }
      if (weather === WEATHER_RAINY) plot.moisture = Math.min(WATER.max, plot.moisture + WATER.rainAdd);
      if (plot.moisture > 0) {
        plot.growth += dailyGrowth(plot.crop, state.day);
        plot.dryDays = 0;
      } else {
        plot.dryDays += 1;
        if (plot.dryDays >= WATER.dryDaysToWither) {
          plot.withered = true;
          state.witheredCount += 1;
          events |= EVENT_WITHER;
        }
      }
      const loss = weather === WEATHER_CLOUDY ? WATER.dailyLossCloudy : WATER.dailyLossSunny;
      plot.moisture = Math.max(0, plot.moisture - loss);
      if (plot.sparkle > 0) plot.sparkle = Math.max(0, plot.sparkle - 1);
    }
    // New grubs arrive under cover of night.
    const planted = plots.filter((plot) => plot.crop !== null && !plot.withered);
    for (const plot of planted) {
      if (activePests() >= PEST.maxActive) break;
      if (random() < PEST.spawnChance) {
        plot.pest = true;
        events |= EVENT_PEST;
      }
    }
    state.day += 1;
    state.dayTime = 0;
    state.energy = ENERGY_MAX;
    if (state.day > SEASON_DAYS) {
      state.over = true;
      state.score = state.earned + state.harvestCount * 10 + state.coins;
      const ratio = state.earned / GOAL_COINS;
      state.rating = ratio >= 1.5 ? 'S — Master Gardener' : ratio >= 1 ? 'A — Fine Harvest' : ratio >= 0.6 ? 'B — Growing Well' : ratio >= 0.3 ? 'C — Sprouting' : 'D — Keep Digging';
      say(`The year is done. ${state.rating}.`, 'good');
      return events;
    }
    state.weather = rollWeather();
    const season = seasonName(state.day);
    const dayInSeason = seasonDay(state.day);
    let note = `Day ${state.day} of ${SEASON_DAYS} — ${season}, day ${dayInSeason}.`;
    if (state.weather === WEATHER_RAINY) note += ' Rain is coming: the soil will drink.';
    else if (state.weather === WEATHER_CLOUDY) note += ' A cloudy day: the soil dries slowly.';
    if (events & EVENT_PEST) note += ' Grubs are in the beds!';
    if (events & EVENT_WITHER) note += ' A thirsty plant withered.';
    say(note, events & (EVENT_PEST | EVENT_WITHER) ? 'bad' : '');
    return events;
  }

  /** One fixed step: the day clock runs; sleeping is a key press, not a timer. */
  function step(dt) {
    if (state.over) return 0;
    state.dayTime += dt;
    for (const plot of plots) {
      if (plot.sparkle > 0) plot.sparkle = Math.max(0, plot.sparkle - dt * 0.8);
    }
    return 0;
  }

  reset();
  return {
    state,
    reset,
    step,
    endDay,
    applyTool,
    plant,
    water,
    harvest,
    buySeed,
    plotAt,
    activePests,
    seasonName: () => seasonName(state.day),
    seasonDay: () => seasonDay(state.day),
    dayProgress: () => Math.min(1, state.dayTime / DAY_LENGTH_SECONDS),
  };
}
