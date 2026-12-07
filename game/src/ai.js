// Team brains: shape-holding, pressing, dribbling, passing, shooting and
// goalkeeping. One function decides every non-controlled player each frame.
import * as THREE from '../vendor/three.module.min.js';
import { PITCH } from './config.js';
import { movePlayer, formationHome } from './teams.js';
import { clamp } from './random.js';

const H = PITCH.halfLength;
const HW = PITCH.goalWidth / 2;

export function findCarrier(players, ball, radius = 0.95) {
  let best = null;
  let bestD = radius;
  for (const p of players) {
    if (p.touchCooldown > 0 && p.isKeeper) continue;
    const d = Math.hypot(p.pos.x - ball.pos.x, p.pos.z - ball.pos.z);
    if (d < bestD && ball.pos.y < 1.35) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function opponentNearest(match, p, players) {
  let best = null;
  let bestD = Infinity;
  for (const o of players) {
    if (o.side === p.side) continue;
    const d = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return { player: best, dist: bestD };
}

function goalOf(p) {
  return new THREE.Vector3(p.team.attackDir * H, 0, 0);
}

function openTeammates(match, p) {
  const list = [];
  for (const mate of match.players) {
    if (mate.side !== p.side || mate === p || mate.isKeeper) continue;
    const d = Math.hypot(mate.pos.x - p.pos.x, mate.pos.z - p.pos.z);
    if (d < 3 || d > 42) continue;
    const { dist } = opponentNearest(match, mate, match.players);
    const advance = (mate.pos.x - p.pos.x) * p.team.attackDir;
    list.push({ mate, d, space: dist, score: advance * 0.6 + dist * 0.5 - d * 0.1 });
  }
  list.sort((a, b) => b.score - a.score);
  return list;
}

export function kickTowards(match, p, target, power, loft) {
  const ball = match.ball;
  const dx = target.x - ball.pos.x;
  const dz = target.z - ball.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  let spread = 0.06;
  if (p.isKeeper) spread = 0.1;
  const errX = (match.rng.next() - 0.5) * spread * d;
  const errZ = (match.rng.next() - 0.5) * spread * d;
  ball.kick(((dx + errX) / d) * power, loft, ((dz + errZ) / d) * power, 0);
  ball.lastTouch = p;
  p.kickAnim = 1;
  p.cooldown = 0.35;
  p.touchCooldown = 0.25;
  if (match.events) match.events.push({ type: 'kick', player: p });
}

function decideWithBall(match, p) {
  const ball = match.ball;
  const goal = goalOf(p);
  const distGoal = Math.hypot(goal.x - p.pos.x, p.pos.z);
  const pressure = opponentNearest(match, p, match.players).dist;
  const options = openTeammates(match, p);

  // Clear danger deep in our own half.
  if (p.pos.x * p.team.attackDir < -28 && pressure < 3.2) {
    const mate = options[0];
    if (mate) kickTowards(match, p, mate.mate.pos, 15, 3.2);
    else kickTowards(match, p, goal, 20, 4.5);
    return;
  }

  // Shoot when close enough and the angle is not silly.
  const angle = Math.abs(Math.atan2(p.pos.z, Math.abs(goal.x - p.pos.x)));
  if (distGoal < 21 && angle < 0.7 && pressure > 1.1) {
    const aim = new THREE.Vector3(goal.x, 0, (match.rng.next() - 0.5) * HW * 1.1);
    const power = clamp(16 + distGoal * 0.45, 17, 26);
    kickTowards(match, p, aim, power, clamp(1.6 + distGoal * 0.09, 1.8, 4.2));
    return;
  }

  // Pass to the best open runner, or lay it off.
  const best = options[0];
  if (best && (pressure < 2.6 || best.score > 14)) {
    const lead = best.d * 0.045;
    const target = new THREE.Vector3(
      best.mate.pos.x + best.mate.vel.x * lead,
      0,
      best.mate.pos.z + best.mate.vel.z * lead,
    );
    kickTowards(match, p, target, clamp(8 + best.d * 0.55, 9, 21), clamp(0.4 + best.d * 0.05, 0.5, 2.4));
    return;
  }

  if (pressure < 1.6) {
    // Shield or hoof it forward.
    const target = new THREE.Vector3(p.pos.x + p.team.attackDir * 12, 0, p.pos.z * 0.4);
    kickTowards(match, p, target, 11, 1.2);
  }
}

function dribbleTarget(p, ball) {
  const goal = goalOf(p);
  const dx = goal.x - p.pos.x;
  const dz = goal.z - p.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  // weave a little so it does not look like a straight line
  const wob = Math.sin(p.pos.x * 0.35 + p.pos.z * 0.2) * 2.2;
  return new THREE.Vector3(p.pos.x + (dx / d) * 4 - (dz / d) * wob * 0.25, 0, p.pos.z + (dz / d) * 4 + (dx / d) * wob * 0.25);
}

function keeperLogic(match, k, dt) {
  const ball = match.ball;
  const goalX = -k.team.attackDir * H;
  const ownGoal = new THREE.Vector3(goalX, 0, 0);
  const toBall = new THREE.Vector3().subVectors(ball.pos, ownGoal);
  toBall.y = 0;
  const dist = toBall.length();
  toBall.normalize();
  const out = clamp(1.6 + Math.max(0, 34 - dist) * 0.13, 1.6, 7);
  const target = new THREE.Vector3(ownGoal.x + toBall.x * out, 0, ownGoal.z + toBall.z * out);
  target.z = clamp(target.z, -6, 6);
  target.x = clamp(target.x, goalX - 2, goalX + 2);
  movePlayer(k, target.x, target.z, dt, match.runtime);

  const ballDist = Math.hypot(ball.pos.x - k.pos.x, ball.pos.z - k.pos.z);
  // dive at a fast ball coming in
  const incoming = (k.team.attackDir > 0 ? ball.vel.x < -2 : ball.vel.x > 2);
  if (incoming && ballDist < 8 && k.diveAnim <= 0.05) {
    k.diveAnim = 1;
    k.diveDir = Math.sign(ball.pos.z - k.pos.z) || 1;
  }
  // claim or clear
  if (ballDist < 1.25 && ball.pos.y < 2.2 && k.cooldown <= 0) {
    const dir = k.team.attackDir;
    kickTowards(match, k, new THREE.Vector3(k.pos.x + dir * 40, 0, (match.rng.next() - 0.5) * 40), 24, 7);
  }
}

export function updateAI(match, dt) {
  const { ball, players, controlled } = match;
  const carrier = findCarrier(players, ball);
  match.carrier = carrier;

  for (const squad of [match.squads.home, match.squads.away]) {
    const side = squad.side;
    const ownCarrier = carrier && carrier.side === side ? carrier : null;
    // chaser: nearest outfield player to the ball, never the user's man
    let chaser = null;
    let chaserD = Infinity;
    for (const p of squad.players) {
      if (p.isKeeper || p === controlled) continue;
      const d = Math.hypot(p.pos.x - ball.pos.x, p.pos.z - ball.pos.z);
      if (d < chaserD) {
        chaserD = d;
        chaser = p;
      }
    }

    for (const p of squad.players) {
      if (p === controlled) continue;
      if (p.isKeeper) {
        keeperLogic(match, p, dt);
        continue;
      }
      p.think = (p.think ?? match.rng.next()) - dt;
      let target;
      if (ownCarrier === p) {
        // carry the ball, then decide to release it
        if (p.think <= 0) {
          decideWithBall(match, p);
          p.think = 0.35 + match.rng.next() * 0.45;
        }
        target = dribbleTarget(p, ball);
        const speed = Math.min(match.runtime.maxSpeed * 0.92, 6.8);
        movePlayer(p, target.x, target.z, dt, { ...match.runtime, maxSpeed: speed });
        continue;
      } else if (ownCarrier) {
        // support: push into space ahead of the ball
        const base = formationHome(p.team, p.slot);
        const shift = (ball.pos.x - base.x) * 0.45;
        target = new THREE.Vector3(
          clamp(base.x + shift + p.team.attackDir * 4, -H + 4, H - 4),
          0,
          clamp(base.z * 0.85 + ball.pos.z * 0.2, -PITCH.halfWidth + 3, PITCH.halfWidth - 3),
        );
      } else if (p === chaser) {
        // press: aim at the ball with a little lead
        target = new THREE.Vector3(ball.pos.x + ball.vel.x * 0.16, 0, ball.pos.z + ball.vel.z * 0.16);
      } else {
        // defensive shape: sag toward the ball, stay in the zone
        const base = formationHome(p.team, p.slot);
        const sag = 0.32;
        target = new THREE.Vector3(
          clamp(base.x + (ball.pos.x - base.x) * sag, -H + 3, H - 3),
          0,
          clamp(base.z + (ball.pos.z - base.z) * sag, -PITCH.halfWidth + 2, PITCH.halfWidth - 2),
        );
      }
      movePlayer(p, target.x, target.z, dt, match.runtime);
    }
  }
}

/** The user's kicking: pass toward a point, or a charged shot. */
export function userKick(match, p, aimPoint, power, isShot) {
  const ball = match.ball;
  const d = Math.hypot(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
  if (d > 1.35) {
    // no ball: attempt a tackle on the carrier
    const target = match.carrier;
    if (target && target.side !== p.side && Math.hypot(target.pos.x - p.pos.x, target.pos.z - p.pos.z) < 2.2) {
      match.tackle(p, target);
    }
    return;
  }
  const target = new THREE.Vector3(aimPoint.x, 0, aimPoint.z);
  if (isShot) {
    kickTowards(match, p, target, 18 + power * 14, 1.8 + power * 3.2);
  } else {
    const dist = Math.hypot(target.x - ball.pos.x, target.z - ball.pos.z);
    kickTowards(match, p, target, clamp(9 + dist * 0.5, 10, 22), clamp(0.3 + dist * 0.04, 0.4, 2.0));
  }
  p.touchCooldown = 0.3;
}
