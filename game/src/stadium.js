// The temple stadium: marked pitch, two goals with nets, four grandstands full of
// a seeded crowd, floodlights, LED advertising, a pagoda skyline and a big screen.
import * as THREE from '../vendor/three.module.min.js';
import { PITCH, COLORS } from './config.js';
import { makeRng } from './random.js';
import { grassTexture, netTexture, ledTexture, bannerTexture, screenTexture, backdropTexture } from './textures.js';

const H = PITCH.halfLength;
const W = PITCH.halfWidth;

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.85, metalness: opts.metalness ?? 0, ...opts.extra });
}

function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}

function box(parent, w, h, d, material, x, y, z, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.rz) m.rotation.z = opts.rz;
  m.castShadow = !!opts.cast;
  m.receiveShadow = opts.receive ?? false;
  parent.add(m);
  return m;
}

function lineBox(parent, x1, z1, x2, z2, material, width = PITCH.lineWidth, y = 0.012) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len + width, 0.02, width), material);
  m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  m.rotation.y = -Math.atan2(dz, dx);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function ring(parent, radius, thickness, material, x, z, thetaStart = 0, thetaLength = Math.PI * 2) {
  const g = new THREE.RingGeometry(radius - thickness / 2, radius + thickness / 2, 48, 1, thetaStart, thetaLength);
  const m = new THREE.Mesh(g, material);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.013, z);
  parent.add(m);
  return m;
}

function buildPitch(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const grass = grassTexture();
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length, PITCH.width),
    new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95, color: 0xd8e8c8 }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  group.add(pitch);

  // apron around the pitch
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 120),
    new THREE.MeshStandardMaterial({ color: 0x2e5a28, roughness: 1 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  group.add(apron);

  const lineMat = new THREE.MeshStandardMaterial({ color: COLORS.line, roughness: 0.8 });

  // touchlines & goal lines
  lineBox(group, -H, -W, H, -W, lineMat);
  lineBox(group, -H, W, H, W, lineMat);
  lineBox(group, -H, -W, -H, W, lineMat);
  lineBox(group, H, -W, H, W, lineMat);
  // halfway line + centre
  lineBox(group, 0, -W, 0, W, lineMat);
  ring(group, PITCH.centreCircle, PITCH.lineWidth, lineMat, 0, 0);
  ring(group, 0.18, 0.3, lineMat, 0, 0);

  for (const side of [-1, 1]) {
    const gx = side * H;
    const inward = -side;
    const pa = PITCH.penaltyAreaDepth;
    const paw = PITCH.penaltyAreaWidth / 2;
    const ga = PITCH.goalAreaDepth;
    const gaw = PITCH.goalAreaWidth / 2;
    // penalty area
    lineBox(group, gx, -paw, gx + inward * pa, -paw, lineMat);
    lineBox(group, gx, paw, gx + inward * pa, paw, lineMat);
    lineBox(group, gx + inward * pa, -paw, gx + inward * pa, paw, lineMat);
    // goal area
    lineBox(group, gx, -gaw, gx + inward * ga, -gaw, lineMat);
    lineBox(group, gx, gaw, gx + inward * ga, gaw, lineMat);
    lineBox(group, gx + inward * ga, -gaw, gx + inward * ga, gaw, lineMat);
    // penalty spot + arc
    const spotX = gx + inward * PITCH.penaltySpot;
    ring(group, 0.16, 0.28, lineMat, spotX, 0);
    const arcHalf = Math.acos((pa - PITCH.penaltySpot) / PITCH.centreCircle);
    const start = side > 0 ? Math.PI / 2 + arcHalf : -Math.PI / 2 + arcHalf;
    ring(group, PITCH.centreCircle, PITCH.lineWidth, lineMat, spotX, 0, start, Math.PI - 2 * arcHalf);
  }
  // corner arcs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const a = sx > 0 ? (sz > 0 ? Math.PI : Math.PI / 2) : sz > 0 ? -Math.PI / 2 : 0;
      ring(group, PITCH.cornerArc, PITCH.lineWidth, lineMat, sx * H, sz * W, a, Math.PI / 2);
    }
  }
  return group;
}

