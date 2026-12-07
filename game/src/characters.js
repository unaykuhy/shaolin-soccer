// Smooth, anatomically-shaped footballers at a 7.5-head, 1.8 m scale, plus their
// run / kick / dive / celebration animation. Bodies are surfaces of revolution
// (lathes) with real tapers - broad shoulders, a waist, thighs heavier than
// calves, upper arms heavier than forearms - never capsules. One shared builder
// serves players, goalkeepers, the referee and the linesmen.
import * as THREE from '../vendor/three.module.min.js';
import { numberTexture, crestTexture } from './textures.js';

export const SKIN_TONES = [0xf1c8a8, 0xe3b38c, 0xc98e64, 0xa06a43, 0x7c5030, 0x5e3c22];
export const HAIR_COLORS = [0x14100c, 0x241a12, 0x3d2a18, 0x5a3c22, 0x1b1b1b, 0x101014];

const geoCache = new Map();
function cached(key, make) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

const sphere = (r, w = 16, h = 12) =>
  cached(`sph-${r}-${w}-${h}`, () => new THREE.SphereGeometry(r, w, h));

/** A tapered limb / torso: profile [[radius, y], ...] revolved around Y. */
function lathe(key, profile, seg = 16) {
  return cached(`lathe-${key}`, () => {
    const pts = profile
      .map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y))
      .sort((a, b) => a.y - b.y);
    return new THREE.LatheGeometry(pts, seg);
  });
}

/** Push a lathe's vertices in and out a little so a shirt reads as cloth, not armour. */
function clothify(geo, amp = 0.01, freq = 6, yfreq = 30) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(z, x);
    const k = 1 + amp * Math.sin(a * freq + pos.getY(i) * yfreq);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.0,
    map: opts.map ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    side: opts.side ?? THREE.FrontSide,
  });
}

