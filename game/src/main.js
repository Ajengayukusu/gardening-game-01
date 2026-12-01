// Boot and the one loop: input is read every frame, the garden advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and the year's end. Sleeping ends the day at once; the day
// clock only shows how much daylight is left.
//
// ?seed=N fixes the weather and grubs. ?shot=start|play|harvest|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, CROP_ORDER, CROPS, DAY_LENGTH_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createGarden,
  EVENT_DENIED,
  EVENT_HARVEST,
  EVENT_PEST,
  EVENT_PLANT,
  EVENT_SHOO,
  EVENT_WATER,
  EVENT_WITHER,
  TOOL_HARVEST,
  TOOL_WATER,
} from './garden.js';
import {
  ACTION_BUY,
  ACTION_CONFIRM,
  ACTION_PAUSE,
  ACTION_RESTART,
  ACTION_SLEEP,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, scene.best, { time: 1.2, dayProgress: 0.4, hover: null, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const state = garden.state;
  const input = createInput(canvas, (dx, dy) => {
    if (screen !== SCREEN_PLAY) return;
    state.cursor.col = Math.min(7, Math.max(0, state.cursor.col + dx));
    state.cursor.row = Math.min(4, Math.max(0, state.cursor.row + dy));
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and the day's news.
  function announce(message) {
    status.textContent = message;
  }

  function playEventSound(events) {
    if (events & EVENT_PLANT) sound.plant();
    else if (events & EVENT_WATER) sound.water();
    else if (events & EVENT_HARVEST) sound.harvest();
    else if (events & EVENT_SHOO) sound.shoo();
    else if (events & EVENT_DENIED) sound.denied();
    if (events & EVENT_PEST) sound.pest();
    if (events & EVENT_WITHER) sound.wither();
  }

  function startGame() {
    garden.reset();
    accumulator = 0;
    elapsed = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest when ripe. Press N to sleep until dawn.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`The year is done. Score ${state.score}. ${state.rating}. Best ${best}.`);
  }

  function sleep() {
    const events = garden.endDay();
    playEventSound(events);
    sound.dawn();
    announce(state.message);
    if (state.over) endYear();
  }

  function applyToolAtCursor() {
    const events = garden.applyTool();
    playEventSound(events);
    if (events !== 0) announce(state.message);
  }

  function selectTool(request) {
    if (request === TOOL_WATER || request === TOOL_HARVEST) {
      state.tool = request;
      sound.click();
    } else if (CROP_ORDER.includes(request)) {
      state.selectedCrop = request;
      state.tool = request;
      sound.click();
      announce(`${CROPS[request].name} seeds selected. ${CROPS[request].blurb}`);
    }
  }

  function hoverPlot() {
    const pointer = input.pointer();
    if (!pointer.inside) return null;
    const field = renderer.toField(pointer.x, pointer.y);
    if (field === null) return null;
    const hit = renderer.hitTest(field.x, field.y);
    if (hit !== null && hit.type === 'plot') return { col: hit.col, row: hit.row };
    return null;
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      sound.unlock();
      const field = renderer.toField(click.x, click.y);
      if (field === null) continue;
      const hit = renderer.hitTest(field.x, field.y);
      if (hit === null) continue;
      if (screen === SCREEN_TITLE) {
        startGame();
        return;
      }
      if (screen === SCREEN_OVER) {
        startGame();
        return;
      }
      if (screen !== SCREEN_PLAY) continue;
      if (hit.type === 'plot') {
        state.cursor = { col: hit.col, row: hit.row };
        applyToolAtCursor();
      } else if (hit.type === 'seed') {
        selectTool(hit.crop);
      } else if (hit.type === 'tool') {
        selectTool(hit.tool);
      } else if (hit.type === 'sleep') {
        sleep();
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolRequest = input.takeToolRequest();
    if (toolRequest !== null && screen === SCREEN_PLAY) selectTool(toolRequest);
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) applyToolAtCursor();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_SLEEP && screen === SCREEN_PLAY) sleep();
    if (actions & ACTION_BUY && screen === SCREEN_PLAY) {
      const bought = garden.buySeed(state.selectedCrop);
      if (bought) {
        sound.click();
        announce(`Bought a ${CROPS[state.selectedCrop].name} seed.`);
      } else {
        sound.denied();
        announce(`Need ${CROPS[state.selectedCrop].cost} coins for a ${CROPS[state.selectedCrop].name} seed.`);
      }
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    garden.step(STEP);
    elapsed += STEP;
    if (elapsed >= DAY_LENGTH_SECONDS) {
      // Daylight runs out: the gardener must sleep to go on.
      announce('Night has fallen. Press N or the sleep button to sleep until dawn.');
      elapsed = DAY_LENGTH_SECONDS;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const hover = screen === SCREEN_PLAY ? hoverPlot() : null;
    renderer.draw(state, screen, best, {
      time: now / 1000,
      dayProgress: Math.min(1, elapsed / DAY_LENGTH_SECONDS),
      hover,
      muted: sound.isMuted(),
    });
  }

  // Leaving the tab pauses a running game rather than letting daylight burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  // Mute with M, anywhere.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
  });

  announce('Sunpetal Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
