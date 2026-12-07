// Every texture in the game is painted at runtime on a canvas: grass, netting,
// shirt numbers, crests, LED boards and the big screen. Nothing is loaded from disk.
import * as THREE from '../vendor/three.module.min.js';
import { makeRng } from './random.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function tex(c, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  return t;
}

export function grassTexture() {
  const c = canvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = '#3f7d33';
  g.fillRect(0, 0, 512, 512);
  // mowing stripes
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.035)';
    g.fillRect(0, i * 64, 512, 64);
  }
  const rng = makeRng(7);
  for (let i = 0; i < 9000; i++) {
    const x = rng.next() * 512;
    const y = rng.next() * 512;
    const shade = rng.next();
    g.fillStyle = shade < 0.5 ? 'rgba(20,60,15,0.16)' : 'rgba(170,220,120,0.10)';
    g.fillRect(x, y, 1 + rng.next() * 2, 1 + rng.next() * 3);
  }
  return tex(c, 9, 6);
}

export function netTexture() {
  const c = canvas(256, 256);
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(240,244,240,0.85)';
  g.lineWidth = 1.4;
  for (let i = 0; i <= 256; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function numberTexture(number, color = '#fff4dc', outline = '#00000088') {
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.font = 'bold 84px "Trebuchet MS", "Arial Narrow", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 8;
  g.strokeStyle = outline;
  g.strokeText(String(number), 64, 68);
  g.fillStyle = color;
  g.fillText(String(number), 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function crestTexture(team) {
  const c = canvas(256, 256);
  const g = c.getContext('2d');
  const { bg, fg, rim } = team.crest;
  // shield
  g.beginPath();
  g.moveTo(38, 26);
  g.lineTo(218, 26);
  g.lineTo(218, 138);
  g.quadraticCurveTo(218, 208, 128, 236);
  g.quadraticCurveTo(38, 208, 38, 138);
  g.closePath();
  g.fillStyle = bg;
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = rim;
  g.stroke();
  // inner band
  g.beginPath();
  g.moveTo(56, 44);
  g.lineTo(200, 44);
  g.lineTo(200, 132);
  g.quadraticCurveTo(200, 188, 128, 212);
  g.quadraticCurveTo(56, 188, 56, 132);
  g.closePath();
  g.lineWidth = 3;
  g.strokeStyle = fg;
  g.stroke();
  // monogram
  g.fillStyle = fg;
  g.font = 'bold 84px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(team.short, 128, 112);
  // little star
  g.beginPath();
  g.arc(128, 178, 9, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function ledTexture(text, bg, fg) {
  const c = canvas(1024, 96);
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 96);
  g.fillStyle = fg;
  g.font = 'bold 52px "Trebuchet MS", Verdana, sans-serif';
  g.textBaseline = 'middle';
  const wide = g.measureText(text).width;
  g.fillText(text + '   ', 0, 52);
  g.fillText(text + '   ', wide + 72, 52);
  // LED dot mask
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = 0; x < 1024; x += 4) for (let y = 0; y < 96; y += 4) g.fillRect(x, y, 1, 1);
  return tex(c, 1, 1);
}

export function bannerTexture(text, bg, fg) {
  const c = canvas(1024, 128);
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = fg;
  g.font = 'bold 74px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 512, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function ballTexture() {
  const c = canvas(512, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#f2f0e8';
  g.fillRect(0, 0, 512, 256);
  const rng = makeRng(11);
  // dark patches scattered over the leather
  const penta = (cx, cy, r, rot) => {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * Math.PI * 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  };
  g.fillStyle = '#1b1b1f';
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const cx = col * 64 + (row % 2 ? 32 : 0) + rng.range(-6, 6);
      const cy = row * 64 + 30 + rng.range(-8, 8);
      penta(cx, cy, 21 + rng.range(-2, 2), rng.range(0, 6.28));
    }
  }
  // seams
  g.strokeStyle = 'rgba(60,60,60,0.35)';
  g.lineWidth = 1.2;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const cx = col * 64 + (row % 2 ? 32 : 0);
      const cy = row * 64 + 30;
      g.beginPath();
      g.arc(cx, cy, 40, 0, Math.PI * 2);
      g.stroke();
    }
  }
  return tex(c, 1, 1);
}

// A reusable screen texture the stadium's scoreboard redraws when the score changes.
export function screenTexture() {
  const c = canvas(512, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#07110d';
  g.fillRect(0, 0, 512, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return {
    texture: t,
    draw(left, scoreLeft, scoreRight, right, clockText) {
      g.fillStyle = '#07110d';
      g.fillRect(0, 0, 512, 256);
      g.fillStyle = '#0e2a1f';
      g.fillRect(10, 10, 492, 236);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#e8a020';
      g.font = 'bold 34px "Trebuchet MS", sans-serif';
      g.fillText(left, 128, 72);
      g.fillStyle = '#141a30';
      g.fillRect(128, 96, 256, 10);
      g.fillStyle = '#c9a227';
      g.fillText(right, 384, 72);
      g.fillStyle = '#f4f6ef';
      g.font = 'bold 82px "Trebuchet MS", sans-serif';
      g.fillText(`${scoreLeft} - ${scoreRight}`, 256, 156);
      g.fillStyle = '#9fe8b8';
      g.font = 'bold 36px monospace';
      g.fillText(clockText, 256, 218);
      t.needsUpdate = true;
      return t;
    },
  };
}

// The big screen behind the goal: a temple-silhouette illustration the match can overlay.
export function backdropTexture() {
  const c = canvas(512, 256);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0b1a2e');
  grad.addColorStop(1, '#2c1a12');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#e8a020';
  g.beginPath();
  g.arc(256, 120, 46, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#14100c';
  g.beginPath();
  g.moveTo(150, 210);
  g.lineTo(362, 210);
  g.lineTo(330, 170);
  g.lineTo(182, 170);
  g.closePath();
  g.fill();
  g.fillRect(196, 130, 120, 44);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
