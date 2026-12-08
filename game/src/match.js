// One match of football: the two squads, the ball, the officials and the clock,
// moving between kickoff, play, goals, restarts, half time and full time. It
// also owns who the user controls, the possession stats the HUD shows, and the
// little scripted stages the screenshots are taken from.
import * as THREE from '../vendor/three.module.min.js';
import { PITCH, MATCH, PHYSICS, TEAMS } from './config.js';
import { createSquad, placeSquad, movePlayer, separate } from './teams.js';
import { Ball } from './ball.js';
import { buildStadium } from './stadium.js';
import { createOfficials } from './officials.js';
import { updateAI, findCarrier, userKick } from './ai.js';
import { makeRng, clamp, damp } from './random.js';

const H = PITCH.halfLength;
const W = PITCH.halfWidth;
const HW = PITCH.goalWidth / 2;
const NO_INPUT = {
  moveAxis: () => ({ x: 0, z: 0 }),
  sprint: () => false,
  pointer: { x: 0, y: 0, left: false, right: false, clicked: false, rightClicked: false },
  down: () => false,
  pressed: () => false,
  anyPressed: () => false,
  endFrame: () => {},
};

export const GAME_SECONDS_PER_REAL_SECOND = (MATCH.halfGameMinutes * 60) / MATCH.halfRealSeconds;

