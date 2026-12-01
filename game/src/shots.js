// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays
// the real rules forward from a fresh garden for a fixed number of days,
// steered by a simple autopilot (harvest what is ripe, plant the season's
// favourite crop in empty beds, water everything, sleep), so the frame is what
// a short game really looks like and the same seed always gives the same frame.

import { CROP_ORDER, CROPS, GARDEN, SEASONS, DAYS_PER_SEASON } from './config.js';
import { cropStage, TOOL_HARVEST, TOOL_WATER } from './garden.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The season's favourite crop: the one the autopilot plants first. */
function favouriteCrop(day) {
  const season = SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length];
  for (const key of CROP_ORDER) if (CROPS[key].favourite === season) return key;
  return 'sunpetal';
}

/** One day of the autopilot: harvest what is ripe, water what is thirsty, plant the season's
 * favourite crop in empty beds, then sleep. It stops acting when the day's energy runs out. */
function autoDay(garden) {
  const state = garden.state;
  for (let row = 0; row < GARDEN.rows; row += 1) {
    for (let col = 0; col < GARDEN.cols; col += 1) {
      if (state.energy <= 0) break;
      const plot = garden.plotAt(col, row);
      state.cursor = { col, row };
      if (plot.pest) {
        garden.applyTool();
        continue;
      }
      if (plot.crop !== null && cropStage(plot.crop, plot.growth) === 3) {
        state.tool = TOOL_HARVEST;
        garden.applyTool();
      }
    }
    if (state.energy <= 0) break;
  }
  for (let row = 0; row < GARDEN.rows; row += 1) {
    for (let col = 0; col < GARDEN.cols; col += 1) {
      if (state.energy <= 0) break;
      const plot = garden.plotAt(col, row);
      state.cursor = { col, row };
      if (plot.pest) {
        garden.applyTool();
        continue;
      }
      if (plot.crop !== null && plot.moisture < 60) {
        state.tool = TOOL_WATER;
        garden.applyTool();
      }
    }
    if (state.energy <= 0) break;
  }
  const favourite = favouriteCrop(state.day);
  for (let row = 0; row < GARDEN.rows; row += 1) {
    for (let col = 0; col < GARDEN.cols; col += 1) {
      if (state.energy <= 0) break;
      const plot = garden.plotAt(col, row);
      state.cursor = { col, row };
      if (plot.crop === null && !plot.withered) {
        state.selectedCrop = favourite;
        state.tool = favourite;
        garden.applyTool();
      }
    }
    if (state.energy <= 0) break;
  }
  garden.endDay();
}

function runDays(garden, days) {
  for (let day = 0; day < days; day += 1) {
    if (garden.state.over) break;
    autoDay(garden);
  }
}

/**
 * Set `garden` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name is the title scene.
 */
export function stageShot(name, garden) {
  garden.reset();
  const state = garden.state;
  if (name === 'play') {
    runDays(garden, 8);
    // A Summer morning: the gardener stands over a young Moonberry, can in hand.
    state.cursor = { col: 4, row: 2 };
    state.tool = TOOL_WATER;
    const plot = garden.plotAt(5, 2);
    if (plot !== null && plot.crop === null) {
      state.cursor = { col: 5, row: 2 };
      state.selectedCrop = 'moonberry';
      state.tool = 'moonberry';
      garden.applyTool();
      state.tool = TOOL_WATER;
      state.cursor = { col: 5, row: 2 };
    }
    const pestPlot = garden.plotAt(2, 1);
    if (pestPlot !== null && pestPlot.crop !== null) pestPlot.pest = true;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'harvest') {
    runDays(garden, 19);
    // An Autumn morning heavy with ripe Ember Squash, basket in hand.
    state.cursor = { col: 3, row: 2 };
    state.tool = TOOL_HARVEST;
    const plot = garden.plotAt(3, 2);
    if (plot === null || plot.crop === null || cropStage(plot.crop, plot.growth) < 3) {
      const ripe = state.plots.find((candidate) => candidate.crop !== null && cropStage(candidate.crop, candidate.growth) === 3);
      if (ripe !== undefined) {
        const index = state.plots.indexOf(ripe);
        state.cursor = { col: index % GARDEN.cols, row: Math.floor(index / GARDEN.cols) };
      }
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    runDays(garden, 28);
    return { screen: SCREEN_OVER, best: state.score };
  }
  runDays(garden, 4);
  state.cursor = { col: 3, row: 2 };
  state.tool = TOOL_WATER;
  return { screen: SCREEN_TITLE, best: 0 };
}
