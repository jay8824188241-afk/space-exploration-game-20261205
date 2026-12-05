// Sector generation: planets worth reaching, anomalies worth risking,
// depots that anchor every route, and hazards that tax the shortcuts.
// Every site carries its discovery text up front, so the log reads like a
// surveyor's journal rather than a score popup.

import { WORLD, SCORE } from './config.js';
import { makeRng, range, intRange, pick, shuffle, distance } from './random.js';

const NAME_HEADS = ['Vel', 'Ost', 'Karr', 'Miren', 'Thal', 'Ivo', 'Senn', 'Aure', 'Bex', 'Cor', 'Luma', 'Nix', 'Pell', 'Rho', 'Tav', 'Umbra', 'Vey', 'Wren', 'Xal', 'Yara'];
const NAME_TAILS = ['ara', 'ion', 'ek', 'ora', 'is', 'une', 'ath', 'ey', 'os', 'ia', ' Prime', ' Minor', ' Deep', ' Reach'];

export const PLANET_KINDS = {
  verdant: { label: 'Verdant world', body: '#3fae6a', shade: '#14532d', glow: '#7dffb0', ring: false },
  ocean: { label: 'Ocean world', body: '#2e7fd9', shade: '#0b2f5e', glow: '#7cc4ff', ring: false },
  desert: { label: 'Desert world', body: '#d9a441', shade: '#6e4510', glow: '#ffd97c', ring: false },
  ice: { label: 'Ice world', body: '#bfe9ff', shade: '#3d6f8e', glow: '#ffffff', ring: false },
  lava: { label: 'Lava world', body: '#e05a2b', shade: '#4d1503', glow: '#ffb37c', ring: false },
  crystal: { label: 'Crystal world', body: '#b46ae0', shade: '#3d1460', glow: '#e3b3ff', ring: false },
  giant: { label: 'Ringed giant', body: '#c98f4e', shade: '#5e3a12', glow: '#ffe0ae', ring: true },
  giantBlue: { label: 'Ringed giant', body: '#5e8fd6', shade: '#1c3560', glow: '#bcd9ff', ring: true },
};

const FINDS = {
  verdant: ['Canopy seas of green, rivers braided like rope.', 'Spore clouds drift over warm jungle basins.', 'Photosynthetic reefs ring the shallow coasts.'],
  ocean: ['One endless ocean, storms circling like slow eyes.', 'Bioluminescent tides pulse along the night side.', 'Submerged continents traced by sonar shadow.'],
  desert: ['Glass dunes sing under a thin, dry wind.', 'Fossil riverbeds cross a rust-red plain.', 'Salt flats mirror the sky for a hundred klicks.'],
  ice: ['Cracked ice sheets over a dark, warm sea.', 'Methane geysers plume through blue crevasses.', 'Aurora curtains hang over frozen highlands.'],
  lava: ['Basalt plains still cooling, veined with light.', 'A caldera the size of a small country, breathing.', 'Obsidian fields glitter in the terminator glow.'],
  crystal: ['Quartz spires refract the star into rainbows.', 'Amethyst caverns hum at a steady pitch.', 'Crystal forests grow in perfect hexagons.'],
  giant: ['Bands of amber storm, a ring of bright gravel.', 'A great red vortex older than the survey itself.', 'Shepherd moons braid the ring into lanes.'],
  giantBlue: ['Sapphire bands under a ring of pale ice.', 'Lightning stitches the cloud tops at dusk.', 'A tilted ring throws a shadow across the pole.'],
  anomaly: ['A derelict beacon, still counting in primes.', 'Wreckage of a colony ship, gardens gone wild inside.', 'A listening array pointed at empty space. It answered.', 'Frozen signal ghosts repeat a docking hymn.', 'An unmarked vault, warm to the touch, sealed tight.', 'A monument of black glass. No tool marks.'],
};

function planetName(rng, used) {
  for (let tries = 0; tries < 40; tries++) {
    const name = pick(rng, NAME_HEADS) + pick(rng, NAME_TAILS);
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  return 'Unnamed ' + intRange(rng, 100, 999);
}

function placePoints(rng, count, minGap, margin) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < 4000) {
    guard++;
    const x = range(rng, margin, WORLD.width - margin);
    const y = range(rng, margin, WORLD.height - margin);
    if (points.every((p) => distance(x, y, p.x, p.y) >= minGap)) points.push({ x, y });
  }
  return points;
}

