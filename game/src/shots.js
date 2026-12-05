// Screenshot scenes: deterministic mid-survey states so the four hand-in
// screenshots show the game at its most complete — ship, planets, resource
// gauges and a populated discovery log in every frame. Opened with
// ?shot=cover|scan|chart|end&seed=N; normal play never touches this file's
// staging, only the same simulation the player gets.

import { generateSector } from './world.js';
import { makeShip } from './ship.js';
import { makeMission, completeScan, logFind } from './systems.js';
import { WORLD } from './config.js';

function stagedGame(seed) {
  const sector = generateSector(seed);
  const ship = makeShip(sector.home.x, sector.home.y - 320);
  const mission = makeMission(sector);
  return { sector, ship, mission, particles: [], floaters: [], time: 12.5, mode: 'playing', camera: { x: 0, y: 0 } };
}

function chartFirst(game, count) {
  const sites = game.sector.planets.slice(0, count);
  sites.forEach((site, i) => {
    game.mission.elapsed = 95 + i * 130;
    completeScan(game.mission, game.ship, site);
  });
  game.mission.elapsed = 95 + count * 130;
}

export function buildShotScene(name, seed) {
  const game = stagedGame(seed);
  const { sector, ship, mission } = game;

  if (name === 'cover') {
    // Mid-survey: five sites charted, ship gliding toward a ringed giant
    // with a depot in frame and the log full of finds.
    chartFirst(game, 5);
    const giant = sector.planets.find((p) => p.kind.startsWith('giant') && !p.charted) || sector.planets[6];
    // Frame the giant clear of the log panel: ship up-left, giant low-right.
    ship.x = giant.x - giant.radius - 230;
    ship.y = giant.y - 170;
    ship.angle = Math.atan2(giant.y - ship.y, giant.x - ship.x);
    ship.vx = 90;
    ship.vy = 40;
    ship.thrusting = true;
    ship.fuel = 62;
    ship.hull = 84;
    mission.nearestSite = giant;
    mission.nearestDistance = 230;
    for (let i = 0; i < 26; i++) {
      ship.trail.push({ x: ship.x - i * 6.5, y: ship.y - i * 3.4, thrusting: true, boosting: i < 6 });
    }
    logFind(mission, 'Course set', 'Next: ' + giant.name + ', a ringed giant worth ' + giant.dataValue + ' data.', 'find');
    game.floaters.push({ x: giant.x, y: giant.y - giant.radius - 40, text: giant.name.toUpperCase(), color: '#ffd97c', life: 2, maxLife: 2 });
    return game;
  }

  if (name === 'scan') {
    // The scan moment: beam locked on a crystal world inside a radiation
    // fringe, ring two-thirds closed, hazard warning on the HUD.
    chartFirst(game, 3);
    const crystal = sector.planets.find((p) => p.kind === 'crystal' && !p.charted) || sector.planets[4];
    ship.x = crystal.x - crystal.radius - 130;
    ship.y = crystal.y + 60;
    ship.angle = Math.atan2(crystal.y - ship.y, crystal.x - ship.x);
    ship.fuel = 44;
    ship.hull = 71;
    mission.scanTarget = crystal;
    mission.scanProgress = 0.68;
    mission.nearestSite = crystal;
    mission.nearestDistance = 130;
    mission.inRadiation = true;
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4;
      const ringR = crystal.radius + 34 + (i % 5) * 10;
      game.particles.push({
        x: crystal.x + Math.cos(a) * ringR,
        y: crystal.y + Math.sin(a) * ringR - 14,
        r: 2 + (i % 3),
        color: '#7cdcff',
        life: 1,
        maxLife: 1,
      });
    }
    return game;
  }

  if (name === 'chart') {
    // The sector chart overlay: the whole map, charted sites ticked green,
    // hazards and depots marked — the route-planning heart of the game.
    chartFirst(game, 6);
    const anomaly = sector.anomalies[0];
    if (anomaly) completeScan(mission, ship, anomaly);
    ship.x = sector.home.x + 700;
    ship.y = sector.home.y - 500;
    ship.angle = -0.6;
    ship.fuel = 57;
    ship.hull = 88;
    game.mode = 'chart';
    return game;
  }

  if (name === 'end') {
    // Victory: the tenth site charted, report card over the living map.
    chartFirst(game, 9);
    const last = sector.anomalies[0] || sector.planets[10];
    completeScan(mission, ship, last);
    mission.elapsed = 742;
    // Keep the ship visible beside the report card, not behind it: preset
    // the camera so the ship sits low-left and the final site glows above
    // the card's right edge.
    ship.x = last.x - last.radius - 500;
    ship.y = last.y + 320;
    ship.angle = Math.atan2(last.y - ship.y, last.x - ship.x);
    ship.thrusting = true;
    for (let i = 0; i < 18; i++) {
      ship.trail.push({ x: ship.x - i * 6, y: ship.y + i * 3.6, thrusting: true, boosting: false });
    }
    game.camera = { x: ship.x - 250, y: ship.y - 580 };
    game.cameraPreset = true;
    ship.fuel = 38;
    ship.hull = 76;
    game.mode = 'ended';
    for (let i = 0; i < 40; i++) {
      game.particles.push({
        x: last.x + Math.cos(i * 1.7) * (40 + (i % 7) * 16),
        y: last.y + Math.sin(i * 1.7) * (40 + (i % 7) * 16),
        r: 2 + (i % 4),
        color: i % 3 === 0 ? '#ffd97c' : '#7dffb0',
        life: 1,
        maxLife: 1,
      });
    }
    return game;
  }

  // title: ship at home, sector fresh
  ship.y = sector.home.y - 300;
  ship.angle = -Math.PI / 2;
  game.mode = 'title';
  return game;
}

export const SHOT_NAMES = ['cover', 'scan', 'chart', 'end'];
export { WORLD };
