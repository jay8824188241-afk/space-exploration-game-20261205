// Mission systems: scanning, depots, hazards, the discovery log, and the
// win/lose judgement. Kept free of canvas and DOM so the rules can be
// exercised headlessly in node.

import { SCAN, DEPOT, HAZARD, SCORE, SHIP, WORLD } from './config.js';
import { clamp, distance } from './random.js';
import { allSites } from './world.js';

export function makeMission(sector) {
  return {
    sector,
    data: 0,
    charted: 0,
    elapsed: 0,
    log: [],
    scanTarget: null,
    scanProgress: 0,
    nearestSite: null,
    nearestDistance: Infinity,
    atDepot: null,
    inAsteroids: false,
    inRadiation: false,
    outcome: null, // 'won' | 'lost-hull' | 'lost-fuel'
    lastEvent: '',
  };
}

export function logFind(mission, title, detail, tone) {
  mission.log.unshift({ title, detail, tone: tone || 'find', at: mission.elapsed });
  if (mission.log.length > 30) mission.log.pop();
  mission.lastEvent = title;
}

export function nearestUncharted(mission, ship) {
  let best = null;
  let bestDist = Infinity;
  for (const site of allSites(mission.sector)) {
    if (site.charted) continue;
    const d = distance(ship.x, ship.y, site.x, site.y) - site.radius;
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  mission.nearestSite = best;
  mission.nearestDistance = bestDist;
  return best;
}

export function completeScan(mission, ship, site) {
  site.charted = true;
  mission.charted += 1;
  let gained = site.dataValue;
  if (mission.inRadiation) gained = Math.round(gained * HAZARD.radiationDataBonus);
  mission.data += gained;
  let detail = site.find + '  (+' + gained + ' data)';
  if (site.cache === 'fuel') {
    ship.fuel = clamp(ship.fuel + SCORE.fuelCache, 0, SHIP.fuelMax);
    detail += '  Fuel cache recovered.';
  } else if (site.cache === 'hull') {
    ship.hull = clamp(ship.hull + SCORE.hullPatch, 0, SHIP.hullMax);
    detail += '  Hull patch kit found.';
  }
  logFind(mission, 'Charted ' + site.name, detail, site.type === 'anomaly' ? 'anomaly' : 'find');
  if (mission.charted >= WORLD.chartGoal) mission.outcome = 'won';
  return gained;
}

// One simulation tick of everything that is not flight. Returns events the
// renderer/audio can react to: { scanned, enteredDepot, hazardTick }.
export function stepMission(mission, ship, dt, scanning) {
  const events = { scanned: null, hazardTick: false };
  if (mission.outcome) return events;
  mission.elapsed += dt;
  const sector = mission.sector;

  // Hazards first: they tax the ship before anything refills it.
  mission.inAsteroids = sector.asteroidFields.some(
    (f) => distance(ship.x, ship.y, f.x, f.y) < f.radius,
  );
  mission.inRadiation = sector.radiationZones.some(
    (z) => distance(ship.x, ship.y, z.x, z.y) < z.radius,
  );
  if (mission.inAsteroids) {
    ship.hull = clamp(ship.hull - HAZARD.asteroidDamagePerSecond * dt, 0, SHIP.hullMax);
    events.hazardTick = true;
  }
  if (mission.inRadiation) {
    ship.hull = clamp(ship.hull - HAZARD.radiationDamagePerSecond * dt, 0, SHIP.hullMax);
    events.hazardTick = true;
  }

  // Depots refill slowly enough that you plan around them, not camp them.
  mission.atDepot = null;
  for (const depot of sector.depots) {
    if (distance(ship.x, ship.y, depot.x, depot.y) < DEPOT.range) {
      mission.atDepot = depot;
      ship.fuel = clamp(ship.fuel + DEPOT.fuelPerSecond * dt, 0, SHIP.fuelMax);
      ship.hull = clamp(ship.hull + DEPOT.hullPerSecond * dt, 0, SHIP.hullMax);
      break;
    }
  }

  // Scanning: stay in range, hold the beam, watch the ring close.
  nearestUncharted(mission, ship);
  const target = mission.nearestSite;
  const inRange = target && mission.nearestDistance <= SCAN.range;
  if (inRange && scanning) {
    if (mission.scanTarget !== target) {
      mission.scanTarget = target;
      mission.scanProgress = 0;
    }
    mission.scanProgress += dt / SCAN.seconds;
    ship.fuel = clamp(ship.fuel - SHIP.scanFuelPerSecond * dt, 0, SHIP.fuelMax);
    if (mission.scanProgress >= 1) {
      events.scanned = target;
      completeScan(mission, ship, target);
      mission.scanTarget = null;
      mission.scanProgress = 0;
    }
  } else if (!target || mission.nearestDistance > SCAN.breakRange) {
    mission.scanTarget = null;
    mission.scanProgress = 0;
  } else if (!scanning) {
    mission.scanProgress = Math.max(0, mission.scanProgress - dt * 0.25);
  }

  // Judgement.
  if (ship.hull <= 0) {
    mission.outcome = 'lost-hull';
    logFind(mission, 'Hull breach', 'The survey ends in drifting wreckage.', 'bad');
  } else if (ship.fuel <= 0 && !mission.atDepot) {
    mission.outcome = 'lost-fuel';
    logFind(mission, 'Tanks dry', 'Stranded between stars, the beacon still blinking.', 'bad');
  }
  return events;
}

export function missionClock(elapsed) {
  const total = Math.floor(elapsed);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + ':' + String(s).padStart(2, '0');
}

export function finalScore(mission, ship) {
  const timeBonus = mission.outcome === 'won' ? Math.max(0, 600 - Math.floor(mission.elapsed)) : 0;
  return mission.data + Math.round(ship.hull) + Math.round(ship.fuel) + timeBonus;
}
