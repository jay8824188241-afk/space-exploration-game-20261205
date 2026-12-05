// Rendering: a layered starfield and nebulae, planets that read as places
// (bands, rings, moons, glow), a survey ship with a visible engine, and a
// HUD built for a glance — fuel and hull bars, the discovery log, a sector
// minimap, and edge arrows toward the nearest uncharted site.

import { VIEW, WORLD, SHIP, SCAN, DEPOT } from './config.js';
import { PLANET_KINDS } from './world.js';
import { missionClock, finalScore } from './systems.js';
import { clamp, distance } from './random.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const INK = '#eaf2ff';
const DIM = '#9db4d8';
const ACCENT = '#ffd97c';

export function makeCamera() {
  return { x: 0, y: 0 };
}

export function updateCamera(camera, ship) {
  camera.x = clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  camera.y = clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 14, 30, 0.82)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// ---------- world ----------

function drawBackdrop(ctx, game) {
  const { sector, camera, time } = game;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const neb of sector.nebulae) {
    const x = neb.x - camera.x * 0.55;
    const y = neb.y - camera.y * 0.55;
    if (x < -neb.r || y < -neb.r || x > VIEW.width + neb.r || y > VIEW.height + neb.r) continue;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    grad.addColorStop(0, neb.hue);
    grad.addColorStop(1, 'rgba(5,7,15,0)');
    ctx.globalAlpha = neb.alpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const parallax = [0.25, 0.5, 0.8];
  for (const star of sector.stars) {
    const p = parallax[star.layer];
    let x = (star.x - camera.x * p) % VIEW.width;
    let y = (star.y - camera.y * p) % VIEW.height;
    if (x < 0) x += VIEW.width;
    if (y < 0) y += VIEW.height;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = (0.35 + star.layer * 0.22) * tw;
    ctx.fillStyle = star.layer === 2 ? '#ffffff' : '#cfe0ff';
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRadiation(ctx, zone, camera, time) {
  const x = zone.x - camera.x;
  const y = zone.y - camera.y;
  if (x < -zone.radius || y < -zone.radius || x > VIEW.width + zone.radius || y > VIEW.height + zone.radius) return;
  const pulse = 0.1 + 0.04 * Math.sin(time * 2 + zone.phase);
  const grad = ctx.createRadialGradient(x, y, zone.radius * 0.15, x, y, zone.radius);
  grad.addColorStop(0, 'rgba(255, 92, 92,' + pulse + ')');
  grad.addColorStop(0.8, 'rgba(255, 92, 92,' + pulse * 0.55 + ')');
  grad.addColorStop(1, 'rgba(255, 92, 92, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, zone.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 120, 120, 0.4)';
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.arc(x, y, zone.radius * 0.97, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 160, 160, 0.85)';
  ctx.font = '600 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('RADIATION — RICH SCANS, HULL TAX', x, y - zone.radius * 0.97 - 6);
}

function drawAsteroids(ctx, field, camera, time) {
  const x = field.x - camera.x;
  const y = field.y - camera.y;
  if (x < -field.radius - 60 || y < -field.radius - 60 || x > VIEW.width + field.radius + 60 || y > VIEW.height + field.radius + 60) return;
  ctx.fillStyle = 'rgba(160, 140, 110, 0.07)';
  ctx.beginPath();
  ctx.arc(x, y, field.radius, 0, Math.PI * 2);
  ctx.fill();
  for (const rock of field.rocks) {
    const rx = x + rock.dx * field.radius * 0.92;
    const ry = y + rock.dy * field.radius * 0.92;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rock.phase + time * rock.spin);
    ctx.fillStyle = '#8a7a63';
    ctx.strokeStyle = '#5d5040';
    ctx.beginPath();
    ctx.moveTo(-rock.r, rock.r * 0.4);
    ctx.lineTo(-rock.r * 0.3, -rock.r);
    ctx.lineTo(rock.r * 0.8, -rock.r * 0.5);
    ctx.lineTo(rock.r, rock.r * 0.6);
    ctx.lineTo(0, rock.r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(230, 210, 175, 0.8)';
  ctx.font = '600 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('ASTEROID FIELD', x, y - field.radius - 6);
}

function drawDepot(ctx, depot, camera, time, active) {
  const x = depot.x - camera.x;
  const y = depot.y - camera.y;
  if (x < -220 || y < -220 || x > VIEW.width + 220 || y > VIEW.height + 220) return;
  ctx.strokeStyle = active ? 'rgba(124, 255, 176, 0.65)' : 'rgba(124, 255, 176, 0.25)';
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(x, y, DEPOT.range, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, depot.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * depot.radius, Math.sin(a) * depot.radius);
    ctx.lineTo(Math.cos(a) * (depot.radius + 18), Math.sin(a) * (depot.radius + 18));
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#0e2a1a';
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7dffb0';
  ctx.font = '700 15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+', x, y + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 13px ' + FONT;
  ctx.fillText(depot.name.toUpperCase(), x, y - depot.radius - 26);
  ctx.font = '11px ' + FONT;
  ctx.fillStyle = DIM;
  ctx.fillText('fuel + hull refill', x, y - depot.radius - 11);
}

function drawPlanet(ctx, planet, camera, time) {
  const x = planet.x - camera.x;
  const y = planet.y - camera.y;
  const r = planet.radius;
  if (x < -r * 2.6 || y < -r * 2.6 || x > VIEW.width + r * 2.6 || y > VIEW.height + r * 2.6) return;
  const kind = PLANET_KINDS[planet.kind];

  // atmosphere glow
  const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.9);
  glow.addColorStop(0, kind.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // ring behind the body
  if (kind.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(255, 230, 190, 0.55)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // body with terminator shading
  const body = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.15, x, y, r * 1.05);
  body.addColorStop(0, kind.glow);
  body.addColorStop(0.45, kind.body);
  body.addColorStop(1, kind.shade);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // surface bands / features, clipped to the disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < planet.bands; i++) {
    const by = y - r + ((i + 0.5) / planet.bands) * r * 2 + Math.sin(time * planet.spin * 8 + planet.phase + i) * 3;
    ctx.fillRect(x - r, by, r * 2, r * 0.16);
  }
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = kind.shade;
  for (let i = 0; i < 3; i++) {
    const a = planet.phase + i * 2.1 + time * planet.spin * 4;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a * 1.3) * r * 0.45, r * 0.24, r * 0.13, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // ring front
  if (kind.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'rgba(255, 238, 205, 0.8)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // moons
  for (let i = 0; i < planet.moons; i++) {
    const orbit = r * (1.5 + i * 0.42);
    const a = planet.phase + time * (0.25 + i * 0.09) + i * 2.2;
    ctx.fillStyle = '#c9d6ee';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * orbit, y + Math.sin(a) * orbit * 0.55, 4.5 - i * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSiteLabel(ctx, planet, x, y, r);
}

function drawAnomaly(ctx, anomaly, camera, time) {
  const x = anomaly.x - camera.x;
  const y = anomaly.y - camera.y;
  const r = anomaly.radius;
  if (x < -r * 3 || y < -r * 3 || x > VIEW.width + r * 3 || y > VIEW.height + r * 3) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + anomaly.phase);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
  glow.addColorStop(0, 'rgba(227, 179, 255,' + (0.25 + pulse * 0.2) + ')');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.5 + anomaly.phase);
  ctx.strokeStyle = '#e3b3ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.8, r * 0.6);
  ctx.lineTo(-r * 0.8, r * 0.6);
  ctx.closePath();
  ctx.stroke();
  ctx.rotate(-time * 1.1);
  ctx.strokeStyle = 'rgba(227, 179, 255, 0.55)';
  ctx.strokeRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84);
  ctx.restore();
  ctx.fillStyle = '#f3e2ff';
  ctx.beginPath();
  ctx.arc(x, y, 4 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();
  drawSiteLabel(ctx, anomaly, x, y, r);
}

function drawSiteLabel(ctx, site, x, y, r) {
  ctx.textAlign = 'center';
  if (site.charted) {
    ctx.fillStyle = 'rgba(125, 255, 176, 0.95)';
    ctx.font = '700 13px ' + FONT;
    ctx.fillText('✓ ' + site.name, x, y + r + 22);
    ctx.font = '11px ' + FONT;
    ctx.fillStyle = DIM;
    ctx.fillText('charted · ' + site.dataValue + ' data', x, y + r + 37);
  } else {
    ctx.fillStyle = INK;
    ctx.font = '700 14px ' + FONT;
    ctx.fillText(site.name, x, y + r + 24);
    ctx.font = '11px ' + FONT;
    ctx.fillStyle = ACCENT;
    const kindLabel = site.type === 'anomaly' ? 'anomaly' : PLANET_KINDS[site.kind].label.toLowerCase();
    ctx.fillText(kindLabel + ' · scan for ' + site.dataValue + ' data', x, y + r + 39);
  }
}

// A dashed course line to the nearest uncharted site: the route is the
// game, so the map should always show where the next decision points.
function drawCourseLine(ctx, game) {
  const { mission, ship, camera } = game;
  const target = mission.nearestSite;
  if (!target || mission.outcome) return;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  const tx = target.x - camera.x;
  const ty = target.y - camera.y;
  ctx.strokeStyle = 'rgba(255, 217, 124, 0.4)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  ctx.fillStyle = 'rgba(8, 14, 30, 0.75)';
  roundRect(ctx, mx - 52, my - 11, 104, 20, 8);
  ctx.fill();
  ctx.fillStyle = ACCENT;
  ctx.font = '700 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(target.name + ' · ' + Math.round(mission.nearestDistance), mx, my + 3.5);
}

function drawScanBeam(ctx, game) {
  const { mission, ship, camera, time } = game;
  const target = mission.scanTarget;
  if (!target || mission.scanProgress <= 0) return;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  const tx = target.x - camera.x;
  const ty = target.y - camera.y;
  ctx.strokeStyle = 'rgba(124, 220, 255, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(124, 220, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(tx, ty, target.radius + 14 + Math.sin(time * 6) * 3, 0, Math.PI * 2);
  ctx.stroke();
  // progress ring around the ship
  ctx.strokeStyle = 'rgba(124, 220, 255, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#7cdcff';
  ctx.beginPath();
  ctx.arc(sx, sy, 30, -Math.PI / 2, -Math.PI / 2 + mission.scanProgress * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#dff6ff';
  ctx.font = '700 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('SCANNING ' + Math.floor(mission.scanProgress * 100) + '%', sx, sy - 44);
}

function drawShip(ctx, game) {
  const { ship, camera, time } = game;
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  // engine trail
  for (let i = 0; i < ship.trail.length; i++) {
    const t = ship.trail[i];
    if (!t.thrusting) continue;
    const age = i / ship.trail.length;
    ctx.globalAlpha = age * 0.5;
    ctx.fillStyle = t.boosting ? '#7cdcff' : '#ffb37c';
    ctx.beginPath();
    ctx.arc(t.x - camera.x, t.y - camera.y, 2 + age * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // soft running-light glow so the ship reads at a glance in any frame
  const shipGlow = ctx.createRadialGradient(x, y, 2, x, y, 46);
  shipGlow.addColorStop(0, 'rgba(180, 215, 255, 0.28)');
  shipGlow.addColorStop(1, 'rgba(180, 215, 255, 0)');
  ctx.fillStyle = shipGlow;
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flame = (ship.boosting ? 30 : 20) + Math.sin(time * 40) * 4;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    grad.addColorStop(0, ship.boosting ? '#bdefff' : '#ffe6b0');
    grad.addColorStop(0.5, ship.boosting ? '#4db8ff' : '#ff9a3d');
    grad.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flame, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // hull: a dart survey ship with swept wings and a sensor spine
  ctx.fillStyle = '#dfe9fb';
  ctx.strokeStyle = '#7d9cc9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(6, -6);
  ctx.lineTo(-6, -15);
  ctx.lineTo(-13, -13);
  ctx.lineTo(-10, -4);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-10, 4);
  ctx.lineTo(-13, 13);
  ctx.lineTo(-6, 15);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffcf5c';
  ctx.fillRect(-4, -2.5, 12, 5);
  ctx.fillStyle = '#2e7fd9';
  ctx.beginPath();
  ctx.arc(9, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5c5c';
  ctx.beginPath();
  ctx.arc(-11, -12, 1.8, 0, Math.PI * 2);
  ctx.arc(-11, 12, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, game) {
  const { particles, camera } = game;
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of game.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = f.color;
    ctx.font = '800 17px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x - camera.x, f.y - camera.y);
  }
  ctx.globalAlpha = 1;
}

function drawEdgeArrows(ctx, game) {
  const { mission, ship, camera } = game;
  const sector = mission.sector;
  const targets = [];
  if (mission.nearestSite) targets.push({ site: mission.nearestSite, color: ACCENT, label: 'nearest site' });
  let nearestDepot = null;
  let depotDist = Infinity;
  for (const d of sector.depots) {
    const dist = distance(ship.x, ship.y, d.x, d.y);
    if (dist < depotDist) {
      depotDist = dist;
      nearestDepot = d;
    }
  }
  if (nearestDepot && (ship.fuel < 32 || ship.hull < 32)) {
    targets.push({ site: nearestDepot, color: '#7dffb0', label: 'depot' });
  }
  for (const t of targets) {
    const sx = t.site.x - camera.x;
    const sy = t.site.y - camera.y;
    if (sx > 30 && sx < VIEW.width - 30 && sy > 30 && sy < VIEW.height - 30) continue;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    const angle = Math.atan2(sy - cy, sx - cx);
    const ax = clamp(sx, 44, VIEW.width - 44);
    const ay = clamp(sy, 44, VIEW.height - 44);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = t.color;
    ctx.font = '700 11px ' + FONT;
    ctx.textAlign = 'center';
    const dist = Math.round(distance(ship.x, ship.y, t.site.x, t.site.y));
    ctx.fillText(t.site.name + ' · ' + dist, ax, ay + 26);
  }
}

// ---------- HUD ----------

function drawBar(ctx, x, y, w, label, value, max, color) {
  ctx.fillStyle = DIM;
  ctx.font = '700 11px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, 13, 6);
  ctx.fill();
  const frac = clamp(value / max, 0, 1);
  ctx.fillStyle = frac < 0.25 ? '#ff5c5c' : color;
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(10, w * frac), 13, 6);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = '800 12px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(Math.round(value) + ' / ' + max, x + w, y - 4);
}

function drawHud(ctx, game) {
  const { ship, mission } = game;
  // left: resources + mission
  panel(ctx, 14, 14, 308, 158);
  ctx.fillStyle = INK;
  ctx.font = '800 17px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('STARFALL CARTOGRAPHER', 28, 40);
  ctx.fillStyle = ACCENT;
  ctx.font = '700 12px ' + FONT;
  ctx.fillText('Chart ' + WORLD.chartGoal + ' sites to complete the survey', 28, 58);
  drawBar(ctx, 28, 84, 280, 'FUEL', ship.fuel, SHIP.fuelMax, '#ffb37c');
  drawBar(ctx, 28, 122, 280, 'HULL', ship.hull, SHIP.hullMax, '#7cdcff');
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '800 13px ' + FONT;
  ctx.fillText('DATA ' + mission.data, 28, 160);
  ctx.fillStyle = DIM;
  ctx.font = '700 12.5px ' + FONT;
  ctx.fillText('CHARTED ' + mission.charted + ' / ' + WORLD.chartGoal, 122, 160);
  ctx.fillText('TIME ' + missionClock(mission.elapsed), 240, 160);

  // hazard / depot status line
  let status = '';
  let statusColor = DIM;
  if (mission.atDepot) {
    status = 'Docked at ' + mission.atDepot.name + ' — refilling';
    statusColor = '#7dffb0';
  } else if (mission.inAsteroids) {
    status = 'Asteroid impacts — hull taking damage';
    statusColor = '#ff9a8a';
  } else if (mission.inRadiation) {
    status = 'Radiation zone — hull draining, scans pay 1.6x';
    statusColor = '#ff9a8a';
  } else if (ship.fuel < 25) {
    status = 'Low fuel — find a depot (green + on the map)';
    statusColor = '#ffb37c';
  }
  if (status) {
    ctx.fillStyle = statusColor;
    ctx.font = '700 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(status, VIEW.width / 2, 34);
  }

  // centre prompt
  const target = mission.nearestSite;
  if (target && mission.nearestDistance <= SCAN.range && !mission.outcome) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,14,30,0.85)';
    roundRect(ctx, VIEW.width / 2 - 210, VIEW.height - 86, 420, 40, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(124,220,255,0.5)';
    ctx.stroke();
    ctx.fillStyle = '#dff6ff';
    ctx.font = '800 15px ' + FONT;
    const label = mission.scanProgress > 0
      ? 'Scanning ' + target.name + '… hold position'
      : 'Hold E to scan ' + target.name + ' (+' + target.dataValue + ' data)';
    ctx.fillText(label, VIEW.width / 2, VIEW.height - 61);
  } else if (target && !mission.outcome) {
    ctx.textAlign = 'center';
    ctx.fillStyle = DIM;
    ctx.font = '600 13px ' + FONT;
    ctx.fillText('Nearest uncharted: ' + target.name + ' · ' + Math.round(mission.nearestDistance) + ' away — follow the gold arrow', VIEW.width / 2, VIEW.height - 22);
  }

  drawLog(ctx, game);
  drawMinimap(ctx, game);

  ctx.fillStyle = 'rgba(157,180,216,0.9)';
  ctx.font = '600 11px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('WASD strafe · mouse aim · hold mouse/Space thrust · Shift boost · E scan · M chart · H help · P pause', 14, VIEW.height - 12);
}

function drawLog(ctx, game) {
  const { mission } = game;
  const x = VIEW.width - 356;
  const y = 14;
  const w = 342;
  panel(ctx, x, y, w, 252);
  ctx.fillStyle = INK;
  ctx.font = '800 14px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x + 14, y + 24);
  ctx.fillStyle = ACCENT;
  ctx.font = '700 11px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(mission.charted + ' charted · ' + mission.data + ' data', x + w - 14, y + 24);
  ctx.strokeStyle = 'rgba(125,180,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 34);
  ctx.lineTo(x + w - 14, y + 34);
  ctx.stroke();
  let cy = y + 54;
  ctx.textAlign = 'left';
  if (mission.log.length === 0) {
    ctx.fillStyle = DIM;
    ctx.font = '12px ' + FONT;
    ctx.fillText('Nothing charted yet. Fly to a planet', x + 14, cy);
    ctx.fillText('and hold E inside scan range.', x + 14, cy + 16);
    return;
  }
  for (const entry of mission.log.slice(0, 5)) {
    ctx.fillStyle = entry.tone === 'anomaly' ? '#e3b3ff' : entry.tone === 'bad' ? '#ff9a8a' : '#7dffb0';
    ctx.font = '800 12.5px ' + FONT;
    ctx.fillText(entry.title, x + 14, cy);
    ctx.fillStyle = DIM;
    ctx.font = '11px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(missionClock(entry.at), x + w - 14, cy);
    ctx.textAlign = 'left';
    cy += 15;
    ctx.fillStyle = '#c7d7f2';
    ctx.font = '11.5px ' + FONT;
    for (const line of wrapText(ctx, entry.detail, w - 28).slice(0, 2)) {
      ctx.fillText(line, x + 14, cy);
      cy += 14;
    }
    cy += 7;
    if (cy > y + 238) break;
  }
}

function drawMinimap(ctx, game) {
  const { mission, ship } = game;
  const sector = mission.sector;
  const size = 196;
  const x = VIEW.width - size - 14;
  const y = VIEW.height - size - 14;
  panel(ctx, x, y, size, size);
  ctx.fillStyle = INK;
  ctx.font = '800 11px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR CHART', x + 10, y + 17);
  const mapX = x + 10;
  const mapY = y + 24;
  const mapW = size - 20;
  const mapH = size - 34;
  const sx = (wx) => mapX + (wx / WORLD.width) * mapW;
  const sy = (wy) => mapY + (wy / WORLD.height) * mapH;
  ctx.fillStyle = 'rgba(20,34,64,0.9)';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  for (const zone of sector.radiationZones) {
    ctx.fillStyle = 'rgba(255,92,92,0.3)';
    ctx.beginPath();
    ctx.arc(sx(zone.x), sy(zone.y), (zone.radius / WORLD.width) * mapW, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const field of sector.asteroidFields) {
    ctx.fillStyle = 'rgba(200,170,120,0.35)';
    ctx.beginPath();
    ctx.arc(sx(field.x), sy(field.y), (field.radius / WORLD.width) * mapW, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const planet of sector.planets) {
    ctx.fillStyle = planet.charted ? '#7dffb0' : PLANET_KINDS[planet.kind].body;
    ctx.beginPath();
    ctx.arc(sx(planet.x), sy(planet.y), planet.charted ? 3.4 : 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const anomaly of sector.anomalies) {
    ctx.fillStyle = anomaly.charted ? '#7dffb0' : '#e3b3ff';
    ctx.fillRect(sx(anomaly.x) - 2.5, sy(anomaly.y) - 2.5, 5, 5);
  }
  for (const depot of sector.depots) {
    ctx.fillStyle = '#7dffb0';
    ctx.font = '800 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('+', sx(depot.x), sy(depot.y) + 4);
  }
  // ship marker with heading
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(sx(game.camera.x), sy(game.camera.y), (VIEW.width / WORLD.width) * mapW, (VIEW.height / WORLD.height) * mapH);
}

// ---------- overlays ----------

function dimScreen(ctx, alpha) {
  ctx.fillStyle = 'rgba(3,5,12,' + alpha + ')';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawTitle(ctx, game) {
  dimScreen(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = '700 15px ' + FONT;
  ctx.fillText('S U R V E Y   M I S S I O N   7  ·   S E C T O R   U N C H A R T E D', VIEW.width / 2, 150);
  ctx.fillStyle = INK;
  ctx.font = '900 64px ' + FONT;
  ctx.fillText('STARFALL', VIEW.width / 2, 222);
  ctx.fillText('CARTOGRAPHER', VIEW.width / 2, 288);
  ctx.fillStyle = '#c7d7f2';
  ctx.font = '17px ' + FONT;
  ctx.fillText('Pilot the survey ship Meridian. Scan planets and anomalies, log every find,', VIEW.width / 2, 332);
  ctx.fillText('and chart ' + WORLD.chartGoal + ' sites before fuel or hull gives out.', VIEW.width / 2, 356);
  panel(ctx, VIEW.width / 2 - 300, 386, 600, 168);
  ctx.fillStyle = INK;
  ctx.font = '800 15px ' + FONT;
  ctx.fillText('HOW TO FLY', VIEW.width / 2, 414);
  ctx.font = '14.5px ' + FONT;
  ctx.fillStyle = '#c7d7f2';
  const lines = [
    'Mouse aims the nose · hold mouse or Space for the main engine',
    'WASD / arrows strafe · Shift boosts (thirsty) · E holds a scan',
    'Depots (+) refill fuel and hull · asteroids and radiation bite',
    'Farther sites pay more data — plan the route, mind the gauge',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 444 + i * 24));
  ctx.fillStyle = ACCENT;
  ctx.font = '800 19px ' + FONT;
  ctx.fillText('Press Enter or click to launch', VIEW.width / 2, 606);
  ctx.fillStyle = DIM;
  ctx.font = '12px ' + FONT;
  ctx.fillText('Seed ' + game.sector.seed + ' · every seed charts a different sector', VIEW.width / 2, 632);
}

export function drawPause(ctx) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '900 44px ' + FONT;
  ctx.fillText('PAUSED', VIEW.width / 2, 320);
  ctx.fillStyle = DIM;
  ctx.font = '16px ' + FONT;
  ctx.fillText('P or Esc to resume · R restarts the survey', VIEW.width / 2, 356);
}

export function drawEnd(ctx, game) {
  const { mission, ship } = game;
  dimScreen(ctx, 0.5);
  ctx.textAlign = 'center';
  const won = mission.outcome === 'won';
  ctx.fillStyle = won ? '#7dffb0' : '#ff9a8a';
  ctx.font = '900 54px ' + FONT;
  ctx.fillText(won ? 'SECTOR CHARTED' : mission.outcome === 'lost-hull' ? 'SHIP LOST' : 'STRANDED', VIEW.width / 2, 196);
  ctx.fillStyle = '#c7d7f2';
  ctx.font = '17px ' + FONT;
  ctx.fillText(
    won
      ? 'Ten sites charted. The Meridian\'s log becomes the official map.'
      : mission.outcome === 'lost-hull'
        ? 'The hull gave out among the hazards. The log survives in the beacon.'
        : 'The tanks ran dry between stars. The beacon still blinks.',
    VIEW.width / 2,
    232,
  );
  panel(ctx, VIEW.width / 2 - 260, 262, 520, 196);
  ctx.fillStyle = INK;
  ctx.font = '800 16px ' + FONT;
  ctx.fillText('SURVEY REPORT', VIEW.width / 2, 292);
  ctx.font = '15px ' + FONT;
  ctx.fillStyle = '#c7d7f2';
  const rows = [
    'Sites charted:  ' + mission.charted + ' / ' + WORLD.chartGoal,
    'Data gathered:  ' + mission.data,
    'Mission time:  ' + missionClock(mission.elapsed),
    'Hull remaining:  ' + Math.round(ship.hull) + ' · Fuel remaining:  ' + Math.round(ship.fuel),
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, 326 + i * 26));
  ctx.fillStyle = ACCENT;
  ctx.font = '900 26px ' + FONT;
  ctx.fillText('FINAL SCORE  ' + finalScore(mission, ship), VIEW.width / 2, 440);
  ctx.fillStyle = ACCENT;
  ctx.font = '800 18px ' + FONT;
  ctx.fillText('Press R or Enter to survey a new sector', VIEW.width / 2, 512);
}

export function drawChart(ctx, game) {
  const { mission, ship } = game;
  const sector = mission.sector;
  dimScreen(ctx, 0.72);
  const x = 150;
  const y = 60;
  const w = VIEW.width - 300;
  const h = VIEW.height - 120;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = INK;
  ctx.font = '900 24px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR CHART — ' + mission.charted + ' / ' + WORLD.chartGoal + ' charted', x + 24, y + 40);
  ctx.fillStyle = DIM;
  ctx.font = '13px ' + FONT;
  ctx.fillText('Coloured dot: uncharted planet · violet square: anomaly · green ✓: charted · +: depot · red wash: radiation · tan wash: asteroids', x + 24, y + 62);
  const mx = x + 24;
  const my = y + 76;
  const mw = w - 48;
  const mh = h - 100;
  const sx = (wx) => mx + (wx / WORLD.width) * mw;
  const sy = (wy) => my + (wy / WORLD.height) * mh;
  ctx.fillStyle = 'rgba(14,24,48,0.95)';
  ctx.fillRect(mx, my, mw, mh);
  for (const zone of sector.radiationZones) {
    ctx.fillStyle = 'rgba(255,92,92,0.15)';
    ctx.strokeStyle = 'rgba(255,120,120,0.45)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(sx(zone.x), sy(zone.y), (zone.radius / WORLD.width) * mw, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const field of sector.asteroidFields) {
    ctx.fillStyle = 'rgba(200,170,120,0.13)';
    ctx.strokeStyle = 'rgba(220,190,140,0.4)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(sx(field.x), sy(field.y), (field.radius / WORLD.width) * mw, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const planet of sector.planets) {
    const px = sx(planet.x);
    const py = sy(planet.y);
    ctx.fillStyle = planet.charted ? '#7dffb0' : PLANET_KINDS[planet.kind].body;
    ctx.beginPath();
    ctx.arc(px, py, planet.charted ? 6 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = planet.charted ? '#7dffb0' : INK;
    ctx.font = '600 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText((planet.charted ? '✓ ' : '') + planet.name, px, py - 12);
  }
  for (const anomaly of sector.anomalies) {
    ctx.fillStyle = anomaly.charted ? '#7dffb0' : '#e3b3ff';
    ctx.fillRect(sx(anomaly.x) - 5, sy(anomaly.y) - 5, 10, 10);
    ctx.font = '600 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(anomaly.name, sx(anomaly.x), sy(anomaly.y) - 10);
  }
  for (const depot of sector.depots) {
    ctx.fillStyle = '#7dffb0';
    ctx.font = '900 18px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('+', sx(depot.x), sy(depot.y) + 6);
    ctx.font = '600 11px ' + FONT;
    ctx.fillText(depot.name, sx(depot.x), sy(depot.y) + 22);
  }
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, -6);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = DIM;
  ctx.font = '12px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('M or Esc closes the chart', VIEW.width / 2, y + h - 14);
}

// ---------- frame ----------

export function render(ctx, game) {
  const { sector, camera, time } = game;
  drawBackdrop(ctx, game);
  for (const zone of sector.radiationZones) drawRadiation(ctx, zone, camera, time);
  for (const field of sector.asteroidFields) drawAsteroids(ctx, field, camera, time);
  for (const depot of sector.depots) drawDepot(ctx, depot, camera, time, game.mission.atDepot === depot);
  for (const planet of sector.planets) drawPlanet(ctx, planet, camera, time);
  for (const anomaly of sector.anomalies) drawAnomaly(ctx, anomaly, camera, time);
  drawCourseLine(ctx, game);
  drawScanBeam(ctx, game);
  drawShip(ctx, game);
  drawParticles(ctx, game);
  drawEdgeArrows(ctx, game);
  drawHud(ctx, game);
  if (game.mode === 'title') drawTitle(ctx, game);
  if (game.mode === 'paused') drawPause(ctx);
  if (game.mode === 'chart') drawChart(ctx, game);
  if (game.mode === 'ended') drawEnd(ctx, game);
  // vignette
  const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