function buildGoal(scene, side) {
  const group = new THREE.Group();
  const gx = side * H;
  const dir = side; // net extends outward from the pitch
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f2, roughness: 0.35, metalness: 0.2 });
  const r = PITCH.postRadius;
  const hw = PITCH.goalWidth / 2;
  const gh = PITCH.goalHeight;
  const depth = PITCH.goalDepth;

  for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(r, r, gh, 12), postMat);
    post.position.set(gx, gh / 2, sz * hw);
    post.castShadow = true;
    group.add(post);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, PITCH.goalWidth + r * 2, 12), postMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(gx, gh, 0);
  bar.castShadow = true;
  group.add(bar);

  const netTex = netTexture();
  netTex.repeat.set(8, 3);
  const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, opacity: 0.75, depthWrite: false });

  // back net
  const back = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalWidth, gh * 1.05), netMat);
  back.position.set(gx + dir * depth, gh / 2, 0);
  back.rotation.y = Math.PI / 2;
  group.add(back);
  // side nets
  for (const sz of [-1, 1]) {
    const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(depth, gh), netMat);
    sideNet.position.set(gx + dir * depth / 2, gh / 2, sz * hw);
    group.add(sideNet);
  }
  // top net
  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(depth, PITCH.goalWidth), netMat);
  topNet.rotation.x = -Math.PI / 2;
  topNet.position.set(gx + dir * depth / 2, gh, 0);
  group.add(topNet);
  // back stanchions
  for (const sz of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, gh, 8), postMat);
    pole.position.set(gx + dir * depth, gh / 2, sz * hw);
    group.add(pole);
  }
  scene.add(group);
  return { group, gx, dir };
}

function buildCrowd(parent, stand, rng, sectionColors) {
  // seated spectators on every row of a stand, as two instanced meshes
  const rows = stand.rows;
  const length = stand.length;
  const perRow = Math.floor(length / 0.62);
  const spots = [];
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < perRow; j++) {
      if (rng.chance(0.12)) continue;
      const lx = -length / 2 + 0.4 + j * 0.62 + rng.range(-0.12, 0.12);
      const y = rows[i].y;
      const lz = rows[i].z + rng.range(-0.15, 0.15);
      const section = Math.min(sectionColors.length - 1, Math.floor(((lx + length / 2) / length) * sectionColors.length));
      const palette = sectionColors[section];
      spots.push({ lx, y, lz, color: palette[Math.floor(rng.next() * palette.length)], scale: rng.range(0.85, 1.12), rot: rng.range(-0.5, 0.5) });
    }
  }
  const bodyGeo = new THREE.CylinderGeometry(0.15, 0.2, 0.54, 6);
  const headGeo = new THREE.SphereGeometry(0.105, 6, 5);
  const bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), spots.length);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), spots.length);
  bodies.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  const skin = [0xe8c0a0, 0xd0a078, 0xa87550, 0x7c5434, 0x5c3c24];
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    dummy.position.set(s.lx, s.y + 0.27 * s.scale, s.lz);
    dummy.rotation.set(0, Math.PI + s.rot, 0);
    dummy.scale.setScalar(s.scale);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    bodies.setColorAt(i, c.setHex(s.color));
    dummy.position.y = s.y + 0.63 * s.scale;
    dummy.scale.setScalar(s.scale);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    heads.setColorAt(i, c.setHex(skin[Math.floor(rng.next() * skin.length)]));
  }
  bodies.castShadow = false;
  heads.castShadow = false;
  parent.add(bodies, heads);
  return { bodies, heads, count: spots.length };
}

