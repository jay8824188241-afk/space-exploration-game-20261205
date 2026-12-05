// Starfall Cartographer — entry point. Wires the sector, ship, mission
// systems, input, audio and renderer into one loop, and owns the mode
// machine: title -> playing -> (paused | chart) -> ended.

import { VIEW, HAZARD } from './config.js';
import { generateSector } from './world.js';
import { makeShip, stepShip } from './ship.js';
import { makeMission, stepMission, logFind } from './systems.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeCamera, updateCamera, render } from './render.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const shotName = params.get('shot');

function newGame(seed) {
  const sector = generateSector(seed);
  const ship = makeShip(sector.home.x, sector.home.y - 300);
  const mission = makeMission(sector);
  logFind(mission, 'Survey begun', 'Chart 10 sites. Depots (+) keep you flying; the far edge pays best.', 'find');
  return {
    sector,
    ship,
    mission,
    camera: makeCamera(),
    particles: [],
    floaters: [],
    time: 0,
    mode: 'title',
    scanTickAt: 0,
    hazardTickAt: 0,
    depotWas: null,
  };
}

let game;
let shotFrozen = false;
if (shotName) {
  game = buildShotScene(shotName, Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 7);
  if (!game.cameraPreset) {
    game.camera = makeCamera();
    updateCamera(game.camera, game.ship);
  }
  shotFrozen = true;
} else {
  const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : Math.floor(Math.random() * 900000) + 1000;
  game = newGame(seed);
}

const input = makeInput(canvas, VIEW);
const audio = makeAudio();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 40 + Math.random() * 130;
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: 1.6 + Math.random() * 2.6,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }
}

function stepParticles(dt) {
  for (const p of game.particles) {
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floaters) {
    f.y -= 22 * dt;
    f.life -= dt;
  }
  game.floaters = game.floaters.filter((f) => f.life > 0);
}

function startSurvey() {
  audio.unlock();
  if (game.mode === 'title') {
    game.mode = 'playing';
    announce('Survey started. Fly to a planet and hold E to scan it.');
  } else if (game.mode === 'ended') {
    game = newGame(Math.floor(Math.random() * 900000) + 1000);
    game.mode = 'playing';
  }
}

function handleModeKeys() {
  if (input.wasPressed('enter') || input.wasPressed('mouse')) {
    if (game.mode === 'title' || game.mode === 'ended') startSurvey();
  }
  if (input.wasPressed('p') || input.wasPressed('escape')) {
    if (game.mode === 'playing') game.mode = 'paused';
    else if (game.mode === 'paused') game.mode = 'playing';
    else if (game.mode === 'chart') game.mode = 'playing';
  }
  if (input.wasPressed('m')) {
    if (game.mode === 'playing') game.mode = 'chart';
    else if (game.mode === 'chart') game.mode = 'playing';
  }
  if (input.wasPressed('h') && game.mode === 'playing') game.mode = 'title';
  if (input.wasPressed('r') && (game.mode === 'ended' || game.mode === 'paused')) {
    game = newGame(Math.floor(Math.random() * 900000) + 1000);
    game.mode = 'playing';
  }
}

function simulate(dt) {
  game.time += dt;
  updateCamera(game.camera, game.ship);
  if (game.mode !== 'playing') {
    stepParticles(dt);
    audio.engine(false, false);
    return;
  }
  const controls = input.read(game.camera, game.ship);
  const extraDrag = game.mission.inAsteroids ? HAZARD.asteroidDrag : 0;
  stepShip(game.ship, controls, dt, extraDrag);
  const events = stepMission(game.mission, game.ship, dt, controls.scanning);
  audio.engine(game.ship.thrusting, game.ship.boosting);

  if (game.mission.scanTarget && game.time - game.scanTickAt > 0.16) {
    game.scanTickAt = game.time;
    audio.scanTick(game.mission.scanProgress);
  }
  if (events.hazardTick && game.time - game.hazardTickAt > 0.5) {
    game.hazardTickAt = game.time;
    audio.hazard();
  }
  if (game.mission.atDepot && game.depotWas !== game.mission.atDepot) audio.depot();
  game.depotWas = game.mission.atDepot;

  if (events.scanned) {
    const site = events.scanned;
    burst(site.x, site.y, site.type === 'anomaly' ? '#e3b3ff' : '#7dffb0', 34);
    game.floaters.push({
      x: site.x,
      y: site.y - site.radius - 30,
      text: '+' + site.dataValue + ' DATA',
      color: '#ffd97c',
      life: 1.6,
      maxLife: 1.6,
    });
    audio.discovery();
    announce('Charted ' + site.name + '. ' + game.mission.charted + ' of 10 sites charted.');
  }

  if (game.mission.outcome) {
    game.mode = 'ended';
    if (game.mission.outcome === 'won') audio.fanfare();
    else audio.lose();
    announce(game.mission.outcome === 'won' ? 'Sector charted. You win.' : 'Survey over.');
  }
  stepParticles(dt);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!shotFrozen) {
    handleModeKeys();
    simulate(dt);
    input.endFrame();
  }
  // letterbox the 1280x720 view into the window
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const ox = (canvas.width - VIEW.width * scale) / 2;
  const oy = (canvas.height - VIEW.height * scale) / 2;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  render(ctx, game);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for headless checks: the live game object, read-only use.
window.starfall = { get game() { return game; }, VIEW };
