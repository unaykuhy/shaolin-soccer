// The ball: a textured sphere with gravity, drag, bounce, rolling friction,
// post and net collisions, and a goal-line check the match reads each step.
import * as THREE from '../vendor/three.module.min.js';
import { PITCH, PHYSICS } from './config.js';
import { ballTexture } from './textures.js';

const H = PITCH.halfLength;
const HW = PITCH.goalWidth / 2;
const GH = PITCH.goalHeight;

export class Ball {
  constructor(scene) {
    this.radius = PHYSICS.ballRadius;
    this.pos = new THREE.Vector3(0, this.radius, 0);
    this.vel = new THREE.Vector3();
    this.spin = new THREE.Vector3();
    this.lastTouch = null;
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(this.radius, 26, 20),
      new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.42, metalness: 0.02 }),
    );
    this.mesh.castShadow = true;
    scene.add(this.mesh);
    this.sync();
  }

  reset(x = 0, z = 0) {
    this.pos.set(x, this.radius, z);
    this.vel.set(0, 0, 0);
    this.spin.set(0, 0, 0);
    this.lastTouch = null;
    this.mesh.rotation.set(0, 0, 0);
    this.sync();
  }

  kick(vx, vy, vz, spinY = 0) {
    this.vel.set(vx, vy, vz);
    this.spin.set(0, spinY, 0);
  }

  speed() {
    return this.vel.length();
  }

  sync() {
    this.mesh.position.copy(this.pos);
  }

  /** Step the ball; returns 'goal-home' / 'goal-away' when a goal is scored, else null. */
  update(dt) {
    const r = this.radius;
    const prevX = this.pos.x;
    this.vel.y -= PHYSICS.gravity * dt;
    // air drag + a touch of curve from the spin
    const drag = 1 - PHYSICS.airDrag * dt;
    this.vel.multiplyScalar(drag);
    const curve = new THREE.Vector3().crossVectors(this.spin, this.vel).multiplyScalar(PHYSICS.magnus);
    this.vel.add(curve);

    this.pos.addScaledVector(this.vel, dt);

    // ground
    if (this.pos.y < r) {
      this.pos.y = r;
      if (this.vel.y < 0) {
        this.vel.y = -this.vel.y * PHYSICS.groundRestitution;
        if (this.vel.y < 0.55) this.vel.y = 0;
      }
      const f = Math.exp(-PHYSICS.rollingFriction * dt);
      this.vel.x *= f;
      this.vel.z *= f;
      if (Math.hypot(this.vel.x, this.vel.z) < 0.05) {
        this.vel.x = 0;
        this.vel.z = 0;
      }
    }

    // posts, crossbar and netting
    for (const side of [-1, 1]) {
      const gx = side * H;
      for (const sz of [-1, 1]) {
        const dz = this.pos.z - sz * HW;
        const dx = this.pos.x - gx;
        const d = Math.hypot(dx, dz);
        if (d < r + PITCH.postRadius && this.pos.y < GH) {
          const nx = dx / (d || 1);
          const nz = dz / (d || 1);
          this.pos.x = gx + nx * (r + PITCH.postRadius);
          this.pos.z = sz * HW + nz * (r + PITCH.postRadius);
          const vn = this.vel.x * nx + this.vel.z * nz;
          this.vel.x -= 1.55 * vn * nx;
          this.vel.z -= 1.55 * vn * nz;
        }
      }
      // crossbar
      if (Math.abs(this.pos.x - gx) < r + PITCH.postRadius && Math.abs(this.pos.y - GH) < r + PITCH.postRadius && Math.abs(this.pos.z) < HW) {
        if (this.pos.y > GH) {
          this.pos.y = GH + r + PITCH.postRadius;
          this.vel.y = Math.abs(this.vel.y) * 0.4;
        } else {
          this.pos.y = GH - r - PITCH.postRadius;
          this.vel.y = -Math.abs(this.vel.y) * 0.4;
        }
      }
      // inside the net: contain it (only a ball that went in through the mouth)
      if (side * this.pos.x > H + r && Math.abs(this.pos.z) < HW + r && this.pos.y < GH + r) {
        const back = side * (H + PITCH.goalDepth - r);
        if (side * this.pos.x > side * back) {
          this.pos.x = back;
          this.vel.x *= -0.22;
        }
        if (Math.abs(this.pos.z) > HW - r) {
          this.pos.z = Math.sign(this.pos.z) * (HW - r);
          this.vel.z *= -0.22;
        }
        if (this.pos.y > GH - r) {
          this.pos.y = GH - r;
          this.vel.y = -Math.abs(this.vel.y) * 0.22;
        }
        this.vel.multiplyScalar(0.985);
      }
    }

    // visual roll
    const flat = new THREE.Vector3(this.vel.x, 0, this.vel.z);
    const speed = flat.length();
    if (speed > 0.01) {
      const axis = new THREE.Vector3(flat.z, 0, -flat.x).normalize();
      this.mesh.rotateOnWorldAxis(axis, (speed * dt) / r);
    }
    this.sync();

    // goal line: the whole ball across it, under the bar, between the posts
    if (Math.abs(this.pos.z) < HW - r * 0.5 && this.pos.y < GH - r * 0.5) {
      if (prevX <= H && this.pos.x > H) return 'goal-home';
      if (prevX >= -H && this.pos.x < -H) return 'goal-away';
    }
    return null;
  }
}
