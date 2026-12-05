// Starfall Cartographer — every tuning number in one place, so a route is
// always a decision: fuel burns faster than the sector is wide, and the
// richest sites sit far from the depots that keep you alive.

export const WORLD = {
  width: 5600,
  height: 5600,
  planetCount: 15,
  anomalyCount: 6,
  depotCount: 3,
  asteroidFields: 5,
  radiationZones: 3,
  chartGoal: 10, // sites to chart for victory
};

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2 under main engine
  strafe: 190, // px/s^2 on WASD / arrows
  boostMultiplier: 1.9,
  drag: 0.32, // exponential damping per second
  maxSpeed: 340,
  turnRate: 7.5, // rad/s toward the aim point
  fuelMax: 100,
  hullMax: 100,
  fuelBurnCruise: 2.05, // fuel per second while thrusting
  fuelBurnBoost: 5.4,
  fuelBurnIdle: 0.05,
  scanFuelPerSecond: 0.35,
};

export const SCAN = {
  range: 260, // start a scan this close to a site
  seconds: 2.4, // hold position in range this long
  breakRange: 330, // drift past this and the scan resets
};

export const DEPOT = {
  range: 190,
  fuelPerSecond: 16,
  hullPerSecond: 7,
};

export const HAZARD = {
  asteroidDamagePerSecond: 5.5,
  asteroidDrag: 1.6,
  radiationDamagePerSecond: 3.2,
  radiationDataBonus: 1.6, // scans inside radiation pay more data
};

export const SCORE = {
  planetBase: 40,
  anomalyBase: 90,
  distanceBonusPer1000: 14, // farther from home, richer the find
  fuelCache: 26,
  hullPatch: 22,
};

export const VIEW = {
  width: 1280,
  height: 720,
};