function addLanternRow(parent, { length, y, z, count = 14, seed = 1 }) {
  // A festival string under the roof: warm red paper lanterns with gold caps and tassels.
  const rng = makeRng(seed);
  const dummy = new THREE.Object3D();
  const bodyGeo = new THREE.SphereGeometry(0.42, 10, 8);
  const capGeo = new THREE.CylinderGeometry(0.17, 0.21, 0.13, 8);
  const tasselGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.55, 5);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc9301c, emissive: 0x8a1606, emissiveIntensity: 1.25, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe2b24a, emissive: 0x5a3406, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.5 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.9 });
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
  const caps = new THREE.InstancedMesh(capGeo, goldMat, count * 2);
  const tassels = new THREE.InstancedMesh(tasselGeo, goldMat, count);
  for (let i = 0; i < count; i++) {
    const lx = -length / 2 + 3 + (i / Math.max(1, count - 1)) * (length - 6);
    const sway = Math.sin(i * 1.7 + seed) * 0.1;
    const ly = y - Math.abs(sway) * 0.25;
    dummy.position.set(lx, ly, z + sway * 0.3);
    dummy.rotation.set(0, 0, sway * 0.4);
    dummy.scale.set(1, 1.22, 1);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(lx, ly + 0.47, z);
    dummy.updateMatrix();
    caps.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(lx, ly - 0.47, z);
    dummy.updateMatrix();
    caps.setMatrixAt(i * 2 + 1, dummy.matrix);
    dummy.position.set(lx, ly - 0.78, z);
    dummy.updateMatrix();
    tassels.setMatrixAt(i, dummy.matrix);
  }
  bodies.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  tassels.instanceMatrix.needsUpdate = true;
  parent.add(bodies, caps, tassels);
  box(parent, length - 4, 0.045, 0.045, ropeMat, 0, y + 0.62, z);
}

function buildStand(parent, { x, z, ry, length, rows = 8, rowDepth = 1.15, rowRise = 0.52, baseY = 0.3, upperRows = 8, roof = true, sectionColors, seed = 1, luxury = false }) {
  const rng = makeRng(seed);
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = ry;
  parent.add(group);

  const concrete = std(0x8f8b84, { roughness: 0.95 });
  const dark = std(0x3a3d42, { roughness: 0.8 });
  const seatMat = std(0x9a978f);

  const rowList = [];
  // front wall
  box(group, length + 2, baseY + 0.9, 0.8, concrete, 0, (baseY + 0.9) / 2, -0.4, { receive: true });
  // lower terrace
  let y = baseY;
  for (let i = 0; i < rows; i++) {
    const h = 0.5;
    box(group, length, h + 0.02, rowDepth, concrete, 0, y + h / 2, i * rowDepth + rowDepth / 2, { receive: true });
    rowList.push({ y: y + h, z: i * rowDepth + rowDepth / 2 });
    y += h * 0.86;
  }
  // walkway
  const walkY = y;
  box(group, length, 0.24, 2.6, dark, 0, walkY + 0.12, rows * rowDepth + 1.3, { receive: true });
  // upper terrace
  y = walkY + 0.5;
  for (let i = 0; i < upperRows; i++) {
    const h = 0.5;
    box(group, length, h + 0.02, rowDepth, concrete, 0, y + h / 2, (rows + 3) * rowDepth + i * rowDepth, { receive: true });
    rowList.push({ y: y + h, z: (rows + 3) * rowDepth + i * rowDepth });
    y += h * 0.86;
  }
  // back wall
  const backZ = (rows + 3 + upperRows) * rowDepth;
  box(group, length + 2, y + 1, 1.2, concrete, 0, (y + 1) / 2, backZ, { receive: true });

  // crowd
  const crowd = buildCrowd(group, { rows: rowList, length }, rng, sectionColors);

  // roof
  if (roof) {
    const roofMat = std(0x2b2f36, { roughness: 0.7, metalness: 0.2 });
    box(group, length + 4, 0.35, backZ + 2, roofMat, 0, y + 6.2, backZ / 2 - 0.5, { cast: true });
    box(group, length + 4, 0.6, 0.5, std(0xe8a020, { roughness: 0.6 }), 0, y + 5.8, -1.2);
    for (let i = 0; i < 6; i++) {
      const px = -length / 2 + 6 + i * ((length - 12) / 5);
      box(group, 0.5, 6.2, 0.5, dark, px, y + 3, backZ - 1);
    }
    // Shaolin festival trim: a red fascia and a string of glowing lanterns on every stand.
    box(group, length + 4, 0.45, 0.34, std(0x8a1e12, { roughness: 0.7 }), 0, y + 5.45, -1.45);
    addLanternRow(group, {
      length: length - 4,
      y: y + 4.65,
      z: -1.75,
      count: Math.max(8, Math.round(length / 7)),
      seed: seed * 13,
    });
  }

  if (luxury) {
    // VIP glass box and commentary gantry in the main stand
    const glass = new THREE.MeshStandardMaterial({ color: 0x8fc3d8, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.45 });
    box(group, 26, 3.2, 3.4, glass, -16, walkY + 2.2, rows * rowDepth + 1.4);
    box(group, 26, 0.3, 3.6, dark, -16, walkY + 3.9, rows * rowDepth + 1.4);
    box(group, 26, 0.9, 0.3, std(0x1c2330), -16, walkY + 0.6, rows * rowDepth - 0.2);
    // commentary booths
    for (let i = 0; i < 4; i++) {
      box(group, 4.4, 2.2, 2.8, glass, 8 + i * 5, walkY + 1.8, rows * rowDepth + 1.2);
      box(group, 4.6, 0.25, 3.0, dark, 8 + i * 5, walkY + 3.0, rows * rowDepth + 1.2);
    }
  }
  return { group, crowd };
}