function addMesh(parent, geometry, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, shadow = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(sx, sy, sz);
  m.castShadow = shadow;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

export function createKit(team, keeper = false) {
  const k = keeper ? team.keeper : team.kit;
  return {
    shirt: mat(k.shirt, { roughness: 0.68 }),
    trim: mat(k.trim, { roughness: 0.6 }),
    shorts: mat(k.shorts, { roughness: 0.7 }),
    socks: mat(k.socks, { roughness: 0.75 }),
    number: k.number,
    keeper,
    team,
    glove: keeper ? mat(0xf2f2ea, { roughness: 0.5 }) : null,
  };
}

const skinMats = new Map();
function skinMat(tone) {
  let m = skinMats.get(tone);
  if (!m) {
    m = mat(tone, { roughness: 0.78 });
    skinMats.set(tone, m);
  }
  return m;
}
const hairMats = new Map();
function hairMat(color) {
  let m = hairMats.get(color);
  if (!m) {
    m = mat(color, { roughness: 0.9 });
    hairMats.set(color, m);
  }
  return m;
}
const eyeWhite = mat(0xf6f3ec, { roughness: 0.4 });
const irisMat = mat(0x4a3320, { roughness: 0.35 });
const pupilMat = mat(0x120e0a, { roughness: 0.3 });
const browMat = mat(0x1c140e, { roughness: 0.9 });
const lipMat = mat(0x9a4a42, { roughness: 0.8 });
const mouthMat = mat(0x5c2a24, { roughness: 0.8 });
const bootMat = mat(0x14161c, { roughness: 0.45, metalness: 0.15 });
const soleMat = mat(0xd8d6cf, { roughness: 0.6 });
const studMat = mat(0x2a2c34, { roughness: 0.5 });
const laceMat = mat(0xe8e6df, { roughness: 0.7 });

// ---- shared geometries ---------------------------------------------------
// Profiles are in metres, relative to the joint that carries them, and each
// limb is fattest at its root and tapers to a narrow joint.
const G = {
  thigh: lathe('thigh', [[0.063, -0.46], [0.070, -0.40], [0.082, -0.32], [0.095, -0.20], [0.102, -0.08], [0.096, 0.0]], 14),
  calf: lathe('calf', [[0.035, -0.42], [0.040, -0.36], [0.050, -0.28], [0.064, -0.18], [0.072, -0.08], [0.062, 0.0]], 14),
  knee: sphere(0.061, 12, 10),
  upperArm: lathe('upperArm', [[0.039, -0.30], [0.043, -0.22], [0.049, -0.14], [0.056, -0.06], [0.058, 0.0]], 12),
  foreArm: lathe('foreArm', [[0.026, -0.27], [0.030, -0.20], [0.037, -0.12], [0.043, -0.05], [0.042, 0.0]], 12),
  elbow: sphere(0.042, 10, 8),
  torso: clothify(lathe('torso', [
    [0.132, 0.06], [0.140, 0.14], [0.145, 0.20], [0.158, 0.27],
    [0.174, 0.34], [0.184, 0.40], [0.188, 0.45], [0.176, 0.49], [0.140, 0.52], [0.075, 0.545],
  ], 22), 0.012, 6, 26),
  pelvis: lathe('pelvis', [[0.138, -0.07], [0.150, -0.04], [0.162, 0.0], [0.168, 0.05], [0.158, 0.10]], 18),
  shortsLeg: lathe('shortsLeg', [[0.112, -0.21], [0.116, -0.16], [0.120, -0.09], [0.122, -0.04]], 14),
  sleeve: lathe('sleeve', [[0.058, -0.15], [0.064, -0.10], [0.072, -0.04], [0.078, 0.02]], 12),
  sock: lathe('sock', [[0.040, -0.42], [0.046, -0.36], [0.056, -0.28], [0.068, -0.18], [0.075, -0.12]], 12),
  neck: lathe('neck', [[0.048, 0.0], [0.050, 0.04], [0.054, 0.08], [0.056, 0.11]], 12),
  palm: sphere(0.04, 12, 10),
  finger: lathe('finger', [[0.006, -0.055], [0.008, -0.04], [0.010, -0.02], [0.011, 0.0]], 8),
  thumb: lathe('thumb', [[0.008, -0.05], [0.010, -0.03], [0.012, 0.0]], 8),
  boot: sphere(0.055, 14, 10),
  toe: sphere(0.042, 12, 8),
  heel: sphere(0.044, 10, 8),
  sole: new THREE.BoxGeometry(0.092, 0.016, 0.235),
  lace: new THREE.BoxGeometry(0.045, 0.008, 0.012),
  stud: new THREE.CylinderGeometry(0.008, 0.008, 0.012, 5),
  collar: new THREE.TorusGeometry(0.058, 0.012, 8, 16),
  band: new THREE.TorusGeometry(0.052, 0.010, 8, 14),
  eye: sphere(0.0185, 10, 8),
  iris: sphere(0.0095, 8, 8),
  brow: sphere(0.02, 8, 6),
  ear: sphere(0.022, 8, 8),
  nose: sphere(0.020, 8, 8),
  nostril: sphere(0.008, 6, 6),
  lip: sphere(0.016, 8, 6),
  jaw: sphere(0.078, 14, 12),
  skull: sphere(0.115, 20, 16),
  hairCap: new THREE.SphereGeometry(0.121, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.38),
  bun: sphere(0.032, 8, 8),
  cheek: sphere(0.03, 8, 8),
  chin: sphere(0.032, 8, 8),
};

/**
 * Build one human. Returns { group, parts, kit, number }.
 * group's origin is at the feet; the model faces +z.
 */
export function createHuman({ kit, skin = SKIN_TONES[2], hair = HAIR_COLORS[0], number = 1, captain = false, keeper = false, sleeve = true, showNumber = true }) {
  const group = new THREE.Group();
  const parts = {};
  const skinM = skinMat(skin);
  const hairM = hairMat(hair);

  // ---- legs: hip joint -> thigh -> knee joint -> calf/sock -> boot --------
  const hipY = 0.95;
  const hipX = 0.092;
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * hipX, hipY, 0);
    group.add(hip);

    addMesh(hip, G.thigh, skinM, { z: 0.005 });
    addMesh(hip, G.shortsLeg, kit.shorts, { y: -0.03, sz: 0.96 });

    const knee = new THREE.Group();
    knee.position.set(0, -0.45, 0);
    hip.add(knee);
    addMesh(knee, G.knee, skinM, { sz: 0.92 });
    addMesh(knee, G.calf, skinM);
    addMesh(knee, G.sock, kit.socks, { sx: 1.02, sz: 1.02 });
    addMesh(knee, G.band, kit.trim, { y: -0.13, rx: Math.PI / 2, sx: 1.02, sz: 1.02, shadow: false });

    // boot: ankle collar, upper, toe box, heel, laces, sole, studs
    const boot = new THREE.Group();
    boot.position.set(0, -0.42, 0);
    knee.add(boot);
    addMesh(boot, G.boot, bootMat, { y: -0.005, z: 0.035, sx: 0.82, sy: 0.62, sz: 2.05 });
    addMesh(boot, G.toe, bootMat, { y: -0.012, z: 0.135, sx: 0.9, sy: 0.58, sz: 1.1 });
    addMesh(boot, G.heel, bootMat, { y: -0.008, z: -0.045, sx: 0.86, sy: 0.62, sz: 0.9 });
    addMesh(boot, lathe('ankleCollar', [[0.040, -0.05], [0.046, -0.02], [0.050, 0.02]], 10), bootMat, { y: 0.0, z: -0.005 });
    for (let i = 0; i < 3; i++) addMesh(boot, G.lace, laceMat, { y: 0.022 - i * 0.004, z: 0.05 + i * 0.028, rx: 0.22, shadow: false });
    addMesh(boot, G.sole, soleMat, { y: -0.033, z: 0.045, shadow: false });
    for (const [sx, sz] of [[-0.028, 0.11], [0.028, 0.11], [-0.028, -0.03], [0.028, -0.03], [-0.026, 0.04], [0.026, 0.04]]) {
      addMesh(boot, G.stud, studMat, { x: sx, y: -0.045, z: sz, shadow: false });
    }

    if (side === -1) {
      parts.hipL = hip;
      parts.kneeL = knee;
      parts.bootL = boot;
    } else {
      parts.hipR = hip;
      parts.kneeR = knee;
      parts.bootR = boot;
    }
  }

  // ---- pelvis, shorts and the torso lathe --------------------------------
  const spine = new THREE.Group();
  spine.position.set(0, hipY, 0);
  group.add(spine);
  parts.spine = spine;
  parts.spineBaseY = hipY;

  addMesh(spine, G.pelvis, kit.shorts, { y: 0.0, sz: 0.8, sx: 1.02 });
  addMesh(spine, G.band, kit.trim, { y: 0.085, rx: Math.PI / 2, sz: 0.82, sx: 1.04, shadow: false });

  const torso = addMesh(spine, G.torso, kit.shirt, { sz: 0.76, sx: 1.02 });
  parts.torso = torso;

  // collar
  addMesh(spine, G.collar, kit.trim, { y: 0.535, rx: Math.PI / 2, sz: 0.78, shadow: false });

  // chest + back numbers (flat decals a hair off the curved shirt)
  if (showNumber) {
    const numColor = `#${kit.number.toString(16).padStart(6, '0')}`;
    const chestNum = new THREE.Mesh(
      new THREE.PlaneGeometry(0.115, 0.115),
      new THREE.MeshBasicMaterial({ map: numberTexture(number, numColor), transparent: true, depthWrite: false }),
    );
    chestNum.position.set(0, 0.335, 0.148);
    spine.add(chestNum);
    const backNum = new THREE.Mesh(
      new THREE.PlaneGeometry(0.215, 0.215),
      new THREE.MeshBasicMaterial({ map: numberTexture(number, numColor), transparent: true, depthWrite: false }),
    );
    backNum.position.set(0, 0.315, -0.142);
    backNum.rotation.y = Math.PI;
    spine.add(backNum);
  }

  // crest on the shirt
  const crest = new THREE.Mesh(
    new THREE.PlaneGeometry(0.05, 0.05),
    new THREE.MeshBasicMaterial({ map: crestTexture(kit.team ?? { short: 'FC', crest: { bg: '#fff', fg: '#000', rim: '#000' } }), transparent: true, depthWrite: false }),
  );
  crest.position.set(-0.072, 0.405, 0.138);
  spine.add(crest);

  // ---- arms: shoulder joint -> sleeve -> upper arm -> elbow -> forearm ---
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.198, 0.455, 0);
    spine.add(shoulder);
    addMesh(shoulder, sphere(0.07, 12, 10), kit.shirt, { y: 0.005, shadow: false });
    if (sleeve) addMesh(shoulder, G.sleeve, kit.shirt, { y: -0.02, sx: 1.04 });
    addMesh(shoulder, G.band, kit.trim, { y: -0.155, rx: Math.PI / 2, sx: 1.05, shadow: false });
    addMesh(shoulder, G.upperArm, skinM);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.30, 0);
    shoulder.add(elbow);
    addMesh(elbow, G.elbow, skinM, { shadow: false });
    addMesh(elbow, G.foreArm, skinM);

    // hand: palm, four fingers, a thumb
    const hand = new THREE.Group();
    hand.position.set(0, -0.265, 0);
    elbow.add(hand);
    const handMat = keeper ? kit.glove : skinM;
    addMesh(hand, G.palm, handMat, { y: -0.022, sx: 0.85, sy: 1.15, sz: 0.5, shadow: false });
    for (let f = 0; f < 4; f++) {
      addMesh(hand, G.finger, handMat, {
        x: (f - 1.5) * 0.0145, y: -0.058, z: 0.002, rx: 0.22, rz: (f - 1.5) * -0.05,
        sy: 1 - Math.abs(f - 1.5) * 0.09, shadow: false,
      });
    }
    addMesh(hand, G.thumb, handMat, { x: side * 0.027, y: -0.038, z: 0.014, rz: side * 0.95, rx: 0.35, shadow: false });

    if (captain && side === 1) {
      addMesh(shoulder, G.band, mat(0xe8c84a, { roughness: 0.4, metalness: 0.3 }), { y: -0.075, rx: Math.PI / 2, sx: 1.1, shadow: false });
    }
    if (side === -1) {
      parts.shoulderL = shoulder;
      parts.elbowL = elbow;
    } else {
      parts.shoulderR = shoulder;
      parts.elbowR = elbow;
    }
  }

  // ---- neck + head -------------------------------------------------------
  addMesh(spine, G.neck, skinM, { y: 0.50 });
  const head = new THREE.Group();
  head.position.set(0, 0.60, 0);
  spine.add(head);
  parts.head = head;

  // skull, jaw, chin, cheeks
  addMesh(head, G.skull, skinM, { y: 0.085, sx: 0.92, sy: 1.05, sz: 0.94 });
  addMesh(head, G.jaw, skinM, { y: 0.022, z: 0.02, sx: 0.9, sy: 0.8, sz: 0.9, shadow: false });
  addMesh(head, G.chin, skinM, { y: -0.048, z: 0.083, sx: 1.2, sy: 0.78, sz: 0.9, shadow: false });
  for (const s of [-1, 1]) addMesh(head, G.cheek, skinM, { x: s * 0.053, y: 0.058, z: 0.082, sy: 0.75, sz: 0.55, shadow: false });

  // ears
  for (const s of [-1, 1]) {
    addMesh(head, G.ear, skinM, { x: s * 0.106, y: 0.078, z: -0.006, sx: 0.55, sy: 1.25, shadow: false });
    addMesh(head, sphere(0.011, 6, 6), skinMat(Math.max(0, skin - 0x101010)), { x: s * 0.111, y: 0.078, z: 0.0, sx: 0.4, sy: 1.0, shadow: false });
  }

  // nose: bridge, tip, nostrils
  addMesh(head, lathe('noseBridge', [[0.011, -0.03], [0.013, 0.0], [0.016, 0.035]], 8), skinM, { y: 0.07, z: 0.104, rx: 0.22, shadow: false });
  addMesh(head, G.nose, skinM, { y: 0.042, z: 0.112, sx: 0.95, sy: 0.85, sz: 1.05, shadow: false });
  for (const s of [-1, 1]) addMesh(head, G.nostril, skinMat(Math.max(0, skin - 0x181818)), { x: s * 0.011, y: 0.034, z: 0.126, sx: 0.6, sz: 0.5, shadow: false });

  // eyes: white, iris, pupil, upper lid, brow
  for (const s of [-1, 1]) {
    addMesh(head, G.eye, eyeWhite, { x: s * 0.040, y: 0.088, z: 0.104, sx: 1.1, sy: 0.7, sz: 0.5, shadow: false });
    addMesh(head, G.iris, irisMat, { x: s * 0.040, y: 0.088, z: 0.111, sy: 1.0, sz: 0.5, shadow: false });
    addMesh(head, G.iris, pupilMat, { x: s * 0.040, y: 0.088, z: 0.114, sx: 0.55, sy: 0.55, sz: 0.4, shadow: false });
    addMesh(head, G.brow, hairM, { x: s * 0.043, y: 0.116, z: 0.109, sx: 1.5, sy: 0.2, sz: 0.3, rz: s * -0.14, shadow: false });
    addMesh(head, sphere(0.021, 8, 6), skinM, { x: s * 0.040, y: 0.099, z: 0.108, sx: 1.15, sy: 0.38, sz: 0.5, shadow: false });
  }

  // mouth: upper and lower lip with a dark seam
  addMesh(head, G.lip, lipMat, { y: 0.002, z: 0.106, sx: 1.55, sy: 0.38, sz: 0.55, shadow: false });
  addMesh(head, G.lip, lipMat, { y: -0.010, z: 0.105, sx: 1.35, sy: 0.42, sz: 0.55, shadow: false });
  addMesh(head, sphere(0.013, 8, 6), mouthMat, { y: -0.004, z: 0.112, sx: 1.7, sy: 0.1, sz: 0.25, shadow: false });

  // hair: a cap with a real hairline, a back mass, sideburns and - for some -
  // a Shaolin topknot, so the squad is not 22 identical heads
  addMesh(head, G.hairCap, hairM, { y: 0.102, sy: 1.1, sz: 1.0, shadow: false });
  if (number % 4 !== 3) addMesh(head, sphere(0.076, 14, 10), hairM, { y: number % 4 === 2 ? 0.045 : 0.07, z: -0.055, sy: number % 4 === 2 ? 1.45 : 1.2, sz: 0.8, shadow: false });
  for (const s of [-1, 1]) addMesh(head, sphere(0.018, 6, 6), hairM, { x: s * 0.097, y: 0.05, z: 0.022, sx: 0.55, sy: 1.7, sz: 0.8, shadow: false });
  if (number % 4 === 0) addMesh(head, G.bun, hairM, { y: 0.225, z: -0.045, sy: 0.9, shadow: false });

  parts.height = 1.8;
  return { group, parts, kit, number };
}

