// Models, textures and animation for The Quiet
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const cap = (r, l, n = 12) => new T.CapsuleGeometry(r, l, 5, n);
export const sph = (r, n = 16) => new T.SphereGeometry(r, n, Math.ceil(n * .7));
export const box = (w, h, d) => new T.BoxGeometry(w, h, d);
export const rb = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export const cyl = (a, b, h, n = 14, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open);

const col = new T.Color(), mtx = new T.Matrix4(), qt = new T.Quaternion(), eu = new T.Euler();
// one coloured piece, moved into place, ready to merge
export function piece(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  mtx.compose(new T.Vector3(...p), qt.setFromEuler(eu.set(...r)), new T.Vector3(...s));
  g.applyMatrix4(mtx); col.set(color);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  return g;
}
export const skinMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .05 });
export const metalMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .55 });
export function merged(list, mat = skinMat) {
  const m = new T.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; return m;
}

export const makeAxe = () => merged([piece(cap(.016, .56, 8), '#7a4a2a', [0, .2, 0]), piece(cyl(.021, .021, .14), '#2a2a2c', [0, -.02, 0]), piece(rb(.035, .075, .09, .01), '#a51d25', [0, .45, .02]), piece(new T.CylinderGeometry(.14, .14, .018, 14, 1, false, -.62, 1.24), '#a51d25', [0, .45, .02]), piece(new T.CylinderGeometry(.158, .158, .008, 14, 1, false, -.6, 1.2), '#cfd5db', [0, .45, .02]), piece(new T.ConeGeometry(.022, .1, 6), '#9aa1a8', [0, .45, -.07], [-1.571, 0, 0])].map((g, i) => (i == 3 || i == 4) ? turnBlade(g) : g), metalMat);
function turnBlade(g) { g.translate(0, -.45, -.02); g.rotateZ(Math.PI / 2); g.translate(0, .45, .02); return g; }
export const makeBottle = () => { const m = new T.Mesh(mergeGeometries([piece(cyl(.034, .034, .15), '#3f7a4c'), piece(cyl(.013, .03, .06), '#3f7a4c', [0, .105, 0]), piece(cyl(.013, .013, .05), '#3f7a4c', [0, .155, 0])]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: .1, transparent: true, opacity: .8 })); m.castShadow = true; return m; };

const { sin, cos, max, min, abs, PI } = Math;
export const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ss = t => (t = clamp(t), t * t * (3 - 2 * t));

