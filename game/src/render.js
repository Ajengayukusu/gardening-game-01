// Drawing only: the garden's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. The beds are the hero: soil, furrows and
// crops drawn leaf by leaf at four growth stages, a gardener with a watering
// can at the cursor, and a tidy frame of panels around them: the season's
// calendar on top, the seed shelf and harvest basket on the left, the day's
// message and the sleep button below.

import {
  CROPS,
  CROP_ORDER,
  DAYS_PER_SEASON,
  FIELD,
  FONT,
  GARDEN,
  GOAL_COINS,
  LAYOUT,
  PALETTE,
  SEASONS,
  SEASON_DAYS,
} from './config.js';
import { cropStage, sellPrice, TOOL_HARVEST, TOOL_WATER } from './garden.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Sidebar sections, in field coordinates. */
const SIDE = { x: 12, width: LAYOUT.sideBarWidth - 24 };
const SEED_ROWS = { y: 118, height: 62, gap: 6 };
const TOOL_BUTTONS = { y: 436, height: 52 };
const SLEEP_BUTTON = { x: 1072, y: 654, width: 184, height: 50 };

const SKY_BY_SEASON = ['#bfe3c8', '#cfeecb', '#f2d8a0', '#cdd9e8'];

/** The season index for a day, clamped to the year's last day so the year's end still shows Winter. */
function seasonIndexOf(day) {
  return Math.floor((Math.min(day, SEASON_DAYS) - 1) / DAYS_PER_SEASON) % SEASONS.length;
}

function plotRect(col, row) {
  return {
    x: GARDEN.x + col * (GARDEN.plotWidth + GARDEN.gap),
    y: GARDEN.y + row * (GARDEN.plotHeight + GARDEN.gap),
    width: GARDEN.plotWidth,
    height: GARDEN.plotHeight,
  };
}