function clockText(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createMatch(scene, { seed = 20261208 } = {}) {
  const rng = makeRng(seed);
  const stadium = buildStadium(scene, seed);
  const ball = new Ball(scene);
  const squads = {
    home: createSquad(scene, 'home', seed + 1),
    away: createSquad(scene, 'away', seed + 2),
  };
  const players = [...squads.home.players, ...squads.away.players];
  const officials = createOfficials(scene, seed + 3);
  const runtime = { maxSpeed: PHYSICS.maxSpeed };

  const match = {
    rng,
    stadium,
    ball,
    squads,
    players,
    officials,
    runtime,
    state: 'title',
    half: 1,
    score: { home: 0, away: 0 },
    clock: 0, // seconds played in the current half
    timer: 0,
    controlled: null,
    switchTimer: 0,
    controlLock: 0,
    possessionSide: 'home',
    lastTouch: null,
    banner: null,
    feed: [],
    goalSide: null,
    goalEnd: 0,
    scorer: null,
    cheer: 0,
    paused: false,
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      tackles: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
    },
    events: [],
    tackle: null,
    log: null,
    setPiece: null,
    update: null,
    hud: null,
    stage: null,
    start: null,
    restartMatch: null,
    togglePause: null,
    userPass: null,
    userShoot: null,
    switchPlayer: null,
    elapsedClock: null,
  };

  // ---- small helpers -----------------------------------------------------
  function elapsed() {
    return (match.half - 1) * MATCH.halfGameMinutes * 60 + match.clock;
  }

  function log(text, kind = 'info') {
    match.feed.unshift({ text, kind });
    if (match.feed.length > 4) match.feed.pop();
  }

  function allPlayersOf(side) {
    return squads[side].players;
  }

  function outfield(side) {
    return squads[side].players.filter((p) => !p.isKeeper);
  }

  function nearestOutfield(side, point) {
    let best = null;
    let bestD = Infinity;
    for (const p of outfield(side)) {
      const d = Math.hypot(p.pos.x - point.x, p.pos.z - point.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function setControlled(p) {
    if (!p) return;
    match.controlled = p;
    match.controlLock = 1.2;
  }

  function defenderAt(goalX) {
    // the side whose own goal is at goalX (home defends the end its attackDir points away from)
    return TEAMS.home.attackDir === Math.sign(goalX) ? 'away' : 'home';
  }

  // ---- clock and phases --------------------------------------------------
  function kickoff(teamKey) {
    placeSquad(squads.home, true);
    placeSquad(squads.away, true);
    ball.reset(0, 0);
    match.state = 'kickoff';
    match.timer = MATCH.kickoffDelaySeconds;
    match.kickTeam = teamKey;
    match.lastTouch = null;

    // the kicking side's centre forward stands over the ball
    const taker = squads[teamKey].players.find((p) => p.role === 'FW') ?? outfield(teamKey)[0];
    const dir = TEAMS[teamKey].attackDir;
    taker.pos.set(-dir * 0.75, 0, 0.15);
    taker.facing = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    taker.human.group.position.copy(taker.pos);
    taker.human.group.rotation.y = taker.facing;
    match.taker = taker;
    if (teamKey === 'home') setControlled(taker);
    else setControlled(nearestOutfield('home', ball.pos));
    match.controlLock = 2;
  }

  function startHalf(half, kickTeam) {
    match.half = half;
    match.clock = 0;
    kickoff(kickTeam);
  }

  function halftime() {
    match.state = 'halftime';
    match.timer = MATCH.halftimeBreakSeconds;
    match.banner = { title: 'HALF TIME', sub: `${TEAMS.home.short} ${match.score.home} – ${match.score.away} ${TEAMS.away.short}`, kind: 'break' };
    officials.whistle();
    seedHuddle();
  }

  function fulltime() {
    match.state = 'fulltime';
    log(`FULL TIME - ${TEAMS.home.short} ${match.score.home} – ${match.score.away} ${TEAMS.away.short}`, 'info');
    match.banner = { title: 'FULL TIME', sub: `${TEAMS.home.name} ${match.score.home} – ${match.score.away} ${TEAMS.away.name}`, kind: 'break' };
    match.controlled = null;
    officials.whistle();
    match.stadium.screen.draw(TEAMS.home.short, match.score.home, match.score.away, TEAMS.away.short, 'FULL TIME');
  }

  function seedHuddle() {
    // players drift to their own halves during the break
    for (const p of players) {
      p.celebrate = 0;
      p.kickAnim = 0;
      p.diveAnim = 0;
    }
  }

  // ---- goals and restarts ------------------------------------------------
  function goal(scorerSide, goalEnd) {
    match.score[scorerSide] += 1;
    match.state = 'goal';
    match.timer = MATCH.goalCelebrationSeconds;
    match.goalSide = scorerSide;
    match.goalEnd = goalEnd;
    match.cheer = 1;
    const scorers = allPlayersOf(scorerSide).filter((p) => !p.isKeeper);
    const scorer = nearestOutfield(scorerSide, ball.pos) ?? scorers[0];
    match.scorer = scorer;
    for (const p of squads[scorerSide].players) p.celebrate = 1;
    for (const p of squads[scorerSide === 'home' ? 'away' : 'home'].players) p.slump = 1;
    officials.whistle();
    match.banner = {
      title: 'GOAL!',
      sub: `${scorer.name} · ${TEAMS[scorerSide].name}`,
      kind: 'goal',
      side: scorerSide,
    };
    log(`GOAL - ${scorer.name} (${TEAMS[scorerSide].short})`, 'goal');
    match.stadium.screen.draw(TEAMS.home.short, match.score.home, match.score.away, TEAMS.away.short, clockText(elapsed()));
  }

  function restart(kind, x, z, teamKey) {
    match.state = 'restart';
    match.timer = 1.1;
    match.restartKind = kind;
    const spot = new THREE.Vector3(x, 0, z);
    ball.reset(x, z);
    match.lastTouch = null;
    const taking = kind === 'goal-kick' ? squads[teamKey].keeper : nearestOutfield(teamKey, spot);
    const inward = x === 0 ? Math.sign(-z) : -Math.sign(x);
    const dir = new THREE.Vector3(kind === 'throw-in' ? 0 : inward, 0, kind === 'throw-in' ? Math.sign(-z) : 0);
    if (kind === 'throw-in') dir.set(Math.sign(x) || 0.4, 0, Math.sign(-z));
    dir.normalize();
    taking.pos.set(x + dir.x * 0.9, 0, z + dir.z * 0.9);
    taking.facing = Math.atan2(dir.x, dir.z);
    taking.human.group.position.copy(taking.pos);
    taking.human.group.rotation.y = taking.facing;
    taking.touchCooldown = 0;
    match.taker = taking;
    officials.whistle();
    if (kind === 'throw-in' || kind === 'corner') officials.flag(x < 0 ? 0 : 1, true);
    if (teamKey === 'home') setControlled(taking);
    match.controlLock = 2;
    log(`${kind.replace('-', ' ').toUpperCase()} - ${TEAMS[teamKey].short}`, 'restart');
  }

  function outOfPlay() {
    const p = ball.pos;
    if (Math.abs(p.z) > W + 0.25) {
      const team = match.lastTouch ? (match.lastTouch.side === 'home' ? 'away' : 'home') : 'home';
      restart('throw-in', clamp(p.x, -H + 1, H - 1), Math.sign(p.z) * (W - 0.4), team);
      return true;
    }
    if (Math.abs(p.x) > H + 0.25 && Math.abs(p.z) > HW) {
      const goalX = Math.sign(p.x) * H;
      const defender = defenderAt(goalX);
      const attacker = defender === 'home' ? 'away' : 'home';
      if (match.lastTouch && match.lastTouch.side === defender) {
        restart('corner', goalX - Math.sign(p.x) * 0.4, Math.sign(p.z) * (W - 0.4), attacker);
      } else {
        restart('goal-kick', goalX - Math.sign(p.x) * (PITCH.goalAreaDepth + 0.5), 0, defender);
      }
      return true;
    }
    return false;
  }

  // ---- contact: dribbling and loose-ball touches -------------------------
  function ballContacts(dt) {
    const carrier = findCarrier(players, ball, 0.92);
    if (carrier && ball.pos.y < 0.6) {
      const lead = 0.44;
      const wantX = carrier.pos.x + Math.sin(carrier.facing) * lead;
      const wantZ = carrier.pos.z + Math.cos(carrier.facing) * lead;
      ball.vel.x = damp(ball.vel.x, (wantX - ball.pos.x) * 7 + carrier.vel.x * 0.4, 9, dt);
      ball.vel.z = damp(ball.vel.z, (wantZ - ball.pos.z) * 7 + carrier.vel.z * 0.4, 9, dt);
      ball.lastTouch = carrier;
      match.possessionSide = carrier.side;
    }
    // a shoulder or boot on a loose ball knocks it on
    for (const p of players) {
      if (p === carrier || p.touchCooldown > 0) continue;
      const dx = ball.pos.x - p.pos.x;
      const dz = ball.pos.z - p.pos.z;
      if (dx * dx + dz * dz < 0.55 * 0.55 && ball.pos.y < 1.15) {
        const speed = Math.hypot(p.vel.x, p.vel.z);
        if (speed > 0.4) {
          ball.vel.x += p.vel.x * 0.9 + Math.sin(p.facing) * 1.1;
          ball.vel.z += p.vel.z * 0.9 + Math.cos(p.facing) * 1.1;
          ball.lastTouch = p;
          p.touchCooldown = 0.22;
        }
      }
    }
    if (match.lastTouch) match.possessionSide = match.lastTouch.side;
  }

  // ---- the user's man ----------------------------------------------------
  function updateControlled(dt, input) {
    const p = match.controlled;
    if (!p || !input) return;
    const axis = input.moveAxis();
    const wantSprint = input.sprint() && p.stamina > 0.02;
    const speed = wantSprint ? PHYSICS.sprintSpeed : PHYSICS.maxSpeed;
    const moving = axis.x !== 0 || axis.z !== 0;
    const targetX = p.pos.x + axis.x * 4.5;
    const targetZ = p.pos.z + axis.z * 4.5;
    movePlayer(p, moving ? targetX : p.pos.x, moving ? targetZ : p.pos.z, dt, { ...runtime, maxSpeed: speed * (0.72 + 0.28 * p.stamina) });
    p.stamina = clamp(p.stamina + (wantSprint && moving ? -0.15 : 0.10) * dt, 0, 1);
    if (moving) p.facing = Math.atan2(axis.x, axis.z);
    p.human.group.rotation.y = p.facing;

    match.controlLock = Math.max(0, match.controlLock - dt);
    match.switchTimer -= dt;
    if (match.switchTimer <= 0) {
      match.switchTimer = 0.45;
      if (match.controlLock <= 0 && match.state === 'play') {
        const best = nearestOutfield('home', ball.pos);
        if (best && best !== p) {
          const dNow = Math.hypot(p.pos.x - ball.pos.x, p.pos.z - ball.pos.z);
          const dBest = Math.hypot(best.pos.x - ball.pos.x, best.pos.z - ball.pos.z);
          if (dNow > 7 && dBest < dNow - 2.5) setControlled(best);
        }
      }
    }
  }

  // ---- one fixed step ----------------------------------------------------
  function step(dt, input) {
    const inp = input ?? NO_INPUT;
    if (match.state === 'title' || match.state === 'fulltime' || match.paused) {
      animateIdle(dt);
      return;
    }

    if (match.state === 'halftime') {
      match.timer -= dt;
      animateIdle(dt);
      if (match.timer <= 0) {
        TEAMS.home.attackDir *= -1;
        TEAMS.away.attackDir *= -1;
        match.banner = null;
        startHalf(2, 'away');
      }
      return;
    }

    if (match.state === 'goal') {
      match.timer -= dt;
      animateIdle(dt);
      if (match.cheer > 0) match.cheer = Math.max(0, match.cheer - dt * 0.35);
      if (match.timer <= 0) {
        match.banner = null;
        kickoff(match.goalSide === 'home' ? 'away' : 'home');
      }
      return;
    }

    if (match.state === 'restart') {
      match.timer -= dt;
      animateIdle(dt);
      if (match.timer <= 0) {
        match.state = 'play';
        match.banner = null;
        officials.flag(0, false);
        officials.flag(1, false);
      }
      return;
    }

    if (match.state === 'kickoff') {
      match.timer -= dt;
      updateControlled(dt, inp);
      updateAI(match, dt);
      separate(players);
      officials.update(match, dt);
      if (match.timer <= 0) {
        match.state = 'play';
        const dir = TEAMS[match.kickTeam].attackDir;
        ball.kick(dir * 4.5, 0.4, (rng.next() - 0.5) * 2.5, 0);
        ball.lastTouch = match.taker;
      }
      return;
    }

    // ---- live play ----
    match.clock += dt * GAME_SECONDS_PER_REAL_SECOND;
    updateControlled(dt, inp);
    updateAI(match, dt);
    separate(players);
    ballContacts(dt);
    const goalEnd = ball.update(dt);
    officials.update(match, dt);
    match.stats.possession[match.possessionSide] += dt;

    if (goalEnd) {
      const scorer = TEAMS.home.attackDir === 1 ? (goalEnd === 'goal-home' ? 'home' : 'away') : (goalEnd === 'goal-home' ? 'away' : 'home');
      goal(scorer, Math.sign(ball.pos.x) * H);
      return;
    }
    if (outOfPlay()) return;

    if (match.clock >= MATCH.halfGameMinutes * 60) {
      if (match.half === 1) halftime();
      else fulltime();
    }
  }

  function animateIdle(dt) {
    for (const p of players) {
      movePlayer(p, p.pos.x, p.pos.z, dt, runtime);
    }
    officials.update(match, dt);
    if (match.cheer > 0) {
      match.cheer = Math.max(0, match.cheer - dt * 0.35);
    }
    const dy = match.cheer > 0 ? Math.abs(Math.sin(performance.now() * 0.02)) * 0.12 * match.cheer : 0;
    stadium.crowds.forEach((c, i) => {
      const wave = Math.sin(performance.now() * 0.006 + i) * 0.06;
      c.bodies.position.y = dy * (1 + wave);
      c.heads.position.y = dy * (1 + wave);
    });
  }

  // ---- user actions ------------------------------------------------------
  match.tackle = (p, target) => {
    if (p.tackleCd > 0) return;
    p.tackleCd = 0.9;
    const d = Math.hypot(target.pos.x - p.pos.x, target.pos.z - p.pos.z);
    if (d > 2.2) return;
    const win = rng.next() < 0.62;
    if (win) {
      const dx = ball.pos.x - target.pos.x;
      const dz = ball.pos.z - target.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      ball.vel.set((dx / len) * 5 + p.vel.x, 1.0, (dz / len) * 5 + p.vel.z);
      ball.lastTouch = p;
      target.touchCooldown = 0.5;
      match.stats.tackles[p.side] += 1;
      log(`TACKLE - ${p.name} wins it`, 'tackle');
    } else {
      p.tackleCd = 1.4;
      if (rng.next() < 0.25) {
        officials.yellowCard();
        log(`YELLOW CARD - ${p.name}`, 'card');
      }
    }
  };

  match.userPass = (aimPoint) => {
    if (!match.controlled || match.state !== 'play') return;
    const near = Math.hypot(match.controlled.pos.x - ball.pos.x, match.controlled.pos.z - ball.pos.z) < 1.35;
    userKick(match, match.controlled, aimPoint, 0.3, false);
    if (near) {
      match.stats.passes[match.controlled.side] += 1;
      log(`PASS - ${match.controlled.name}`, 'pass');
    }
  };

  match.userShoot = (power, aimPoint) => {
    if (!match.controlled || match.state !== 'play') return;
    const near = Math.hypot(match.controlled.pos.x - ball.pos.x, match.controlled.pos.z - ball.pos.z) < 1.35;
    userKick(match, match.controlled, aimPoint, power, true);
    if (near) {
      match.stats.shots[match.controlled.side] += 1;
      log(`SHOT - ${match.controlled.name}`, 'shot');
    }
  };

  match.switchPlayer = () => {
    const list = outfield('home').slice().sort((a, b) => {
      const da = Math.hypot(a.pos.x - ball.pos.x, a.pos.z - ball.pos.z);
      const db = Math.hypot(b.pos.x - ball.pos.x, b.pos.z - ball.pos.z);
      return da - db;
    });
    const i = list.indexOf(match.controlled);
    setControlled(list[(i + 1) % list.length]);
    match.controlLock = 2;
  };

  match.togglePause = () => {
    if (match.state === 'title' || match.state === 'fulltime') return;
    match.paused = !match.paused;
  };

  match.start = () => {
    if (match.state !== 'title') return;
    match.half = 1;
    match.score.home = 0;
    match.score.away = 0;
    match.stats = { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 }, tackles: { home: 0, away: 0 }, possession: { home: 0, away: 0 } };
    match.feed = [];
    log('KICK OFF - Shaolin Cup final', 'info');
    startHalf(1, 'home');
  };

  match.restartMatch = () => {
    match.state = 'title';
    match.banner = null;
    match.paused = false;
    match.half = 1;
    match.clock = 0;
    match.score.home = 0;
    match.score.away = 0;
    placeSquad(squads.home);
    placeSquad(squads.away);
    ball.reset(0, 0);
    match.controlled = null;
  };

  // A small deterministic scene-setter for the screenshots: real match code,
  // run forward with no input, so every shot is the game as it plays.
  match.stage = (name) => {
    match.start();
    match.state = 'play';
    match.banner = null;
    if (name === 'kickoff') {
      match.clock = 3 * 60 + 12;
      for (let i = 0; i < 30; i++) step(1 / 60, NO_INPUT);
    } else if (name === 'action') {
      match.clock = 37 * 60 + 20;
      match.score.home = 1;
      match.score.away = 0;
      ball.reset(33, 7);
      ball.vel.set(6, 0.4, -2.5);
      const near = squads.home.players[9];
      near.pos.set(30, 0, 5);
      near.facing = Math.PI / 2;
      const foe = squads.away.players[7];
      foe.pos.set(37, 0, 10);
      const mate = squads.home.players[6];
      mate.pos.set(26, 0, 12);
      const chaser = squads.away.players[4];
      chaser.pos.set(34, 0, 1);
      squads.away.keeper.pos.set(H - 1.6, 0, 2.5);
      match.controlled = near;
      for (let i = 0; i < 90; i++) step(1 / 60, NO_INPUT);
      log('SHOT - Luo Feng tests the keeper', 'shot');
      match.clock = 37 * 60 + 24;
    } else if (name === 'goal') {
      match.half = 2;
      match.clock = 18 * 60 + 45;
      match.score.home = 2;
      match.score.away = 1;
      ball.pos.set(H - 0.8, 0.5, 2.0);
      goal('home', H);
      for (let i = 0; i < 45; i++) step(1 / 60, NO_INPUT);
      // Keep the scorer in the foreground of the celebration shot, by the goal he just scored.
      if (match.scorer) {
        match.scorer.pos.set(H - 9, 0, 6);
        match.scorer.facing = -Math.PI / 2;
        match.scorer.human.group.position.copy(match.scorer.pos);
        match.scorer.human.group.rotation.y = match.scorer.facing;
        match.scorer.celebrate = 1;
        const mates = squads.home.players.filter((p) => !p.isKeeper && p !== match.scorer).slice(0, 3);
        mates.forEach((p, i) => {
          p.pos.set(H - 12 + i * 2.8, 0, 3.5 + (i % 2) * 4.2);
          p.facing = -Math.PI / 2;
          p.human.group.position.copy(p.pos);
          p.human.group.rotation.y = p.facing;
          p.celebrate = 1;
        });
      }
    } else if (name === 'fulltime') {
      match.clock = 45 * 60;
      match.half = 2;
      match.score.home = 3;
      match.score.away = 2;
      match.stats.shots = { home: 14, away: 9 };
      match.stats.passes = { home: 216, away: 190 };
      match.stats.possession = { home: 318, away: 292 };
      fulltime();
      for (let i = 0; i < 20; i++) step(1 / 60, NO_INPUT);
    }
    return match;
  };

  match.elapsedClock = elapsed;
  match.update = (dt, input) => step(dt, input ?? NO_INPUT);
  match.hud = () => {
    const total = elapsed();
    const possHome = match.stats.possession.home;
    const possAway = match.stats.possession.away;
    const poss = possHome + possAway > 0 ? possHome / (possHome + possAway) : 0.5;
    return {
      state: match.state,
      paused: match.paused,
      half: match.half,
      scoreHome: match.score.home,
      scoreAway: match.score.away,
      clock: clockText(total),
      halfLabel: match.half === 1 ? '1ST HALF' : '2ND HALF',
      banner: match.banner,
      feed: match.feed,
      possession: poss,
      controlled: match.controlled
        ? {
            name: match.controlled.name,
            number: match.controlled.number,
            stamina: match.controlled.stamina,
            role: match.controlled.role,
          }
        : null,
      shots: match.stats.shots,
      passes: match.stats.passes,
    };
  };

  // opening tableau behind the title card
  placeSquad(squads.home);
  placeSquad(squads.away);
  match.controlled = null;
  return match;
}
