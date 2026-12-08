// Boot and the one loop: the renderer, the broadcast camera, the HUD and the
// input that drives the match. The match itself advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one); the camera and the page catch
// up once a frame.
//
// ?shot=kickoff|action|goal|fulltime stages one scene from real match code,
// paints it twice and sets window.__shotReady, for the screenshots.
import * as THREE from '../vendor/three.module.min.js';
import { createMatch } from './match.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.5, 900);
camera.position.set(0, 18, 66);
camera.lookAt(0, 0, 2);

const match = createMatch(scene);
const hud = createHud(match);
const input = createInput(canvas);

// ---- aiming --------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aimPoint = new THREE.Vector3(0, 0, 0);
const ndc = new THREE.Vector2(0, 0);

const reticle = new THREE.Group();
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.5, 0.72, 28),
  new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
);
ring.rotation.x = -Math.PI / 2;
const dot = new THREE.Mesh(
  new THREE.CircleGeometry(0.16, 16),
  new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.9, depthWrite: false }),
);
dot.rotation.x = -Math.PI / 2;
reticle.add(ring, dot);
reticle.position.y = 0.03;
scene.add(reticle);

// A soft ring on the grass under the ball: at broadcast distance a 22 cm ball
// is a couple of pixels, and this keeps it findable without covering play.
const ballMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.34, 0.48, 22),
  new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
);
ballMarker.rotation.x = -Math.PI / 2;
scene.add(ballMarker);

function updateBallMarker() {
  const b = match.ball.pos;
  const inPlay = match.state === 'play' || match.state === 'kickoff' || match.state === 'restart';
  ballMarker.visible = inPlay;
  ballMarker.position.set(b.x, 0.025, b.z);
  ballMarker.material.opacity = 0.55 * Math.max(0, 1 - b.y / 6);
}

function readAim() {
  const p = input.pointer;
  const cx = p.inside ? p.x : window.innerWidth / 2;
  const cy = p.inside ? p.y : window.innerHeight / 2;
  ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  if (!raycaster.ray.intersectPlane(ground, aimPoint)) {
    const dir = match.controlled ? match.controlled.facing : 0;
    aimPoint.set(match.ball.pos.x + Math.sin(dir) * 12, 0, match.ball.pos.z + Math.cos(dir) * 12);
  }
  aimPoint.x = Math.max(-52, Math.min(52, aimPoint.x));
  aimPoint.z = Math.max(-34, Math.min(34, aimPoint.z));
  return aimPoint;
}

function updateReticle() {
  const c = match.controlled;
  const near = c && Math.hypot(c.pos.x - match.ball.pos.x, c.pos.z - match.ball.pos.z) < 2.6;
  reticle.visible = !!near && match.state === 'play' && !match.paused;
  if (reticle.visible) {
    readAim();
    reticle.position.set(aimPoint.x, 0.03, aimPoint.z);
  }
}

// ---- broadcast camera ----------------------------------------------------
const lookAt = new THREE.Vector3();
const wantPos = new THREE.Vector3();
const wantLook = new THREE.Vector3();

function desiredCamera() {
  const b = match.ball.pos;
  let x = b.x * 0.08;
  let y = 18;
  let z = 66;
  let lx = b.x * 0.16;
  let ly = -1.5;
  let lz = b.z * 0.06 + 2;
  if (match.state === 'title') {
    const t = performance.now() * 0.00007;
    x = Math.sin(t) * 7;
    y = 19 + Math.cos(t * 1.3) * 1.2;
    z = 66;
    lx = 0;
    lz = 2;
  } else if (match.state === 'goal') {
    // Celebration angle from inside the pitch: the scorer fills the foreground
    // and the goal he has just beaten sits behind him.
    const gx = match.goalEnd || 1;
    const dir = Math.sign(gx) || 1;
    const s = match.scorer;
    const px = s ? s.pos.x : gx - dir * 6;
    const pz = s ? s.pos.z : 0;
    x = px - dir * 7;
    y = 4.8;
    z = pz + 9;
    lx = px;
    ly = 1.25;
    lz = pz;
  }
  wantPos.set(x, y, z);
  wantLook.set(lx, ly, lz);
}

function updateCamera(dt, snap = false) {
  desiredCamera();
  if (snap) {
    camera.position.copy(wantPos);
    lookAt.copy(wantLook);
  } else {
    const k = 1 - Math.exp(-2.4 * dt);
    camera.position.lerp(wantPos, k);
    lookAt.lerp(wantLook, k);
  }
  camera.lookAt(lookAt);
}

// ---- actions once a frame ------------------------------------------------
let charge = 0;
let prevLeft = false;

function canKick() {
  const c = match.controlled;
  return c && Math.hypot(c.pos.x - match.ball.pos.x, c.pos.z - match.ball.pos.z) < 1.6 && match.state === 'play';
}

function handleActions(dt) {
  if (input.anyPressed(['Enter', 'NumpadEnter'])) {
    if (match.state === 'title') match.start();
    else if (match.state === 'fulltime') match.restartMatch();
  }
  if (input.anyPressed(['KeyP', 'Escape'])) match.togglePause();
  if (match.paused || match.state === 'title' || match.state === 'fulltime') {
    charge = 0;
    prevLeft = input.pointer.left;
    return;
  }
  if (input.anyPressed(['KeyQ', 'Tab'])) match.switchPlayer();

  const aim = readAim();
  if (input.anyPressed(['Space', 'KeyE']) || input.pointer.rightClicked) match.userPass(aim);

  if (prevLeft && !input.pointer.left && charge > 0.06) {
    match.userShoot(Math.max(0.25, charge), aim);
    charge = 0;
  } else if (input.pointer.left && canKick()) {
    charge = Math.min(1, charge + dt / 0.85);
  } else if (!input.pointer.left) {
    charge = 0;
  }
  prevLeft = input.pointer.left;
}

// ---- loop ----------------------------------------------------------------
let accumulator = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;

  handleActions(dt);
  accumulator += dt;
  let steps = 0;
  while (accumulator >= STEP && steps < 8) {
    match.update(STEP, input);
    accumulator -= STEP;
    steps += 1;
  }
  if (steps === 8) accumulator = 0;
  input.endFrame();

  updateCamera(dt);
  updateReticle();
  updateBallMarker();
  hud.update();
  hud.setPower(charge);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---- buttons -------------------------------------------------------------
document.getElementById('startBtn').addEventListener('click', () => match.start());
document.getElementById('resumeBtn').addEventListener('click', () => match.togglePause());
document.getElementById('againBtn').addEventListener('click', () => match.restartMatch());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// A handle for local inspection (and the screenshot script): no game logic uses it.
window.__shaolin = { match, camera, scene, renderer, THREE };

// ---- staged screenshots --------------------------------------------------
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  match.stage(shot);
  updateCamera(1, true);
  // The cover is a hero angle: close enough that faces, kits and numbers read,
  // while the attacking goal and the crowd stay in the background.
  if (shot === 'action') {
    camera.fov = 50;
    camera.updateProjectionMatrix();
    camera.position.set(20, 6.5, 17);
    camera.lookAt(31, 1.0, 6.0);
  }
  readAim();
  updateBallMarker();
  hud.update();
  hud.setPower(0);
  renderer.render(scene, camera);
  requestAnimationFrame(() => {
    hud.update();
    renderer.render(scene, camera);
    window.__shotReady = true;
  });
} else {
  requestAnimationFrame(frame);
}