function plotAtField(fx, fy) {
  const col = Math.floor((fx - GARDEN.x) / (GARDEN.plotWidth + GARDEN.gap));
  const row = Math.floor((fy - GARDEN.y) / (GARDEN.plotHeight + GARDEN.gap));
  if (col < 0 || col >= GARDEN.cols || row < 0 || row >= GARDEN.rows) return null;
  const rect = plotRect(col, row);
  if (fx > rect.x + rect.width || fy > rect.y + rect.height) return null;
  return { col, row };
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function leaf(x, y, length, angle, color) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(length / 2, 0, length / 2, length / 4.5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawStar(x, y, radius, color) {
  context.fillStyle = color;
  context.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const angle = (point / 10) * Math.PI * 2 - Math.PI / 2;
    const r = point % 2 === 0 ? radius : radius * 0.45;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (point === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
  context.fill();
}

function stem(x, baseY, topY, color) {
    context.strokeStyle = color;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, baseY);
    context.lineTo(x, topY);
    context.stroke();
  }

  /** One crop at its growth stage, rooted at (x, baseY) and about `size` tall. */
  function drawCrop(crop, stage, x, baseY, size, time) {
    const sway = Math.sin(time * 1.6 + x * 0.05) * 2;
    const topY = baseY - size;
    if (stage === 0) {
      leaf(x - 7, baseY - 8, 16, -0.6, crop.sprout);
      leaf(x + 7, baseY - 8, 16, 0.6, crop.sprout);
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.arc(x, baseY - 6, 3, 0, Math.PI * 2);
      context.fill();
      return;
    }
    stem(x, baseY, topY + size * 0.35, crop.leaf);
    leaf(x - 4, baseY - size * 0.35, size * 0.5, -0.7, crop.leaf);
    leaf(x + 4, baseY - size * 0.5, size * 0.5, 0.7, crop.leaf);
    if (stage === 1) {
      leaf(x - 3, baseY - size * 0.65, size * 0.45, -0.5, crop.leaf);
      leaf(x + 3, baseY - size * 0.7, size * 0.45, 0.5, crop.leaf);
      return;
    }
    if (crop.key === 'sunpetal') {
      stem(x, baseY, topY + 6, crop.leaf);
      leaf(x - 5, baseY - size * 0.55, size * 0.55, -0.6, crop.leaf);
      leaf(x + 5, baseY - size * 0.55, size * 0.55, 0.6, crop.leaf);
      const headX = x + sway;
      const headY = topY + 4;
      if (stage === 2) {
        context.fillStyle = crop.bloom;
        context.beginPath();
        context.arc(headX, headY, size * 0.2, 0, Math.PI * 2);
        context.fill();
      } else {
        for (let petal = 0; petal < 10; petal += 1) {
          const angle = (petal / 10) * Math.PI * 2;
          context.fillStyle = crop.bloom;
          context.beginPath();
          context.ellipse(headX + Math.cos(angle) * size * 0.26, headY + Math.sin(angle) * size * 0.26, size * 0.2, size * 0.11, angle, 0, Math.PI * 2);
          context.fill();
        }
        context.fillStyle = crop.bloomCore;
        context.beginPath();
        context.arc(headX, headY, size * 0.22, 0, Math.PI * 2);
        context.fill();
      }
    } else if (crop.key === 'moonberry') {
      const bushY = baseY - size * 0.45;
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.arc(x - 14, bushY + 6, 13, 0, Math.PI * 2);
      context.arc(x + 14, bushY + 6, 13, 0, Math.PI * 2);
      context.arc(x, bushY - 4, 15, 0, Math.PI * 2);
      context.fill();
      const berries = stage === 2 ? 3 : 6;
      for (let berry = 0; berry < berries; berry += 1) {
        const angle = (berry / berries) * Math.PI * 2 + 0.4;
        context.fillStyle = crop.bloom;
        context.beginPath();
        context.arc(x + Math.cos(angle) * 13, bushY + Math.sin(angle) * 10, stage === 2 ? 3.5 : 5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = crop.bloomCore;
        context.beginPath();
        context.arc(x + Math.cos(angle) * 13 - 1.5, bushY + Math.sin(angle) * 10 - 1.5, 1.6, 0, Math.PI * 2);
        context.fill();
      }
    } else if (crop.key === 'ember') {
      stem(x, baseY, topY + size * 0.4, crop.leaf);
      leaf(x - 6, baseY - size * 0.4, size * 0.6, -0.8, crop.leaf);
      leaf(x + 6, baseY - size * 0.4, size * 0.6, 0.8, crop.leaf);
      const squashY = baseY - size * 0.18;
      const radius = stage === 2 ? size * 0.2 : size * 0.3;
      context.fillStyle = crop.bloom;
      context.beginPath();
      context.ellipse(x + sway * 0.5, squashY, radius, radius * 0.85, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = crop.bloomCore;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + sway * 0.5, squashY - radius * 0.8);
      context.quadraticCurveTo(x + sway * 0.5 + 3, squashY - radius - 4, x + sway * 0.5 + 6, squashY - radius - 2);
      context.stroke();
      if (stage === 3) {
        context.fillStyle = '#ffd23e';
        context.beginPath();
        context.arc(x + sway * 0.5 - radius * 0.4, squashY - radius * 0.3, 3, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      // Cloudmint: soft puffs of pale mint.
      const puffY = baseY - size * 0.4;
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.arc(x - 12, puffY + 8, 11, 0, Math.PI * 2);
      context.arc(x + 12, puffY + 8, 11, 0, Math.PI * 2);
      context.arc(x, puffY - 2, 13, 0, Math.PI * 2);
      context.fill();
      const puffs = stage === 2 ? 2 : 4;
      for (let puff = 0; puff < puffs; puff += 1) {
        const angle = (puff / puffs) * Math.PI * 2 + 0.8;
        context.fillStyle = crop.bloom;
        context.beginPath();
        context.arc(x + Math.cos(angle) * 11, puffY + Math.sin(angle) * 8, 5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawWithered(x, baseY) {
    context.strokeStyle = '#8a7a5a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x, baseY);
    context.quadraticCurveTo(x - 8, baseY - 18, x - 14, baseY - 26);
    context.moveTo(x, baseY);
    context.quadraticCurveTo(x + 6, baseY - 14, x + 10, baseY - 30);
    context.stroke();
    context.fillStyle = '#a08c5f';
    context.beginPath();
    context.ellipse(x - 14, baseY - 26, 7, 3, -0.5, 0, Math.PI * 2);
    context.ellipse(x + 10, baseY - 30, 6, 3, 0.5, 0, Math.PI * 2);
    context.fill();
  }

  function drawGrub(x, y, time) {
    const wiggle = Math.sin(time * 6 + x) * 2;
    context.fillStyle = '#7a9a3a';
    for (let segment = 0; segment < 4; segment += 1) {
      context.beginPath();
      context.arc(x - 12 + segment * 8, y + Math.sin(time * 6 + segment) * 2, 6.5 - segment * 0.7, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#2e3a26';
    context.beginPath();
    context.arc(x - 15, y - 3 + wiggle * 0.3, 1.6, 0, Math.PI * 2);
    context.arc(x - 11, y - 3 + wiggle * 0.3, 1.6, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#7a9a3a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 16, y - 6);
    context.lineTo(x - 19, y - 11);
    context.moveTo(x - 12, y - 6);
    context.lineTo(x - 13, y - 12);
    context.stroke();
  }

  function drawGardener(state, time) {
    const rect = plotRect(state.cursor.col, state.cursor.row);
    const x = rect.x + 14;
    const y = rect.y + rect.height - 8;
    const bob = Math.sin(time * 2) * 1.5;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(x + 16, y + 2, 20, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Legs and apron.
    context.fillStyle = '#5a4632';
    context.fillRect(x + 8, y - 16, 6, 16);
    context.fillRect(x + 20, y - 16, 6, 16);
    context.fillStyle = PALETTE.gardenerShirt;
    roundRect(context, x + 4, y - 42 + bob, 28, 28, 8);
    context.fill();
    // Arm reaching toward the plot, holding the tool.
    context.strokeStyle = PALETTE.gardenerSkin;
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + 30, y - 34 + bob);
    context.lineTo(x + 46, y - 26 + bob);
    context.stroke();
    // Head and straw hat.
    context.fillStyle = PALETTE.gardenerSkin;
    context.beginPath();
    context.arc(x + 18, y - 50 + bob, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.gardenerHat;
    context.beginPath();
    context.ellipse(x + 18, y - 56 + bob, 18, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x + 18, y - 58 + bob, 10, Math.PI, 0);
    context.fill();
    // The tool in hand: a watering can, a basket, or a seed packet.
    if (state.tool === TOOL_WATER) {
      const canX = x + 48;
      const canY = y - 30 + bob;
      context.fillStyle = PALETTE.can;
      roundRect(context, canX, canY, 22, 15, 4);
      context.fill();
      context.fillStyle = PALETTE.canDark;
      context.fillRect(canX + 18, canY - 4, 8, 6);
      context.strokeStyle = PALETTE.canDark;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(canX + 22, canY + 4);
      context.lineTo(canX + 32, canY - 2);
      context.stroke();
      context.fillStyle = PALETTE.canDark;
      context.beginPath();
      context.arc(canX + 33, canY - 3, 4, 0, Math.PI * 2);
      context.fill();
      // Droplets falling from the spout onto the plot.
      context.fillStyle = PALETTE.water;
      for (let drop = 0; drop < 4; drop += 1) {
        const fall = ((time * 60 + drop * 17) % 40) / 40;
        context.beginPath();
        context.arc(canX + 34 + drop * 3, canY + 4 + fall * 26, 2.2, 0, Math.PI * 2);
        context.fill();
      }
    } else if (state.tool === TOOL_HARVEST) {
      context.fillStyle = '#b07a3e';
      roundRect(context, x + 44, y - 26 + bob, 24, 14, 4);
      context.fill();
      context.strokeStyle = '#8a5f2c';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x + 56, y - 26 + bob, 10, Math.PI, 0);
      context.stroke();
      context.fillStyle = '#ffd23e';
      context.beginPath();
      context.arc(x + 52, y - 28 + bob, 3.5, 0, Math.PI * 2);
      context.arc(x + 60, y - 28 + bob, 3.5, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = '#e8e0c8';
      roundRect(context, x + 44, y - 34 + bob, 16, 20, 3);
      context.fill();
      context.fillStyle = CROPS[state.selectedCrop].bloom;
      context.beginPath();
      context.arc(x + 52, y - 26 + bob, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawMoistureBar(x, y, width, moisture) {
    context.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(context, x, y, width, 6, 3);
    context.fill();
    const fill = Math.max(0, Math.min(1, moisture / 100));
    context.fillStyle = fill > 0.4 ? PALETTE.water : '#e8862e';
    if (fill > 0) {
      roundRect(context, x, y, width * fill, 6, 3);
      context.fill();
    }
  }

  function drawPlot(plot, col, row, state, hover, time) {
    const rect = plotRect(col, row);
    const wet = plot.moisture > 40;
    context.fillStyle = wet ? PALETTE.soilWet : PALETTE.soil;
    roundRect(context, rect.x, rect.y, rect.width, rect.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.furrow;
    context.lineWidth = 2;
    for (let furrow = 1; furrow <= 2; furrow += 1) {
      context.beginPath();
      context.moveTo(rect.x + 10, rect.y + (furrow * rect.height) / 3);
      context.lineTo(rect.x + rect.width - 10, rect.y + (furrow * rect.height) / 3);
      context.stroke();
    }
    const centreX = rect.x + rect.width / 2;
    const baseY = rect.y + rect.height - 14;
    if (plot.withered) drawWithered(centreX, baseY);
    else if (plot.crop !== null) drawCrop(plot.crop, cropStage(plot.crop, plot.growth), centreX, baseY, 52, time);
    if (plot.crop !== null && cropStage(plot.crop, plot.growth) === 3) {
      context.strokeStyle = 'rgba(255,210,62,0.9)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(centreX, baseY - 26, 34, 0, Math.PI * 2);
      context.stroke();
    }
    if (plot.crop !== null) drawMoistureBar(rect.x + 10, rect.y + rect.height - 8, rect.width - 20, plot.moisture);
    if (plot.pest) drawGrub(centreX + 18, rect.y + 24, time);
    if (plot.sparkle > 0) {
      context.fillStyle = `rgba(255,243,176,${Math.min(1, plot.sparkle)})`;
      for (let spark = 0; spark < 5; spark += 1) {
        const angle = (spark / 5) * Math.PI * 2 + time;
        context.beginPath();
        context.arc(centreX + Math.cos(angle) * 26, baseY - 24 + Math.sin(angle) * 16, 2.4, 0, Math.PI * 2);
        context.fill();
      }
    }
    const isCursor = state.cursor.col === col && state.cursor.row === row;
    const isHover = hover !== null && hover.col === col && hover.row === row;
    if (isCursor || isHover) {
      context.strokeStyle = isCursor ? '#ffffff' : 'rgba(255,255,255,0.55)';
      context.lineWidth = isCursor ? 3 : 2;
      roundRect(context, rect.x + 1.5, rect.y + 1.5, rect.width - 3, rect.height - 3, 10);
      context.stroke();
    }
  }

  function drawWeatherIcon(kind, x, y) {
    if (kind === 'sunny') {
      context.fillStyle = '#f2c94c';
      context.beginPath();
      context.arc(x, y, 10, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#f2c94c';
      context.lineWidth = 2.5;
      for (let ray = 0; ray < 8; ray += 1) {
        const angle = (ray / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(x + Math.cos(angle) * 13, y + Math.sin(angle) * 13);
        context.lineTo(x + Math.cos(angle) * 18, y + Math.sin(angle) * 18);
        context.stroke();
      }
    } else if (kind === 'cloudy') {
      context.fillStyle = '#e8e8e8';
      context.beginPath();
      context.arc(x - 8, y + 2, 8, 0, Math.PI * 2);
      context.arc(x + 2, y - 3, 10, 0, Math.PI * 2);
      context.arc(x + 10, y + 3, 7, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = '#b8c8d8';
      context.beginPath();
      context.arc(x - 8, y - 2, 8, 0, Math.PI * 2);
      context.arc(x + 2, y - 7, 10, 0, Math.PI * 2);
      context.arc(x + 10, y - 1, 7, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.water;
      for (let drop = 0; drop < 3; drop += 1) {
        context.beginPath();
        context.arc(x - 8 + drop * 8, y + 10, 2.4, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawTopBar(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, LAYOUT.topBarHeight);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, LAYOUT.topBarHeight - 3, FIELD.width, 3);
    text('Sunpetal Acres', 20, 42, 30, PALETTE.text, 'left', '700 ');
    context.fillStyle = PALETTE.coin;
    context.beginPath();
    context.arc(292, 32, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#a87608';
    text('¢', 292, 37, 16, '#a87608', 'center', '700 ');
    text(`${state.coins}`, 312, 42, 28, PALETTE.text, 'left', '700 ');
    text('coins', 312 + String(state.coins).length * 16 + 8, 42, 16, PALETTE.muted, 'left');
    // Energy left for the day: every plant, water and harvest spends one.
    text(`Energy ${state.energy}`, 428, 42, 18, state.energy === 0 ? PALETTE.danger : PALETTE.text, 'left', '700 ');
    const seasonIndex = seasonIndexOf(state.day);
    text(`Day ${Math.min(state.day, SEASON_DAYS)} of ${SEASON_DAYS} · ${SEASONS[seasonIndex]}`, 680, 28, 19, PALETTE.text, 'center', '700 ');
    text(`Earned ${state.earned} · Goal ${GOAL_COINS}`, 680, 50, 15, PALETTE.muted, 'center');
    const goalWidth = 150;
    const goalX = 680 - goalWidth / 2;
    context.fillStyle = '#e3dcc2';
    roundRect(context, goalX, 58, goalWidth, 5, 2.5);
    context.fill();
    context.fillStyle = PALETTE.gold;
    roundRect(context, goalX, 58, goalWidth * Math.min(1, state.earned / GOAL_COINS), 5, 2.5);
    context.fill();
    // The season calendar: four seasons, seven day dots each, today ringed.
    const calX = 830;
    for (let season = 0; season < SEASONS.length; season += 1) {
      const groupX = calX + season * 84;
      text(SEASONS[season].slice(0, 3), groupX + 34, 22, 13, season === seasonIndex ? PALETTE.text : PALETTE.muted, 'center', season === seasonIndex ? '700 ' : '');
      for (let day = 0; day < DAYS_PER_SEASON; day += 1) {
        const dayNumber = season * DAYS_PER_SEASON + day + 1;
        const dotX = groupX + 8 + day * 9;
        const dotY = 40;
        if (dayNumber < state.day) {
          context.fillStyle = PALETTE.gold;
          context.beginPath();
          context.arc(dotX, dotY, 4, 0, Math.PI * 2);
          context.fill();
        } else if (dayNumber === state.day) {
          context.fillStyle = '#ffffff';
          context.beginPath();
          context.arc(dotX, dotY, 6, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = PALETTE.danger;
          context.beginPath();
          context.arc(dotX, dotY, 3.5, 0, Math.PI * 2);
          context.fill();
        } else {
          context.fillStyle = '#cfc6a4';
          context.beginPath();
          context.arc(dotX, dotY, 3.5, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    drawWeatherIcon(state.weather, 1188, 34);
    text(state.weather, 1206, 39, 14, PALETTE.muted, 'left');
  }

  function drawSeedRow(state, key, index) {
    const crop = CROPS[key];
    const y = SEED_ROWS.y + index * (SEED_ROWS.height + SEED_ROWS.gap);
    const selected = state.tool !== TOOL_WATER && state.tool !== TOOL_HARVEST && state.selectedCrop === key;
    context.fillStyle = selected ? '#fff3b0' : '#ffffff';
    roundRect(context, SIDE.x, y, SIDE.width, SEED_ROWS.height, 10);
    context.fill();
    context.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
    context.lineWidth = selected ? 2.5 : 1.5;
    roundRect(context, SIDE.x, y, SIDE.width, SEED_ROWS.height, 10);
    context.stroke();
    drawCrop(crop, 3, SIDE.x + 30, y + 50, 34, 0);
    const inSeason = crop.favourite === SEASONS[seasonIndexOf(state.day)];
    text(`${index + 1} · ${crop.name}`, SIDE.x + 56, y + 24, 17, PALETTE.text, 'left', '700 ');
    if (inSeason) {
      const nameWidth = context.measureText(`${index + 1} · ${crop.name}`).width;
      drawStar(SIDE.x + 56 + nameWidth + 12, y + 18, 7, PALETTE.gold);
    }
    text(`${crop.cost}¢ · ${crop.growDays}d · sells ${sellPrice(crop, state.day)}¢`, SIDE.x + 56, y + 45, 13, PALETTE.muted, 'left');
    text(`× ${state.seeds[key]}`, SIDE.x + SIDE.width - 12, y + 24, 17, PALETTE.text, 'right', '700 ');
  }

  function drawSideBar(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, 8, 76, LAYOUT.sideBarWidth, 580, 14);
    context.fill();
    text('Seed shelf', SIDE.x, 106, 18, PALETTE.text, 'left', '700 ');
    text('Click or press 1-4', SIDE.x + SIDE.width, 106, 12, PALETTE.muted, 'right');
    for (let index = 0; index < CROP_ORDER.length; index += 1) drawSeedRow(state, CROP_ORDER[index], index);
    text('Tools', SIDE.x, 424, 18, PALETTE.text, 'left', '700 ');
    const tools = [
      { key: TOOL_WATER, label: 'Q · Water can', active: state.tool === TOOL_WATER },
      { key: TOOL_HARVEST, label: 'E · Harvest', active: state.tool === TOOL_HARVEST },
    ];
    for (let index = 0; index < tools.length; index += 1) {
      const x = SIDE.x + index * (SIDE.width / 2 + 4);
      const width = SIDE.width / 2 - 4;
      context.fillStyle = tools[index].active ? '#fff3b0' : '#ffffff';
      roundRect(context, x, TOOL_BUTTONS.y, width, TOOL_BUTTONS.height, 10);
      context.fill();
      context.strokeStyle = tools[index].active ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = tools[index].active ? 2.5 : 1.5;
      roundRect(context, x, TOOL_BUTTONS.y, width, TOOL_BUTTONS.height, 10);
      context.stroke();
      text(tools[index].label, x + width / 2, TOOL_BUTTONS.y + 32, 14, PALETTE.text, 'center', '700 ');
    }
    text('Harvest basket', SIDE.x, 522, 18, PALETTE.text, 'left', '700 ');
    let basketY = 546;
    for (const key of CROP_ORDER) {
      const crop = CROPS[key];
      context.fillStyle = crop.bloom;
      context.beginPath();
      context.arc(SIDE.x + 8, basketY - 5, 5, 0, Math.PI * 2);
      context.fill();
      text(`${crop.plural}: ${state.harvested[key]}`, SIDE.x + 22, basketY, 15, PALETTE.text, 'left');
      basketY += 24;
    }
    text(`Total harvests: ${state.harvestCount}`, SIDE.x, basketY + 4, 14, PALETTE.muted, 'left');
  }

  function drawBottomBar(state, dayProgress) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, FIELD.height - LAYOUT.bottomBarHeight, FIELD.width, LAYOUT.bottomBarHeight);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, FIELD.height - LAYOUT.bottomBarHeight, FIELD.width, 3);
    const message = state.message || 'Plant seeds, water them, harvest when ripe. Press N to sleep until dawn.';
    context.fillStyle = state.messageKind === 'bad' ? PALETTE.danger : PALETTE.text;
    context.font = `16px ${FONT}`;
    context.textAlign = 'left';
    context.fillText(message, 20, FIELD.height - 24);
    // Daylight left in the day.
    context.fillStyle = '#e3dcc2';
    roundRect(context, 20, FIELD.height - 14, 300, 6, 3);
    context.fill();
    context.fillStyle = PALETTE.gold;
    roundRect(context, 20, FIELD.height - 14, 300 * dayProgress, 6, 3);
    context.fill();
    text('daylight', 328, FIELD.height - 8, 12, PALETTE.muted, 'left');
    // Sleep button.
    context.fillStyle = '#4f8f5a';
    roundRect(context, SLEEP_BUTTON.x, SLEEP_BUTTON.y, SLEEP_BUTTON.width, SLEEP_BUTTON.height, 12);
    context.fill();
    text('Sleep until dawn  (N)', SLEEP_BUTTON.x + SLEEP_BUTTON.width / 2, SLEEP_BUTTON.y + 31, 16, '#ffffff', 'center', '700 ');
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20,30,20,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, width, height, 18);
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', '700 ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 122 + index * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, '#4f8f5a', 'center', '700 ');
  }

  function drawField(state, hover, time) {
    const seasonIndex = seasonIndexOf(state.day);
    context.fillStyle = SKY_BY_SEASON[seasonIndex];
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Grass around the beds.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, LAYOUT.topBarHeight, FIELD.width, FIELD.height - LAYOUT.topBarHeight - LAYOUT.bottomBarHeight);
    context.fillStyle = PALETTE.grassDark;
    for (let tuft = 0; tuft < 40; tuft += 1) {
      const tx = 268 + ((tuft * 173) % 980);
      const ty = 84 + ((tuft * 97) % 500);
      context.fillRect(tx, ty, 3, 7);
    }
    for (let row = 0; row < GARDEN.rows; row += 1) {
      for (let col = 0; col < GARDEN.cols; col += 1) {
        drawPlot(state.plots[row * GARDEN.cols + col], col, row, state, hover, time);
      }
    }
    drawGardener(state, time);
  }

  /** Paint one frame: the field, the frame panels, then a screen panel when needed. */
  function draw(state, screen, best, ui) {
    const time = ui.time || 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, ui.hover || null, time);
    drawTopBar(state);
    drawSideBar(state);
    drawBottomBar(state, ui.dayProgress || 0);
    if (screen === SCREEN_TITLE) {
      drawPanel('Sunpetal Acres', [
        'Grow a garden through four seasons in 28 days.',
        'Plant seeds, water the soil, shoo the grubs, harvest ripe crops.',
        'Crops in their favourite season grow faster and sell for more.',
        `Earn ${GOAL_COINS} coins by the end of Winter to win the year.`,
        best > 0 ? `Best year so far: ${best} points.` : '',
      ].filter((line) => line !== ''), 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits for you.', 'The sun holds still over the beds.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The year is done', [
        `Coins earned: ${state.earned}  ·  Harvests: ${state.harvestCount}`,
        `Lost to grubs: ${state.lostToPests}  ·  Withered: ${state.witheredCount}`,
        `Score: ${state.score} points — ${state.rating}`,
        best > 0 ? `Best year: ${best} points.` : '',
      ].filter((line) => line !== ''), 'Press R or click to plant a new year');
    }
  }

  /** Client pixels to field coordinates, or null outside the playfield. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const fx = (clientX - rect.left - view.x) / view.scale;
    const fy = (clientY - rect.top - view.y) / view.scale;
    if (fx < 0 || fy < 0 || fx > FIELD.width || fy > FIELD.height) return null;
    return { x: fx, y: fy };
  }

  /** What a click at field coordinates means: a plot, a seed row, a tool, sleep, or nothing. */
  function hitTest(fx, fy) {
    if (fx >= SLEEP_BUTTON.x && fx <= SLEEP_BUTTON.x + SLEEP_BUTTON.width && fy >= SLEEP_BUTTON.y && fy <= SLEEP_BUTTON.y + SLEEP_BUTTON.height) return { type: 'sleep' };
    for (let index = 0; index < CROP_ORDER.length; index += 1) {
      const y = SEED_ROWS.y + index * (SEED_ROWS.height + SEED_ROWS.gap);
      if (fx >= SIDE.x && fx <= SIDE.x + SIDE.width && fy >= y && fy <= y + SEED_ROWS.height) return { type: 'seed', crop: CROP_ORDER[index] };
    }
    for (let index = 0; index < 2; index += 1) {
      const x = SIDE.x + index * (SIDE.width / 2 + 4);
      if (fx >= x && fx <= x + SIDE.width / 2 - 4 && fy >= TOOL_BUTTONS.y && fy <= TOOL_BUTTONS.y + TOOL_BUTTONS.height) {
        return { type: 'tool', tool: index === 0 ? TOOL_WATER : TOOL_HARVEST };
      }
    }
    const plot = plotAtField(fx, fy);
    if (plot !== null) return { type: 'plot', col: plot.col, row: plot.row };
    return null;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField, hitTest };
}
