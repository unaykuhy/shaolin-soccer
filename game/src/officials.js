// The referee who follows play and blows for goals and restarts, and the two
// linesmen who patrol the touchlines with flags.
import * as THREE from '../vendor/three.module.min.js';
import { PITCH } from './config.js';
import { createHuman, createKit, animateHuman, SKIN_TONES, HAIR_COLORS } from './characters.js';
import { movePlayer } from './teams.js';
import { clamp } from './random.js';

const H = PITCH.halfLength;
const W = PITCH.halfWidth;

function officialKit(shirt, trim, teamShort) {
  const team = { short: teamShort, crest: { bg: '#15161a', fg: '#e8e6df', rim: '#e8e6df' } };
  const kit = {
    shirt: new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.7 }),
    trim: new THREE.MeshStandardMaterial({ color: trim, roughness: 0.6 }),
    shorts: new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.7 }),
    socks: new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.75 }),
    number: 0xffffff,
    keeper: false,
    glove: null,
    team,
  };
  return kit;
}

function makeOfficial(scene, { shirt, trim, short, skin, hair, x, z }) {
  const human = createHuman({ kit: officialKit(shirt, trim, short), skin, hair, showNumber: false });
  human.group.position.set(x, 0, z);
  scene.add(human.group);
  return {
    human,
    pos: new THREE.Vector3(x, 0, z),
    vel: new THREE.Vector3(),
    facing: 0,
    kickAnim: 0,
    diveAnim: 0,
    celebrate: 0,
    cooldown: 0,
    touchCooldown: 0,
    isKeeper: false,
    whistle: 0,
    flag: 0,
    card: 0,
  };
}

export function createOfficials(scene, seed = 3) {
  const ref = makeOfficial(scene, { shirt: 0x181a20, trim: 0xe8c84a, short: 'REF', skin: SKIN_TONES[1], hair: HAIR_COLORS[0], x: 0, z: 4 });
  const lineA = makeOfficial(scene, { shirt: 0x181a20, trim: 0xf0f0ea, short: 'AR1', skin: SKIN_TONES[3], hair: HAIR_COLORS[2], x: 0, z: -W - 1.5 });
  const lineB = makeOfficial(scene, { shirt: 0x181a20, trim: 0xf0f0ea, short: 'AR2', skin: SKIN_TONES[4], hair: HAIR_COLORS[1], x: 0, z: W + 1.5 });

  // flags for the linesmen, a small card for the referee
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xe8a020, side: THREE.DoubleSide });
  for (const l of [lineA, lineB]) {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), flagMat);
    flag.position.set(0.1, -0.22, 0);
    l.human.parts.elbowR.add(flag);
    l.flagMesh = flag;
    flag.visible = false;
  }
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.16), new THREE.MeshBasicMaterial({ color: 0xf0d040, side: THREE.DoubleSide }));
  card.position.set(0.06, -0.24, 0.02);
  ref.human.parts.elbowR.add(card);
  ref.cardMesh = card;
  card.visible = false;

  return {
    ref,
    lines: [lineA, lineB],
    whistle() {
      ref.whistle = 1;
    },
    flag(index, on = true) {
      const l = [lineA, lineB][index];
      l.flag = on ? 1 : 0;
      l.flagMesh.visible = on;
    },
    yellowCard() {
      ref.card = 1.6;
      ref.cardMesh.visible = true;
    },
    update(match, dt) {
      const ball = match.ball;
      ref.whistle = Math.max(0, ref.whistle - dt * 1.2);
      ref.card = Math.max(0, ref.card - dt);
      if (ref.card <= 0) ref.cardMesh.visible = false;

      // referee trails the play, staying a few metres off the ball
      const offset = new THREE.Vector3(-ball.pos.x * 0.15 + 6, 0, ball.pos.z * 0.25 + 7);
      const tx = clamp(ball.pos.x * 0.75 + offset.x, -H + 4, H - 4);
      const tz = clamp(ball.pos.z * 0.6 + offset.z, -W + 4, W - 4);
      movePlayer(ref, tx, tz, dt, { ...match.runtime, maxSpeed: 6.6 });
      if (ref.whistle > 0.2) {
        ref.human.parts.shoulderR.rotation.x = -2.7;
        ref.human.parts.elbowR.rotation.x = -1.4;
      }
      if (ref.card > 0) {
        ref.human.parts.shoulderR.rotation.x = -2.4;
        ref.human.parts.elbowR.rotation.x = -0.6;
      }

      // linesmen: one per half, hugging their touchline, flag up on restarts
      const halfs = [clamp(ball.pos.x, -H, 0), clamp(ball.pos.x, 0, H)];
      [lineA, lineB].forEach((l, i) => {
        const lx = halfs[i] + (i === 0 ? 8 : -8);
        movePlayer(l, clamp(lx, -H + 2, H - 2), l.pos.z, dt, { ...match.runtime, maxSpeed: 6.2 });
        l.human.group.rotation.y = i === 0 ? 0 : Math.PI;
      });
    },
  };
}
