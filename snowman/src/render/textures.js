// Small textures drawn with canvas, so the game ships as one file.
import * as THREE from 'three';

function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export const softDot = () => canvasTex(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(0,0,0,0.55)');
  r.addColorStop(0.6, 'rgba(0,0,0,0.25)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});

export const glowDot = () => canvasTex(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(200,240,255,0.55)');
  r.addColorStop(1, 'rgba(200,240,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});

export const crateTex = () => canvasTex(128, 128, (g, w) => {
  g.fillStyle = '#c98d4f'; g.fillRect(0, 0, w, w);
  g.fillStyle = '#b07440';
  for (let y = 0; y < w; y += 32) g.fillRect(0, y, w, 3);
  g.strokeStyle = '#8c5a2e'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, w - 10);
  g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, w - 10); g.stroke();
});

export const panelTex = () => canvasTex(128, 128, (g, w) => {
  g.fillStyle = '#25407e'; g.fillRect(0, 0, w, w);
  g.strokeStyle = '#8fb4ff'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo((i * w) / 4, 0); g.lineTo((i * w) / 4, w); g.stroke();
    g.beginPath(); g.moveTo(0, (i * w) / 4); g.lineTo(w, (i * w) / 4); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.5, 0); g.lineTo(0, w * 0.5); g.fill();
});

export const brickTex = () => canvasTex(128, 128, (g, w) => {
  g.fillStyle = '#d9826b'; g.fillRect(0, 0, w, w);
  g.fillStyle = '#c56d57';
  for (let row = 0; row < 8; row++) {
    const y = row * 16, off = row % 2 ? 16 : 0;
    g.fillRect(0, y, w, 2);
    for (let x = off; x < w + 32; x += 32) g.fillRect(x, y, 2, 16);
  }
}, true);

export const iglooTex = () => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#f6fbff'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#bcd8ee'; g.lineWidth = 3;
  for (let row = 0; row < 6; row++) {
    const y = row * (h / 6);
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    const off = row % 2 ? 20 : 0;
    for (let x = off; x < w; x += 40) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h / 6); g.stroke(); }
  }
});

export const stripeTex = (a, b) => canvasTex(128, 128, (g, w) => {
  const n = 8;
  for (let k = 0; k < n; k++) {
    g.fillStyle = k % 2 ? b : a;
    g.beginPath(); g.moveTo(w / 2, w / 2);
    const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
    g.lineTo(w / 2 + Math.cos(a0) * w, w / 2 + Math.sin(a0) * w);
    g.lineTo(w / 2 + Math.cos(a1) * w, w / 2 + Math.sin(a1) * w);
    g.fill();
  }
});

export const gateTex = (color) => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#3b3f55'; g.fillRect(0, 0, w, h);
  g.fillStyle = color;
  for (let y = -w; y < h; y += 48) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w); g.lineTo(w, y + w + 22); g.lineTo(0, y + 22); g.fill();
  }
  g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
});

export const crackTex = () => canvasTex(128, 128, (g, w) => {
  g.fillStyle = '#e9f7ff'; g.fillRect(0, 0, w, w);
  g.strokeStyle = 'rgba(120,180,220,0.7)'; g.lineWidth = 2;
  const lines = [[10, 30, 60, 50, 120, 40], [30, 110, 70, 80, 110, 100], [64, 0, 58, 50, 70, 128]];
  for (const l of lines) { g.beginPath(); g.moveTo(l[0], l[1]); g.quadraticCurveTo(l[2], l[3], l[4], l[5]); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(14, 14, 30, 6);
}, true);