function buildPagoda(scene, x, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  scene.add(group);
  const stone = std(0x6d6257, { roughness: 0.95 });
  const red = std(0xa33225, { roughness: 0.78 });
  const darkWood = std(0x3a1b14, { roughness: 0.85 });
  const tile = std(0x233b36, { roughness: 0.65, metalness: 0.12 });
  const gold = std(0xd8a83a, { roughness: 0.32, metalness: 0.55 });
  const cream = std(0xf0dfb8, { roughness: 0.8 });
  const lantern = new THREE.MeshBasicMaterial({ color: 0xff5a24 });

  // Stone terraces, then six red storeys with deep tiled eaves.
  box(group, 17, 1.8, 13, stone, 0, 0.9, 0);
  box(group, 13.4, 0.8, 10, stone, 0, 2.1, 0);
  box(group, 11.4, 0.5, 8.4, darkWood, 0, 2.75, 0);
  let y = 3.0;
  for (let i = 0; i < 6; i++) {
    const w = 8.8 - i * 0.95;
    const d = w * 0.82;
    box(group, w, 3.25, d, red, 0, y + 1.62, 0);
    // cream window band and dark timber posts on all four faces
    box(group, w * 0.72, 1.15, d + 0.04, cream, 0, y + 1.55, 0);
    for (const sx of [-1, 1]) box(group, 0.24, 3.0, d + 0.1, darkWood, sx * w * 0.37, y + 1.6, 0);
    for (const sz of [-1, 1]) box(group, w + 0.08, 3.0, 0.24, darkWood, 0, y + 1.6, sz * d * 0.42);
    // balcony deck and railing
    box(group, w + 1.45, 0.26, d + 1.3, darkWood, 0, y + 3.15, 0);
    for (const sx of [-1, 1]) {
      box(group, w + 1.45, 0.12, 0.12, gold, 0, y + 3.62, sx * (d / 2 + 0.55));
      box(group, 0.12, 0.12, d + 1.2, gold, sx * (w / 2 + 0.66), y + 3.62, 0);
    }
    // sweeping tiled roof, gold rim and upturned corner tips
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 1.05, 1.35, 8), tile);
    roof.position.set(0, y + 4.32, 0);
    roof.rotation.y = Math.PI / 8;
    roof.scale.z = 0.84;
    group.add(roof);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(w * 0.81, 0.11, 6, 8), gold);
    rim.position.set(0, y + 3.85, 0);
    rim.rotation.x = Math.PI / 2;
    rim.scale.z = 0.84;
    group.add(rim);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.1, 5), tile);
        tip.position.set(sx * w * 0.78, y + 3.98, sz * d * 0.52);
        tip.rotation.z = sx * 0.7;
        tip.rotation.x = -sz * 0.35;
        group.add(tip);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lantern);
        lamp.scale.y = 1.25;
        lamp.position.set(sx * w * 0.68, y + 3.5, sz * (d * 0.55 + 0.2));
        group.add(lamp);
      }
    }
    y += 3.0;
  }
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.34, 3.8, 6), gold);
  spire.position.set(0, y + 1.9, 0);
  group.add(spire);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), gold);
  orb.position.set(0, y + 3.7, 0);
  group.add(orb);
  return group;
}

