// The survey ship: Newtonian drift with a nose that follows the mouse,
// thrusters you can see, and a fuel gauge that turns every straight line
// into a budget. Pure state + step, so node can test the flight model.

import { SHIP, WORLD } from './config.js';
import { clamp, angleLerp } from './random.js';

export function makeShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    boosting: false,
    trail: [],
  };
}

// input: { strafeX, strafeY, mainThrust, boost, aimAngle }
export function stepShip(ship, input, dt, extraDrag) {
  const hasFuel = ship.fuel > 0;
  ship.thrusting = false;
  ship.boosting = false;

  if (hasFuel) {
    let burn = SHIP.fuelBurnIdle;
    if (input.strafeX !== 0 || input.strafeY !== 0) {
      const len = Math.hypot(input.strafeX, input.strafeY) || 1;
      ship.vx += (input.strafeX / len) * SHIP.strafe * dt;
      ship.vy += (input.strafeY / len) * SHIP.strafe * dt;
      ship.thrusting = true;
      burn = SHIP.fuelBurnCruise;
    }
    if (input.mainThrust) {
      const power = SHIP.thrust * (input.boost ? SHIP.boostMultiplier : 1);
      ship.vx += Math.cos(ship.angle) * power * dt;
      ship.vy += Math.sin(ship.angle) * power * dt;
      ship.thrusting = true;
      ship.boosting = Boolean(input.boost);
      burn = input.boost ? SHIP.fuelBurnBoost : SHIP.fuelBurnCruise;
    }
    ship.fuel = clamp(ship.fuel - burn * dt, 0, SHIP.fuelMax);
  }

  const damping = Math.exp(-(SHIP.drag + (extraDrag || 0)) * dt);
  ship.vx *= damping;
  ship.vy *= damping;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x = clamp(ship.x + ship.vx * dt, SHIP.radius, WORLD.width - SHIP.radius);
  ship.y = clamp(ship.y + ship.vy * dt, SHIP.radius, WORLD.height - SHIP.radius);

  if (typeof input.aimAngle === 'number') {
    ship.angle = angleLerp(ship.angle, input.aimAngle, clamp(SHIP.turnRate * dt, 0, 1));
  }

  ship.trail.push({ x: ship.x, y: ship.y, thrusting: ship.thrusting, boosting: ship.boosting });
  if (ship.trail.length > 42) ship.trail.shift();
  return ship;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