const MOTIONS = new WeakMap();

function motionOf(h) {
  let m = MOTIONS.get(h);
  if (!m) {
    m = { phase: Math.random() * 6.28, kick: 0, dive: 0, celebrate: 0, idle: Math.random() * 10 };
    MOTIONS.set(h, m);
  }
  return m;
}

/**
 * Animate a human.
 * motion: { speed (m/s), kick (bool), dive (bool), diveDirection (-1|1), celebrate (bool) }
 */
export function animateHuman(h, dt, motion) {
  const p = h.parts;
  const m = motionOf(h);
  const speed = motion.speed ?? 0;
  const moving = speed > 0.15;
  m.phase += dt * (moving ? 1.6 + speed * 0.95 : 0);
  m.idle += dt;

  if (motion.kick) m.kick = 1;
  if (motion.dive) m.dive = 1;
  if (motion.celebrate) m.celebrate = 1;
  m.kick = Math.max(0, m.kick - dt * 2.6);
  m.dive = Math.max(0, m.dive - dt * 1.8);
  m.celebrate = Math.max(0, m.celebrate - dt * 0.9);

  const k = m.kick;
  const kickSwing = k > 0 ? Math.sin((1 - k) * Math.PI) * (k > 0.5 ? 1 : 0.7) : 0;

  const swing = moving ? Math.min(1, 0.35 + speed / 9) : 0;
  const s = Math.sin(m.phase);
  const s2 = Math.sin(m.phase + Math.PI);

  if (m.dive > 0) {
    // goalkeeper dive: lean the whole body sideways, arms thrown out
    const d = Math.sin((1 - m.dive) * Math.PI) * 0.9;
    h.group.rotation.z = -(motion.diveDirection ?? 1) * d;
    p.shoulderL.rotation.z = 0.6 + d * 1.8;
    p.shoulderR.rotation.z = -0.6 - d * 1.8;
    p.shoulderL.rotation.x = -d * 1.4;
    p.shoulderR.rotation.x = -d * 1.4;
    p.hipL.rotation.x = 0.2;
    p.hipR.rotation.x = 0.2;
    p.kneeL.rotation.x = -0.2;
    p.kneeR.rotation.x = -0.2;
    return;
  }
  h.group.rotation.z = 0;

  // legs
  const stride = 0.85 * swing;
  p.hipL.rotation.x = -s * stride + kickSwing * -1.5;
  p.hipR.rotation.x = -s2 * stride + kickSwing * 1.1;
  p.kneeL.rotation.x = Math.max(0, s2) * 0.9 * swing + kickSwing * 1.2;
  p.kneeR.rotation.x = Math.max(0, s) * 0.9 * swing + kickSwing * 0.3;

  // arms
  const armSwing = 0.7 * swing;
  p.shoulderL.rotation.x = s2 * armSwing;
  p.shoulderR.rotation.x = s * armSwing;
  p.shoulderL.rotation.z = 0.1 + swing * 0.05;
  p.shoulderR.rotation.z = -0.1 - swing * 0.05;
  p.elbowL.rotation.x = -0.25 - Math.max(0, s2) * 0.5 * swing;
  p.elbowR.rotation.x = -0.25 - Math.max(0, s) * 0.5 * swing;

  // torso bob + lean
  const bob = moving ? Math.abs(Math.sin(m.phase)) * 0.035 : Math.sin(m.idle * 1.6) * 0.006;
  p.spine.position.y = p.spineBaseY + bob;
  p.spine.rotation.x = moving ? -0.07 - swing * 0.1 : 0;
  p.spine.rotation.z = moving ? Math.sin(m.phase) * 0.03 : 0;
  p.head.rotation.x = moving ? 0.1 : Math.sin(m.idle * 1.2) * 0.02;

  if (m.celebrate > 0) {
    const c = Math.sin((1 - m.celebrate) * Math.PI);
    p.shoulderL.rotation.x = -2.4 * c;
    p.shoulderR.rotation.x = -2.4 * c;
    p.shoulderL.rotation.z = 0.35 * c;
    p.shoulderR.rotation.z = -0.35 * c;
    p.spine.position.y += Math.abs(Math.sin((1 - m.celebrate) * 18)) * 0.08 * c;
  }
}
