// Headless rules test: an autopilot flies the real ship/systems code —
// thrust, drift, scanning, depots, hazards — and must be able to win.
// Run: node test.mjs
import { generateSector, allSites } from './game/src/world.js';
import { makeShip, stepShip } from './game/src/ship.js';
import { makeMission, stepMission, finalScore } from './game/src/systems.js';
import { SCAN, HAZARD, WORLD } from './game/src/config.js';
import { distance } from './game/src/random.js';

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}

// World shape
const sector = generateSector(7);
check('sector has planets', sector.planets.length >= 12, sector.planets.length + ' planets');
check('sector has anomalies', sector.anomalies.length >= 4, sector.anomalies.length + ' anomalies');
check('sector has depots', sector.depots.length >= 2, sector.depots.length + ' depots');
check('enough sites to win', allSites(sector).length >= WORLD.chartGoal + 4, allSites(sector).length + ' sites');
check('world is deterministic', JSON.stringify(generateSector(7).planets[0]) === JSON.stringify(sector.planets[0]));

// Flight model: thrust moves the ship and burns fuel; drift decays.
{
  const ship = makeShip(1000, 1000);
  const fuel0 = ship.fuel;
  for (let i = 0; i < 60; i++) stepShip(ship, { strafeX: 0, strafeY: 0, mainThrust: true, boost: false, aimAngle: 0 }, 1 / 60, 0);
  check('thrust accelerates east', ship.x > 1040 && ship.vx > 40, 'x=' + ship.x.toFixed(0) + ' vx=' + ship.vx.toFixed(0));
  check('thrust burns fuel', ship.fuel < fuel0 - 1, 'fuel ' + fuel0 + ' -> ' + ship.fuel.toFixed(1));
  const speedAfterThrust = Math.hypot(ship.vx, ship.vy);
  for (let i = 0; i < 120; i++) stepShip(ship, { strafeX: 0, strafeY: 0, mainThrust: false, boost: false, aimAngle: 0 }, 1 / 60, 0);
  check('drift decays without thrust', Math.hypot(ship.vx, ship.vy) < speedAfterThrust * 0.6);
  const boostShip = makeShip(1000, 1000);
  for (let i = 0; i < 60; i++) stepShip(boostShip, { strafeX: 0, strafeY: 0, mainThrust: true, boost: true, aimAngle: 0 }, 1 / 60, 0);
  check('boost burns more fuel', boostShip.fuel < ship.fuel, 'boost fuel=' + boostShip.fuel.toFixed(1));
}

// Scan rule: in range + scanning completes; out of range resets.
{
  const s2 = generateSector(11);
  const ship = makeShip(s2.home.x, s2.home.y);
  const mission = makeMission(s2);
  const target = s2.planets[0];
  ship.x = target.x + target.radius + 100;
  ship.y = target.y;
  let scanned = null;
  for (let i = 0; i < 200 && !scanned; i++) {
    const ev = stepMission(mission, ship, 1 / 30, true);
    scanned = ev.scanned;
  }
  check('scan completes in range', scanned === target && target.charted, 'charted=' + mission.charted);
  check('scan pays data', mission.data >= target.dataValue, 'data=' + mission.data);
  check('scan writes the log', mission.log.length === 1 && mission.log[0].title.includes(target.name));
  ship.x = target.x + 2000;
  stepMission(mission, ship, 1 / 30, true);
  check('scan resets out of range', mission.scanProgress === 0 && mission.scanTarget === null);
}

// Depot + hazard rules
{
  const s3 = generateSector(3);
  const ship = makeShip(s3.depots[0].x, s3.depots[0].y);
  ship.fuel = 20;
  ship.hull = 40;
  const mission = makeMission(s3);
  for (let i = 0; i < 60; i++) stepMission(mission, ship, 1 / 30, false);
  check('depot refills fuel and hull', ship.fuel > 45 && ship.hull > 50, 'fuel=' + ship.fuel.toFixed(0) + ' hull=' + ship.hull.toFixed(0));
  const zone = s3.radiationZones[0];
  ship.x = zone.x;
  ship.y = zone.y;
  ship.hull = 90;
  for (let i = 0; i < 60; i++) stepMission(mission, ship, 1 / 30, false);
  check('radiation drains hull', ship.hull < 86, 'hull=' + ship.hull.toFixed(1));
  ship.hull = 0.01;
  stepMission(mission, ship, 1 / 30, false);
  check('hull zero loses', mission.outcome === 'lost-hull');
}

// Full autopilot playthrough: steer to sites, brake, scan, refuel, win.
{
  const s4 = generateSector(7);
  const ship = makeShip(s4.home.x, s4.home.y - 300);
  const mission = makeMission(s4);
  const dt = 1 / 30;
  let steps = 0;
  const maxSteps = 30 * 60 * 25;
  while (!mission.outcome && steps < maxSteps) {
    steps++;
    let goal = null;
    let wantScan = false;
    if (ship.fuel < 34 || ship.hull < 30) {
      let best = Infinity;
      for (const d of s4.depots) {
        const dist = distance(ship.x, ship.y, d.x, d.y);
        if (dist < best) { best = dist; goal = d; }
      }
      if (best < 120 && ship.fuel < 92) goal = null; // sit and refill
    }
    if (!goal && !(ship.fuel < 34 || ship.hull < 30)) {
      let best = Infinity;
      for (const site of allSites(s4)) {
        if (site.charted) continue;
        const dist = distance(ship.x, ship.y, site.x, site.y);
        if (dist < best) { best = dist; goal = site; }
      }
      if (goal && best - goal.radius <= SCAN.range) wantScan = true;
    }
    let input = { strafeX: 0, strafeY: 0, mainThrust: false, boost: false, aimAngle: ship.angle };
    if (goal) {
      const dx = goal.x - ship.x;
      const dy = goal.y - ship.y;
      const dist = Math.hypot(dx, dy);
      const aim = Math.atan2(dy, dx);
      const desiredSpeed = Math.min(300, Math.max(28, dist * 0.55));
      const dvx = (dx / dist) * desiredSpeed - ship.vx;
      const dvy = (dy / dist) * desiredSpeed - ship.vy;
      input.aimAngle = Math.atan2(dvy, dvx);
      input.mainThrust = Math.hypot(dvx, dvy) > 14;
      input.boost = dist > 1400 && ship.fuel > 55;
      if (wantScan) { input.mainThrust = Math.hypot(ship.vx, ship.vy) > 60; input.aimAngle = aim; }
    } else {
      input.strafeX = -Math.sign(ship.vx) * (Math.abs(ship.vx) > 12 ? 1 : 0);
      input.strafeY = -Math.sign(ship.vy) * (Math.abs(ship.vy) > 12 ? 1 : 0);
    }
    stepShip(ship, input, dt, mission.inAsteroids ? HAZARD.asteroidDrag : 0);
    stepMission(mission, ship, dt, wantScan);
    if (!Number.isFinite(ship.x + ship.y + ship.fuel + ship.hull)) break;
  }
  check('autopilot finishes a survey', mission.outcome === 'won', 'outcome=' + mission.outcome + ' charted=' + mission.charted + '/' + WORLD.chartGoal + ' time=' + (steps * dt).toFixed(0) + 's data=' + mission.data);
  check('winning score is positive', finalScore(mission, ship) > 400, 'score=' + finalScore(mission, ship));
  check('log recorded every chart', mission.log.filter((e) => e.title.startsWith('Charted')).length === mission.charted, mission.log.length + ' log entries');
}

console.log(failures === 0 ? 'ALL TESTS PASSED' : failures + ' FAILURES');
process.exit(failures === 0 ? 0 : 1);
