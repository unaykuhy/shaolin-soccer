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

// One continuous oval bowl: tiered red-orange seating inside a golden
// vertical-slat facade, with the Shaolin lantern ring under the roof.
function buildBowl(parent, { a0 = 60, b0 = 39, rows = 22, rowDepth = 0.95, rowRise = 0.42, seg = 128, seed = 1 } = {}) {
  const rng = makeRng(seed);
  const group = new THREE.Group();
  parent.add(group);

  // pitch-side wall
  const front = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.5, seg, 1, true), std(0x8a2416, { roughness: 0.9 }));
  front.scale.set(a0, 1, b0);
  front.position.y = 0.75;
  front.material.side = THREE.DoubleSide;
  group.add(front);

  // tiered seats: bright red-orange at the front fading to warm yellow at the rim
  const cIn = new THREE.Color(0xd8320f);
  const cMid = new THREE.Color(0xef7014);
  const cOut = new THREE.Color(0xf2c027);
  const rowList = [];
  let y = 0.9;
  for (let i = 0; i < rows; i++) {
    if (i === 13) y += 0.8; // walkway between the two tiers
    const ra = a0 + i * rowDepth;
    const rb = b0 + i * rowDepth;
    const raN = a0 + (i + 1) * rowDepth;
    const rbN = b0 + (i + 1) * rowDepth;
    const k = i / (rows - 1);
    const col = k < 0.55 ? cIn.clone().lerp(cMid, k / 0.55) : cMid.clone().lerp(cOut, (k - 0.55) / 0.45);
    const f = Math.min(0.2, rowDepth / ((raN + rbN) / 2));
    const tread = new THREE.Mesh(new THREE.RingGeometry(1 - f, 1, seg, 1), std(col.getHex(), { roughness: 0.85 }));
    tread.rotation.x = -Math.PI / 2;
    tread.scale.set(raN, rbN, 1);
    tread.position.y = y;
    group.add(tread);
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, rowRise, seg, 1, true), std(col.clone().multiplyScalar(0.8).getHex(), { roughness: 0.9 }));
    riser.scale.set(raN, 1, rbN);
    riser.position.y = y + rowRise / 2;
    riser.material.side = THREE.DoubleSide;
    group.add(riser);
    rowList.push({ ra, rb, y });
    y += rowRise;
  }

  // a light scattering of spectators so the seat gradient still reads
  const spots = [];
  const palette = [0xc9301c, 0xe25a18, 0xf0a020, 0xf2d060, 0x8a1e12, 0x141a30, 0xe8e0c8, 0x2f7d4f];
  for (const row of rowList) {
    let dist = 0;
    let px = row.ra;
    let pz = 0;
    const step = 0.02;
    for (let t = step; t <= Math.PI * 2 + step; t += step) {
      const x = row.ra * Math.cos(t);
      const z = row.rb * Math.sin(t);
      dist += Math.hypot(x - px, z - pz);
      px = x;
      pz = z;
      if (dist < 0.9) continue;
      dist = 0;
      if (!rng.chance(0.34)) continue;
      spots.push({ x, y: row.y, z, rot: Math.atan2(-Math.sin(t) / row.rb, -Math.cos(t) / row.ra) + Math.PI, color: palette[Math.floor(rng.next() * palette.length)], scale: rng.range(0.85, 1.1) });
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
    dummy.position.set(s.x, s.y + 0.27 * s.scale, s.z);
    dummy.rotation.set(0, s.rot, 0);
    dummy.scale.setScalar(s.scale);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    bodies.setColorAt(i, c.setHex(s.color));
    dummy.position.y = s.y + 0.63 * s.scale;
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    heads.setColorAt(i, c.setHex(skin[Math.floor(rng.next() * skin.length)]));
  }
  group.add(bodies, heads);

  // outer shell: blue-grey plinth and the golden slat facade
  const af = a0 + rows * rowDepth + 2.2;
  const bf = b0 + rows * rowDepth + 2.2;
  const perimeter = Math.PI * (3 * (af + bf) - Math.sqrt((3 * af + bf) * (af + 3 * bf)));
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.7, seg, 1, true), std(0x64788e, { roughness: 0.8 }));
  plinth.scale.set(af, 1, bf);
  plinth.position.y = 0.85;
  plinth.material.side = THREE.DoubleSide;
  group.add(plinth);

  const backing = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 14, seg, 1, true), std(0x9a6a10, { roughness: 0.5, metalness: 0.35 }));
  backing.scale.set(af, 1, bf);
  backing.position.y = 8.2;
  backing.material.side = THREE.DoubleSide;
  group.add(backing);

  const gold = std(0xe0a81c, { roughness: 0.32, metalness: 0.55 });
  const slats = Math.round(perimeter / 1.15);
  const slatMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 14.4, 0.62), gold, slats);
  for (let i = 0; i < slats; i++) {
    const t = (i / slats) * Math.PI * 2;
    dummy.position.set(af * Math.cos(t), 7.4, bf * Math.sin(t));
    dummy.rotation.set(0, Math.atan2(-bf * Math.cos(t), -af * Math.sin(t)), 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    slatMesh.setMatrixAt(i, dummy.matrix);
  }
  group.add(slatMesh);

  // roof ring and fascia
  const roofMat = std(0xf0c22a, { roughness: 0.42, metalness: 0.3 });
  // The canopy covers the far half and both ends; the near side stays open so the
  // broadcast camera, which sits just behind that touchline, looks cleanly onto the pitch.
  const roof = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.0, seg, 1, 0, Math.PI), roofMat);
  roof.rotation.x = -Math.PI / 2;
  roof.scale.set(af, bf, 1);
  roof.position.y = 12.6;
  group.add(roof);
  const fascia = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.5, seg, 1, true), std(0xf2b41e, { roughness: 0.45, metalness: 0.3, extra: { emissive: 0x3a2602, emissiveIntensity: 0.25 } }));
  fascia.scale.set(af * 1.004, 1, bf * 1.004);
  fascia.position.y = 11.85;
  fascia.material.side = THREE.DoubleSide;
  group.add(fascia);
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, seg, 1, true), std(0x8a1e12, { roughness: 0.7 }));
  trim.scale.set(af * 0.94, 1, bf * 0.94);
  trim.position.y = 11.45;
  trim.material.side = THREE.DoubleSide;
  group.add(trim);

  // Shaolin lantern ring hanging under the roof
  const lanternCount = Math.round(perimeter / 5.5);
  const la = af * 0.9;
  const lb = bf * 0.9;
  const lanternBodies = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.42, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xc9301c, emissive: 0x8a1606, emissiveIntensity: 1.25, roughness: 0.55 }),
    lanternCount,
  );
  const lanternCaps = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.17, 0.21, 0.13, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2b24a, emissive: 0x5a3406, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.5 }),
    lanternCount * 2,
  );
  for (let i = 0; i < lanternCount; i++) {
    const t = (i / lanternCount) * Math.PI * 2;
    const sway = Math.sin(i * 1.7) * 0.12;
    const lx = la * Math.cos(t);
    const lz = lb * Math.sin(t);
    const ly = 10.1 - Math.abs(sway) * 0.3;
    dummy.rotation.set(0, 0, sway * 0.4);
    dummy.scale.set(1, 1.22, 1);
    dummy.position.set(lx, ly, lz);
    dummy.updateMatrix();
    lanternBodies.setMatrixAt(i, dummy.matrix);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(lx, ly + 0.47, lz);
    dummy.updateMatrix();
    lanternCaps.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(lx, ly - 0.47, lz);
    dummy.updateMatrix();
    lanternCaps.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  group.add(lanternBodies, lanternCaps);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(1, 0.014, 4, seg), std(0x2a1a12, { roughness: 0.9 }));
  rope.rotation.x = Math.PI / 2;
  rope.scale.set(la, lb, 1);
  rope.position.y = 10.72;
  group.add(rope);

  return { group, crowd: { bodies, heads, count: spots.length } };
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
  group.position.set(0, 17.2, -66);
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

  // One unbroken bowl wrapping the pitch, as in the reference stadium.
  const bowl = buildBowl(scene, { seed: 11 });
  const crowds = [bowl.crowd];

  // The Shaolin skyline: tall pagodas rise above the main stand, clear of the big screen.
  buildPagoda(scene, -43, -82, 1.75);
  buildPagoda(scene, 45, -84, 1.35);
  buildPagoda(scene, 96, -34, 0.85);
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
    b.position.set(-34 + i * 17, 10.1, -48.6);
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