export function generateSector(seed) {
  const rng = makeRng(seed);
  const home = { x: WORLD.width / 2, y: WORLD.height / 2 };
  const usedNames = new Set();
  const kinds = shuffle(rng, Object.keys(PLANET_KINDS));

  const planetSpots = placePoints(rng, WORLD.planetCount, 620, 420)
    .filter((p) => distance(p.x, p.y, home.x, home.y) > 700);
  const planets = planetSpots.map((spot, i) => {
    const kind = kinds[i % kinds.length];
    const radius = kind.startsWith('giant') ? range(rng, 92, 128) : range(rng, 44, 78);
    const distHome = distance(spot.x, spot.y, home.x, home.y);
    return {
      id: 'planet-' + i,
      type: 'planet',
      kind,
      name: planetName(rng, usedNames),
      x: spot.x,
      y: spot.y,
      radius,
      spin: range(rng, 0.02, 0.09) * (rng() < 0.5 ? -1 : 1),
      phase: range(rng, 0, Math.PI * 2),
      bands: intRange(rng, 2, 5),
      moons: intRange(rng, 0, 3),
      charted: false,
      dataValue: Math.round(SCORE.planetBase + (distHome / 1000) * SCORE.distanceBonusPer1000 + range(rng, 0, 18)),
      find: pick(rng, FINDS[kind]),
      cache: rng() < 0.3 ? pick(rng, ['fuel', 'hull']) : null,
    };
  });

  const anomalySpots = placePoints(rng, WORLD.anomalyCount, 760, 380)
    .filter((p) => planets.every((pl) => distance(p.x, p.y, pl.x, pl.y) > 480));
  const anomalies = anomalySpots.map((spot, i) => ({
    id: 'anomaly-' + i,
    type: 'anomaly',
    kind: 'anomaly',
    name: 'Anomaly ' + pick(rng, ['K-7', 'Vigil', 'Hollow', 'Sable', 'Echo', 'Thren']) + '-' + intRange(rng, 2, 99),
    x: spot.x,
    y: spot.y,
    radius: range(rng, 30, 44),
    phase: range(rng, 0, Math.PI * 2),
    charted: false,
    dataValue: Math.round(SCORE.anomalyBase + range(rng, 0, 40)),
    find: FINDS.anomaly[i % FINDS.anomaly.length],
    cache: rng() < 0.5 ? pick(rng, ['fuel', 'hull']) : null,
  }));

  // Depots: one at home, the rest pushed outward so deep runs stay possible.
  const depots = [{ id: 'depot-home', name: 'Home Anchorage', x: home.x, y: home.y, radius: 46 }];
  let depotSpots = placePoints(rng, WORLD.depotCount - 1, 1500, 500)
    .filter((p) => distance(p.x, p.y, home.x, home.y) > 1600);
  if (depotSpots.length < WORLD.depotCount - 1) {
    depotSpots = placePoints(rng, WORLD.depotCount - 1, 900, 400)
      .filter((p) => distance(p.x, p.y, home.x, home.y) > 1200);
  }
  depotSpots.forEach((spot, i) => {
    depots.push({ id: 'depot-' + i, name: pick(rng, ['Farlight Depot', 'Keel Rest', 'Last Lantern']), x: spot.x, y: spot.y, radius: 46 });
  });

  // Hazards never sit on Home Anchorage: the start must always be safe.
  const asteroidFields = placePoints(rng, WORLD.asteroidFields, 900, 300)
    .filter((p) => distance(p.x, p.y, home.x, home.y) > 950)
    .map((spot, i) => ({
    id: 'field-' + i,
    x: spot.x,
    y: spot.y,
    radius: range(rng, 240, 380),
    rocks: Array.from({ length: 26 }, () => ({
      dx: range(rng, -1, 1),
      dy: range(rng, -1, 1),
      r: range(rng, 5, 15),
      spin: range(rng, -0.6, 0.6),
      phase: range(rng, 0, Math.PI * 2),
    })),
  }));

  const radiationZones = placePoints(rng, WORLD.radiationZones, 1100, 300)
    .filter((p) => distance(p.x, p.y, home.x, home.y) > 1050)
    .map((spot, i) => ({
    id: 'rad-' + i,
    x: spot.x,
    y: spot.y,
    radius: range(rng, 300, 460),
    phase: range(rng, 0, Math.PI * 2),
  }));

  // Starfield + nebulae are scenery, generated once and drawn with parallax.
  const stars = Array.from({ length: 420 }, () => ({
    x: range(rng, 0, WORLD.width),
    y: range(rng, 0, WORLD.height),
    r: range(rng, 0.6, 2.2),
    layer: intRange(rng, 0, 2),
    twinkle: range(rng, 0, Math.PI * 2),
  }));
  const nebulae = Array.from({ length: 9 }, () => ({
    x: range(rng, 0, WORLD.width),
    y: range(rng, 0, WORLD.height),
    r: range(rng, 380, 820),
    hue: pick(rng, ['#274b8f', '#4b2a7a', '#0f5e63', '#6e2a4a', '#1d3a6e']),
    alpha: range(rng, 0.1, 0.22),
  }));

  return { seed, home, planets, anomalies, depots, asteroidFields, radiationZones, stars, nebulae };
}

export function allSites(sector) {
  return sector.planets.concat(sector.anomalies);
}