function buildTempleGate(scene, x, z, ry) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = ry;
  scene.add(group);
  const red = std(0xa8342a, { roughness: 0.8 });
  const tile = std(0x24262c, { roughness: 0.7 });
  const gold = std(0xd8a83a, { roughness: 0.35, metalness: 0.5 });
  for (const px of [-6, 6]) {
    box(group, 1.1, 9, 1.1, red, px, 4.5, 0);
    box(group, 1.7, 0.6, 1.7, std(0x6d6257), px, 0.3, 0);
  }
  box(group, 15, 1.1, 1.6, red, 0, 8.4, 0);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, 4.4, 1.6, 4), tile);
  roof.position.set(0, 9.6, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(3.4, 1, 0.6);
  group.add(roof);
  box(group, 10, 0.35, 0.25, gold, 0, 8.4, 0.85);
  return group;
}

function buildFloodlights(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const pole = std(0x4a4f57, { roughness: 0.6, metalness: 0.4 });
  const panel = std(0x22262c, { roughness: 0.6 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff4d0 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 88;
      const z = sz * 66;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 44, 8), pole);
      mast.position.set(x, 22, z);
      group.add(mast);
      const head = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.5, 0.6), panel);
      head.position.set(x, 45, z);
      head.lookAt(0, 10, 0);
      group.add(head);
      for (let i = 0; i < 24; i++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 0.12), lamp);
        l.position.set(x + ((i % 6) - 2.5) * 1.18, 43.8 + Math.floor(i / 6) * 1.05, z);
        l.lookAt(0, 10, 0);
        l.translateZ(0.34);
        group.add(l);
      }
      const truss = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 6), pole);
      truss.position.set(x, 42, z);
      group.add(truss);
    }
  }
  return group;
}

function buildLedBoards(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const slogans = [
    { text: 'SHAOLIN CUP 2026', bg: '#101a2c', fg: '#e8a020' },
    { text: 'IRON PALM FC', bg: '#e8a020', fg: '#3a1208' },
    { text: 'BLACK LOTUS FC', bg: '#121830', fg: '#d8b040' },
    { text: 'MAKE.FUN', bg: '#0e2018', fg: '#8fe8b0' },
    { text: 'TEMPLE STADIUM', bg: '#2a1208', fg: '#f0e0b0' },
  ];
  const frame = std(0x171a20, { roughness: 0.6 });
  const place = (x, z, ry, len) => {
    const s = slogans[Math.floor((Math.abs(x) + Math.abs(z)) / 7) % slogans.length];
    const mat = new THREE.MeshBasicMaterial({ map: ledTexture(s.text, s.bg, s.fg) });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), mat);
    board.position.set(x, 0.85, z);
    board.rotation.y = ry;
    group.add(board);
    const back = new THREE.Mesh(new THREE.BoxGeometry(len, 1.0, 0.22), frame);
    back.position.set(x, 0.8, z);
    back.rotation.y = ry;
    back.translateZ(-0.12);
    group.add(back);
  };
  // behind the far touchline and the two ends (the near side sits behind the camera)
  for (let i = -8; i <= 8; i++) place(i * 5.6, -36.8, 0, 5.5);
  for (const sx of [-1, 1]) {
    for (let i = -5; i <= 5; i++) place(sx * 54.8, i * 5.6, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 5.5);
  }
  for (let i = -8; i <= 8; i++) place(i * 5.6, 36.8, 0, 5.5);
  return group;
}

function buildCornerFlags(scene) {
  const group = new THREE.Group();
  scene.add(group);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), std(0xf0f0e8));
      pole.position.set(sx * H, 0.75, sz * W);
      group.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.35), basic(sx * sz > 0 ? 0xe8a020 : 0x141a30, { side: THREE.DoubleSide }));
      flag.position.set(sx * H - sx * 0.3, 1.28, sz * W);
      group.add(flag);
    }
  }
  return group;
}

function buildDugouts(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const roofMat = std(0x2b2f36, { roughness: 0.7 });
  const frame = std(0xd8d8d0, { roughness: 0.5, metalness: 0.3 });
  for (const sx of [-1, 1]) {
    const x = sx * 22;
    const z = -37.6;
    const tint = sx < 0 ? 0xe8a020 : 0x141a30;
    box(group, 9, 0.9, 2.2, std(tint, { roughness: 0.8 }), x, 0.45, z);
    box(group, 9.4, 0.18, 2.6, roofMat, x, 2.5, z);
    for (const px of [-4.4, 4.4]) box(group, 0.1, 2.3, 0.1, frame, x + px, 1.25, z + 0.9);
    // bucket seats
    for (let i = 0; i < 8; i++) {
      box(group, 0.7, 0.5, 0.55, std(sx < 0 ? 0xe8a020 : 0x2a3550), x - 3.5 + i * 1.0, 1.15, z + 0.4);
    }
  }
  return group;
}

