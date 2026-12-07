// Squads: 11 players a side (a keeper each, shirts 1-11 and 12-22), their formation
// positions, movement, stamina and the shared animation hooks.
import * as THREE from '../vendor/three.module.min.js';
import { TEAMS, FORMATION, PITCH, SQUADS, PHYSICS } from './config.js';
import { createHuman, createKit, animateHuman, SKIN_TONES, HAIR_COLORS } from './characters.js';
import { makeRng, clamp, damp } from './random.js';

const H = PITCH.halfLength;

export function formationHome(team, spot, kickoff = false) {
  const dir = team.attackDir;
  const nx = kickoff ? Math.min(spot.x, 0.47) : spot.x;
  return new THREE.Vector3(dir * (nx * PITCH.length - H), 0, spot.z * (PITCH.width / 2 - 4));
}

export function createSquad(scene, side, seed = 1) {
  const team = TEAMS[side];
  const rng = makeRng(seed);
  const players = [];
  const slots = [{ role: 'GK', spot: FORMATION.gk }, ...FORMATION.outfield.map((s) => ({ role: s.role, spot: s }))];
  for (let i = 0; i < 11; i++) {
    const keeper = i === 0;
    const number = side === 'home' ? i + 1 : i + 12;
    const kit = createKit(team, keeper);
    kit.team = team;
    const human = createHuman({
      kit,
      skin: SKIN_TONES[rng.int(0, SKIN_TONES.length - 1)],
      hair: HAIR_COLORS[rng.int(0, HAIR_COLORS.length - 1)],
      number,
      captain: i === 6,
      keeper,
    });
    human.group.position.set(0, 0, 0);
    scene.add(human.group);
    const player = {
      side,
      team,
      number,
      name: SQUADS[side][i],
      role: keeper ? 'GK' : slots[i].role,
      slot: slots[i].spot,
      isKeeper: keeper,
      human,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      facing: team.attackDir > 0 ? Math.PI / 2 : -Math.PI / 2,
      stamina: 1,
      kickAnim: 0,
      diveAnim: 0,
      diveDir: 1,
      celebrate: 0,
      cooldown: 0,
      touchCooldown: 0,
    };
    players.push(player);
  }
  return { side, team, players, keeper: players[0] };
}

/** Put a squad in its shape. `kickoff` keeps everyone in their own half. */
export function placeSquad(squad, kickoff = false) {
  for (const p of squad.players) {
    const home = formationHome(squad.team, p.slot, kickoff);
    p.home = home;
    p.pos.copy(home);
    p.pos.y = 0;
    p.vel.set(0, 0, 0);
    p.facing = squad.team.attackDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    p.human.group.position.copy(p.pos);
    p.human.group.rotation.y = p.facing;
    p.stamina = 1;
    p.celebrate = 0;
    p.diveAnim = 0;
    p.kickAnim = 0;
  }
}

/** Drive one player toward a target point, with acceleration, facing and animation. */
export function movePlayer(p, targetX, targetZ, dt, runtime) {
  const maxSpeed = runtime.maxSpeed * (p.isKeeper ? 0.85 : 1);
  const dx = targetX - p.pos.x;
  const dz = targetZ - p.pos.z;
  const d = Math.hypot(dx, dz);
  let wantX = 0;
  let wantZ = 0;
  if (d > 0.08) {
    const s = Math.min(maxSpeed, d * 5.5);
    wantX = (dx / d) * s;
    wantZ = (dz / d) * s;
  }
  const accel = d > 0.08 ? 9 : 14;
  p.vel.x = damp(p.vel.x, wantX, accel, dt);
  p.vel.z = damp(p.vel.z, wantZ, accel, dt);
  p.pos.x += p.vel.x * dt;
  p.pos.z += p.vel.z * dt;
  p.pos.x = clamp(p.pos.x, -H - 6, H + 6);
  p.pos.z = clamp(p.pos.z, -PITCH.halfWidth - 6, PITCH.halfWidth + 6);

  const speed = Math.hypot(p.vel.x, p.vel.z);
  if (speed > 0.4) {
    const want = Math.atan2(p.vel.x, p.vel.z);
    let diff = want - p.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.facing += diff * Math.min(1, dt * 12);
  }
  p.kickAnim = Math.max(0, p.kickAnim - dt * 2.8);
  p.diveAnim = Math.max(0, p.diveAnim - dt * 1.5);
  p.celebrate = Math.max(0, p.celebrate - dt * 0.55);
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.touchCooldown = Math.max(0, p.touchCooldown - dt);

  p.human.group.position.copy(p.pos);
  p.human.group.rotation.y = p.facing;
  animateHuman(p.human, dt, {
    speed,
    kick: p.kickAnim > 0.05,
    dive: p.diveAnim > 0.05,
    diveDirection: p.diveDir,
    celebrate: p.celebrate > 0.05,
  });
}

/** Everyone within `radius` of the ball, cheapest first. */
export function nearestToBall(players, ball, radius = Infinity) {
  let best = null;
  let bestD = radius;
  for (const p of players) {
    const d = Math.hypot(p.pos.x - ball.pos.x, p.pos.z - ball.pos.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Push overlapping players apart so the 22 bodies never merge. */
export function separate(players) {
  const min = 0.82;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const nz = dz / d;
        a.pos.x -= nx * push;
        a.pos.z -= nz * push;
        b.pos.x += nx * push;
        b.pos.z += nz * push;
      }
    }
  }
}

export function squadOf(players, side) {
  return players.filter((p) => p.side === side);
}