// ---------- canvas textures ----------
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export function tex(c, rep = true) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export function stain(g, x, y, r, c, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.7, `rgba(${c},${a * .6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
function speck(g, w, h, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,250,230'},${R(a)})`; g.fillRect(R(w), R(h), R(1, 3), R(1, 3)); } }
export const floorTex = () => tex(canvas(1024, 1024, (g, w, h) => {
  const n = 16, s = w / n; for (let i = 0; i < n; i++)for (let j = 0; j < n; j++) { const l = R(-9, 9), d = (i + j) % 2; g.fillStyle = d ? `rgb(${168 + l},${164 + l},${146 + l})` : `rgb(${92 + l},${112 + l},${104 + l})`; g.fillRect(i * s, j * s, s, s); g.strokeStyle = 'rgba(30,28,24,.7)'; g.lineWidth = 2; g.strokeRect(i * s, j * s, s, s); if (R() < .018) { g.fillStyle = '#3c3831'; g.beginPath(); g.moveTo(i * s + R(s), j * s); g.lineTo(i * s + s, j * s + R(s)); g.lineTo(i * s + R(s), j * s + s); g.lineTo(i * s, j * s + R(s)); g.fill(); } }
  for (let i = 0; i < 34; i++)stain(g, R(120, w - 120), R(120, h - 120), R(40, 120), R() < .7 ? '40,34,24' : '58,14,10', R(.15, .5)); speck(g, w, h, 5000, .18);
}));
export const wallTex = () => tex(canvas(1024, 820, (g, w, h) => {
  g.fillStyle = '#b9b08f'; g.fillRect(0, 0, w, h); const d = h * .56; g.fillStyle = '#4d756c'; g.fillRect(0, d, w, h - d); g.fillStyle = '#2f4a45'; g.fillRect(0, d - 7, w, 10); g.fillStyle = '#3a2f28'; g.fillRect(0, h - 34, w, 34);
  for (let i = 0; i < 26; i++) { const x = R(w), l = R(80, 520), ww = R(10, 60), q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, `rgba(52,44,26,${R(.3, .6)})`); q.addColorStop(1, 'rgba(52,44,26,0)'); g.fillStyle = q; g.fillRect(x, 0, ww, l); if (x + ww > w) g.fillRect(x - w, 0, ww, l); }
  for (let i = 0; i < 16; i++) { const x = R(60, w - 60), y = R(40, h - 90); g.fillStyle = R() < .5 ? '#8c8672' : '#75604c'; g.beginPath(); for (let k = 0; k < 11; k++) { const a = k / 11 * 6.28, r = R(10, 46); g.lineTo(x + cos(a) * r, y + sin(a) * r * .8); } g.fill(); g.strokeStyle = 'rgba(25,20,14,.45)'; g.lineWidth = 2; g.stroke(); }
  g.strokeStyle = 'rgba(28,24,18,.65)'; for (let i = 0; i < 6; i++) { let x = R(80, w - 80), y = R(h * .5); g.lineWidth = R(1, 2.6); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++)g.lineTo(x += R(-22, 22), y += R(8, 38)); g.stroke(); }
  for (let i = 0; i < 9; i++)stain(g, R(130, w - 130), h - R(90), R(50, 120), '30,42,18', R(.3, .6)); speck(g, w, h, 4000, .14);
}));
export const ceilTex = () => tex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#6f6b5c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++)stain(g, R(90, w - 90), R(90, h - 90), R(30, 90), '34,28,18', R(.3, .7)); g.strokeStyle = 'rgba(20,18,14,.8)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); speck(g, w, h, 1800, .2); }));
export function sign(text, sub, o = {}) {
  const c = canvas(o.w || 512, o.h || 160, (g, w, h) => {
    g.fillStyle = o.bg || '#1f4f86'; g.fillRect(0, 0, w, h); g.strokeStyle = o.fg || '#f0ead8'; g.lineWidth = 5; if (!o.plain) g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = o.fg || '#f0ead8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fit = (t, y, s) => { do g.font = `700 ${s}px Khand,"Nirmala UI","Noto Sans Devanagari",sans-serif`; while (g.measureText(t).width > w - 50 && --s > 10); g.fillText(t, w / 2, y); };
    fit(text, sub ? h * .37 : h * .53, h * (sub ? .43 : .6)); if (sub) fit(sub, h * .76, h * .25); for (let i = 0; i < 9; i++)stain(g, R(w), R(h), R(20, 70), '48,28,12', R(.2, .55)); speck(g, w, h, 500, .2);
  }); return new T.MeshStandardMaterial({ map: tex(c, false), roughness: .7, ...(o.glow ? { emissive: '#ffffff', emissiveMap: tex(c, false), emissiveIntensity: o.glow } : {}) });
}
export const scrawl = (lines, color = '#6b0f0c') => new T.MeshStandardMaterial({ transparent: true, roughness: .35, map: tex(canvas(1024, 512, (g, w, h) => { g.fillStyle = color; g.textAlign = 'center'; lines.forEach((t, i) => { let z = lines.length > 1 ? 170 : 210; do g.font = `700 ${z}px Khand,"Nirmala UI","Noto Sans Devanagari",sans-serif`; while (g.measureText(t).width > w * .9 && --z > 30); g.save(); g.translate(w / 2, 200 + i * 190); g.rotate(-.04 + i * .05); g.fillText(t, 0, 0); g.restore(); }); for (let i = 0; i < 26; i++) { const x = R(130, w - 130), y = R(150, 330); if (g.getImageData(x, y, 1, 1).data[3] > 100) { g.fillRect(x, y, R(3, 8), R(40, 150)); } } }), false), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

// ---------- pistol skins ----------
export const SKINS = [
  { name: 'Graffiti Riot', tier: 'Common', color: '#c9ced6', w: 35, draw(g, e) { g.fillStyle = '#d8d4c6'; g.fillRect(0, 0, 512, 256); const c = ['#ff3f6e', '#17b8d6', '#ffc21f', '#35c46a', '#202226', '#ff7a1f']; for (let i = 0; i < 26; i++) { g.strokeStyle = c[i % 6]; g.lineWidth = R(8, 26); g.lineCap = 'round'; g.beginPath(); let x = R(512), y = R(256); g.moveTo(x, y); g.bezierCurveTo(x + R(-120, 120), y + R(-90, 90), x + R(-120, 120), y + R(-90, 90), x + R(-150, 150), y + R(-60, 60)); g.stroke(); } g.font = '900 italic 120px Khand,sans-serif'; g.lineWidth = 14; g.strokeStyle = '#202226'; g.strokeText('RIOT', 130, 170); g.fillStyle = '#ffc21f'; g.fillText('RIOT', 130, 170); } },
  { name: 'Jungle Vine', tier: 'Common', color: '#c9ced6', w: 35, draw(g) { g.fillStyle = '#2c4a2e'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 70; i++) { g.save(); g.translate(R(512), R(256)); g.rotate(R(6.3)); g.fillStyle = ['#5f8f3a', '#3f6e35', '#8fb04a', '#1d3522'][i % 4]; g.beginPath(); g.ellipse(0, 0, R(18, 42), R(7, 15), 0, 0, 6.3); g.fill(); g.strokeStyle = '#1a2d1c'; g.lineWidth = 2; g.beginPath(); g.moveTo(-26, 0); g.lineTo(26, 0); g.stroke(); g.restore(); } } },
  { name: 'Neon Fang', tier: 'Epic', color: '#c77dff', w: 13, draw(g, e) { g.fillStyle = '#101416'; g.fillRect(0, 0, 512, 256); for (const q of [g, e]) { q.fillStyle = '#39ff6a'; for (let i = 0; i < 9; i++) { q.beginPath(); q.moveTo(i * 60 - 10, 30); q.lineTo(i * 60 + 44, 30); q.lineTo(i * 60 + 17, 108 + i % 2 * 26); q.fill(); q.beginPath(); q.moveTo(i * 60 + 20, 232); q.lineTo(i * 60 + 74, 232); q.lineTo(i * 60 + 47, 160 - i % 2 * 22); q.fill(); } q.fillRect(0, 14, 512, 7); q.fillRect(0, 240, 512, 7); } } },
  { name: 'Frost Howl', tier: 'Epic', color: '#c77dff', w: 12, draw(g, e) { const q = g.createLinearGradient(0, 0, 512, 256); q.addColorStop(0, '#0d2a4f'); q.addColorStop(.6, '#3f8fd0'); q.addColorStop(1, '#e8f7ff'); g.fillStyle = q; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 26; i++) { const x = R(512), y = R(256), r = R(10, 34); for (const k of [g, e]) { k.strokeStyle = '#c8f1ff'; k.lineWidth = 3; for (let a = 0; a < 3; a++) { k.beginPath(); k.moveTo(x - cos(a * 1.05) * r, y - sin(a * 1.05) * r); k.lineTo(x + cos(a * 1.05) * r, y + sin(a * 1.05) * r); k.stroke(); } } } } },
  { name: 'Dragon Ash', tier: 'Epic', color: '#c77dff', w: 12, draw(g, e) { const q = g.createLinearGradient(0, 0, 512, 0); q.addColorStop(0, '#3a0709'); q.addColorStop(.6, '#a3141f'); q.addColorStop(1, '#e8a72e'); g.fillStyle = q; g.fillRect(0, 0, 512, 256); for (let y = 0; y < 9; y++) for (let x = -1; x < 18; x++) for (const k of [g, e]) { k.strokeStyle = k == g ? '#ffcf5a' : '#8a3a08'; k.lineWidth = 3; k.beginPath(); k.arc(x * 32 + y % 2 * 16, y * 30, 17, 0, 3.14); k.stroke(); } } },
  { name: 'Ghost Koi', tier: 'Legendary', color: '#ffb224', w: 5, live: 1, draw(g, e) { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#0b2a44'); q.addColorStop(1, '#0e6a7c'); g.fillStyle = q; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 9; i++) { const x = 30 + i * 57, y = 60 + (i * 83 % 140), a = i * 1.7; for (const k of [g, e]) { k.save(); k.translate(x, y); k.rotate(a); k.fillStyle = k == g ? '#f2fbff' : '#5ad0ff'; k.beginPath(); k.ellipse(0, 0, 34, 12, 0, 0, 7); k.fill(); k.beginPath(); k.moveTo(-28, 0); k.lineTo(-54, -16); k.lineTo(-46, 0); k.lineTo(-54, 16); k.fill(); if (k == g) { k.fillStyle = '#ff6a3a'; k.beginPath(); k.ellipse(8, -3, 11, 6, .3, 0, 7); k.fill(); } k.restore(); } } for (let i = 0; i < 9; i++) for (const k of [g, e]) { k.strokeStyle = '#9fe8ff'; k.lineWidth = 2; k.beginPath(); k.arc(R(0, 512), R(0, 256), R(8, 30), 0, 7); k.stroke(); } } },
  { name: 'Hell Engine', tier: 'Legendary', color: '#ffb224', w: 5, live: 1, draw(g, e) { g.fillStyle = '#17100f'; g.fillRect(0, 0, 512, 256); for (const [k, w, c] of [[g, 12, '#7a1606'], [g, 6, '#ff7a1a'], [e, 13, '#8a1c04'], [e, 6, '#ffb03a']]) { let s = 5; const q = () => (s = s * 16807 % 2147483647) / 2147483647; k.strokeStyle = c; k.lineWidth = w; for (let i = 0; i < 16; i++) { let x = q() * 512, y = q() * 256; k.beginPath(); k.moveTo(x, y); for (let j = 0; j < 5; j++)k.lineTo(x += q() * 110 - 55, y += q() * 90 - 45); k.stroke(); } } } }];
export function pickSkin() { let r = Math.random() * SKINS.reduce((a, s) => a + s.w, 0); for (const s of SKINS) if ((r -= s.w) < 0) return s; return SKINS[0]; }
export function skinMaterial(skin) {
  const a = document.createElement('canvas'), e = document.createElement('canvas'); a.width = e.width = 512; a.height = e.height = 256; const ec = e.getContext('2d'); ec.fillStyle = '#000'; ec.fillRect(0, 0, 512, 256); skin.draw(a.getContext('2d'), ec);
  return new T.MeshStandardMaterial({ map: tex(a), emissiveMap: tex(e), emissive: '#ffffff', emissiveIntensity: skin.tier == 'Common' ? 0 : 1.1, roughness: .32, metalness: .35 });
}
export function makePistol(skin) {
  const g = new T.Group(), mat = skinMaterial(skin);
  const add = (geo, x, y, z, rx = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); };
  add(box(.03, .042, .2), 0, .045, .06); add(box(.026, .02, .15), 0, .015, .08); add(box(.027, .105, .045), 0, -.035, -.012, .22);
  g.add(merged([piece(cyl(.0095, .0095, .02), '#0c0d0f', [0, .048, .165], [1.571, 0, 0]), piece(rb(.008, .012, .01, .002), '#0c0d0f', [0, .071, .15]), piece(rb(.02, .012, .012, .002), '#0c0d0f', [0, .071, -.03]), piece(new T.TorusGeometry(.02, .004, 6, 14), '#15171b', [0, -.008, .035], [0, 1.571, 0]), piece(rb(.03, .012, .05, .004), '#15171b', [0, -.088, -.026], [.22, 0, 0]), piece(rb(.006, .022, .008, .002), '#15171b', [0, -.006, .035]), ...[0, 1, 2, 3].map(i => piece(box(.032, .034, .004), '#0c0d0f', [0, .046, -.03 + i * .009]))], metalMat));
  g.userData.mat = mat; g.userData.skin = skin; return g;
}