function buildBigScreen(scene) {
  const screen = screenTexture();
  const group = new THREE.Group();
  group.position.set(0, 15.5, -62);
  scene.add(group);
  const frame = std(0x1a1d22, { roughness: 0.6, metalness: 0.3 });
  box(group, 18, 9.6, 0.6, frame, 0, 0, 0);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 8.2), new THREE.MeshBasicMaterial({ map: screen.texture }));
  face.position.z = 0.32;
  group.add(face);
  // support legs
  for (const px of [-5, 5]) box(group, 0.4, 12, 0.4, frame, px, -10, 0);
  return screen;
}

function buildSky(scene) {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5d9ede');
  grad.addColorStop(0.55, '#a8d3ee');
  grad.addColorStop(0.8, '#e8ddc4');
  grad.addColorStop(1, '#d8c8a8');
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false }));
  dome.position.y = -20;
  scene.add(dome);
  scene.fog = new THREE.Fog(0xc9d8dc, 220, 520);
}

export function buildStadium(scene, seed = 1) {
  const rng = makeRng(seed);
  buildSky(scene);
  buildPitch(scene);
  const goals = [buildGoal(scene, -1), buildGoal(scene, 1)];

  const homeColors = [[0xe8a020, 0xf0b840, 0xd89018], [0x8a1e12, 0xe8a020], [0xf0e0b0, 0xe8a020]];
  const awayColors = [[0x141a30, 0x1c2440], [0xc9a227, 0x141a30], [0xe8e6df, 0x141a30]];
  const mixColors = [[0xe8a020, 0x141a30, 0xd8d8d0, 0x8a1e12, 0x2a3550]];

  const crowds = [
    buildStand(scene, { x: 0, z: -40, ry: Math.PI, length: 128, rows: 9, upperRows: 9, sectionColors: homeColors, seed: 11, luxury: true }),
    buildStand(scene, { x: 0, z: 78, ry: 0, length: 128, rows: 8, upperRows: 7, sectionColors: mixColors, seed: 12 }),
    buildStand(scene, { x: -64, z: 0, ry: -Math.PI / 2, length: 78, rows: 8, upperRows: 6, sectionColors: homeColors, seed: 13 }),
    buildStand(scene, { x: 64, z: 0, ry: Math.PI / 2, length: 78, rows: 8, upperRows: 6, sectionColors: awayColors, seed: 14 }),
  ].map((s) => s.crowd);

  // The Shaolin skyline: tall pagodas rise above the main stand, clear of the big screen.
  buildPagoda(scene, -43, -78, 1.75);
  buildPagoda(scene, 45, -80, 1.35);
  buildPagoda(scene, 84, -32, 0.85);
  buildTempleGate(scene, 40, 104, Math.PI);
  buildFloodlights(scene);
  buildLedBoards(scene);
  buildCornerFlags(scene);
  buildDugouts(scene);
  const screen = buildBigScreen(scene);

  // banners hanging from the main stand
  const bannerMat = (text, bg, fg) => new THREE.MeshBasicMaterial({ map: bannerTexture(text, bg, fg), side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.3), bannerMat(['SHAOLIN CUP', 'IRON PALM FC', 'BLACK LOTUS FC', 'TEMPLE STADIUM', 'FAIR PLAY'][i], i % 2 ? '#e8a020' : '#141a30', i % 2 ? '#2a1208' : '#d8b040'));
    b.position.set(-34 + i * 17, 9.5, -59.6);
    scene.add(b);
  }

  // lighting: warm late-afternoon sun with one shadow-casting key
  const hemi = new THREE.HemisphereLight(0xcfe4f5, 0x4a5c38, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(-60, 85, 55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -75;
  sun.shadow.camera.right = 75;
  sun.shadow.camera.top = 60;
  sun.shadow.camera.bottom = -60;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xbcd4e8, 0.7);
  fill.position.set(50, 40, -70);
  scene.add(fill);

  return { goals, screen, sun, crowds };
}
