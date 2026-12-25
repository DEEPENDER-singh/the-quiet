// The hospital: map, props, items, navigation. One map letter = 2 m.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { piece, box, rb, cyl, cap, sph, skinMat, metalMat, floorTex, wallTex, ceilTex, sign, scrawl, canvas, tex, stain } from './art.js';
export const MAP = [
  '########################',
  '#.....#.........#......#',
  '#.....#.........#......#',
  '#.....D.........#......#',
  '#.....#.........#......#',
  '#.....#.........#......#',
  '###########D######D#####',
  '#......................#',
  '#......................#',
  '#..####D#######D#####D##',
  '#..#......#.......#....#',
  '#..#......#.......#....#',
  '#..#......#.......#....#',
  '#..#......#.......#....#',
  '#..#################...#',
  '#......................#',
  '#......................#',
  '#......................#',
  '#......................#',
  '#......................#',
  '###########XX###########',
  ...Array.from({ length: 46 }, () => '#########......#########'), '########################'];
export const YARD = 42;
const H = 3.2, S = 2, rows = MAP.length, cols = 24, IN = 21;
const at = (c, r) => MAP[r]?.[c] ?? '#';
export const obs = [];      // props: {x0,z0,x1,z1,h}
export const doors = [], items = [], glass = [], scares = [];
export let gate;
const hit = (o, x, z, r) => x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r;
export const wallAt = (x, z) => { const t = at(Math.floor(x / S), Math.floor(z / S)); return t == '#'; };
export function blocked(x, z, r = .28) {
  if (wallAt(x - r, z - r) || wallAt(x + r, z - r) || wallAt(x - r, z + r) || wallAt(x + r, z + r)) return true;
  for (const o of obs) if (!o.off && !(o.slide && sliding) && hit(o, x, z, r)) return true; return false;
}
let sliding = false; export function asSlider(fn) { sliding = true; const r = fn(); sliding = false; return r; } // slide under low bars; infected always can
export function sightBlocked(x, y, z) { if (wallAt(x, z) || y < 0 || (y > H && z < YARD)) return true; for (const o of obs) if (!o.off && y < o.h && y > (o.y0 || 0) && hit(o, x, z, 0)) return true; return false; }
export function clear(x0, z0, x1, z1, walk) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .25); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (walk ? blocked(x, z, .26) : sightBlocked(x, 1.5, z)) return false; } return true; }

// ---------- navigation on half-metre cells ----------
const NX = 96, NZ = 272; let solid = null, fields = new Map();
export function navDirty() { solid = null; fields.clear(); }
function grid() { if (solid) return solid; solid = new Uint8Array(NX * NZ); for (let z = 0; z < NZ; z++)for (let x = 0; x < NX; x++)solid[z * NX + x] = asSlider(() => blocked(x * .5 + .25, z * .5 + .25, .27)) ? 1 : 0; return solid; }
const cell = (x, z) => { const g = grid(); let cx = Math.floor(x * 2), cz = Math.floor(z * 2); if (!g[cz * NX + cx]) return cz * NX + cx; for (let r = 1; r < 5; r++)for (let j = -r; j <= r; j++)for (let i = -r; i <= r; i++) { const a = cx + i, b = cz + j; if (a >= 0 && b >= 0 && a < NX && b < NZ && !g[b * NX + a]) return b * NX + a; } return -1; };
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function field(k) { if (fields.has(k)) return fields.get(k); const g = grid(), d = new Int16Array(NX * NZ).fill(-1), q = [k]; d[k] = 0; for (let h = 0; h < q.length; h++) { const c = q[h]; for (const o of [1, -1, NX, -NX]) { const n = c + o; if (n >= 0 && n < d.length && !g[n] && d[n] < 0) { d[n] = d[c] + 1; q.push(n); } } } if (fields.size > 14) fields.delete(fields.keys().next().value); fields.set(k, d); return d; }
export function pathStep(x, z, tx, tz) { // next point to walk to, or null when there is no way
  const t = cell(tx, tz), c = cell(x, z); if (t < 0 || c < 0) return null; const d = field(t); if (d[c] < 0) return null; if (d[c] <= 1) return [tx, tz];
  let cx = c % NX, cz = (c / NX) | 0; const g = grid();
  for (let i = 0; i < 2; i++) { let b = d[cz * NX + cx], bx = cx, bz = cz; for (const [i2, j] of N8) { const a = cx + i2, e = cz + j, v = d[e * NX + a]; if (v < 0 || v >= b) continue; if (i2 && j && (g[cz * NX + a] || g[e * NX + cx])) continue; b = v; bx = a; bz = e; } cx = bx; cz = bz; }
  return [cx * .5 + .25, cz * .5 + .25];
}
export const pathLen = (x, z, tx, tz) => { const t = cell(tx, tz), c = cell(x, z); return t < 0 || c < 0 ? -1 : field(t)[c] / 2; };

// ---------- building ----------
const R = (a, b) => a + Math.random() * (b - a);
export function buildLevel(scene) {
  const soft = [], metal = [], glow = []; let bx = 0, bz = 0, br = 0;
  const base = (x, z, r = 0) => { bx = x; bz = z; br = r; };
  const M = new T.Matrix4(), put = (list, g) => { M.makeRotationY(br).setPosition(bx, 0, bz); g.applyMatrix4(M); list.push(g); };
  const s = (...a) => put(soft, piece(...a)), m = (...a) => put(metal, piece(...a));
  const ob = (w, d, h, ox = 0, oz = 0) => { const c = Math.cos(br), n = Math.sin(br), x = bx + ox * c + oz * n, z = bz - ox * n + oz * c, q = Math.abs(n) > .7, W = (q ? d : w) / 2, D = (q ? w : d) / 2; const o = { x0: x - W, x1: x + W, z0: z - D, z1: z + D, h }; obs.push(o); return o; };
  const shardsAt = [], out = {};
  // walls, floor, ceiling
  const wm = new T.MeshStandardMaterial({ map: wallTex(), roughness: .88 }), pos = [], uv = [], nor = [];
  const quad = (a, b, c, d, n, us) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (const i of [0, 1, 2, 0, 2, 3]) uv.push(...us[i]); for (let i = 0; i < 6; i++)nor.push(...n); };
  const wq = (x0, z0, x1, z1, nx, nz, y0, y1) => { const u = p => (Math.abs(nx) ? p[2] : p[0]) / 4 + (Math.abs(nx) ? .37 : 0), P = [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]]; quad(...P, [nx, 0, nz], P.map(p => [u(p), p[1] / H])); };
  for (let r = 0; r < IN; r++)for (let c = 0; c < cols; c++) {
    const t = at(c, r); if (t == '#') continue; const x = c * S, z = r * S, X = x + S, Z = z + S;
    if (at(c - 1, r) == '#') wq(x, Z, x, z, 1, 0, 0, H); if (at(c + 1, r) == '#') wq(X, z, X, Z, -1, 0, 0, H);
    if (at(c, r - 1) == '#') wq(x, z, X, z, 0, 1, 0, H); if (at(c, r + 1) == '#' && r < IN - 1) wq(X, Z, x, Z, 0, -1, 0, H);
    if (t == 'D' || t == 'X') { const y = t == 'D' ? 2.25 : 2.7; if (t == 'D' && at(c - 1, r) != '#') { wq(x, z, x, Z, -1, 0, y, H); wq(X, Z, X, z, 1, 0, y, H); } else { wq(X, z, x, z, 0, -1, y, H); wq(x, Z, X, Z, 0, 1, y, H); } quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, -1, 0], [[0, 0], [.3, 0], [.3, .3], [0, .3]]); }
  }
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); wg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  const walls = new T.Mesh(wg, wm); wm.side = T.DoubleSide; walls.receiveShadow = true; walls.castShadow = true; scene.add(walls);
  const plane = (mat, y, rx, rep) => { const g = new T.PlaneGeometry(48, 42); g.rotateX(rx); const p = new T.Mesh(g, mat); mat.map.repeat.set(48 / rep, 42 / rep); p.position.set(24, y, 21); p.receiveShadow = true; scene.add(p); };
  plane(new T.MeshStandardMaterial({ map: floorTex(), roughness: .55 }), 0, -Math.PI / 2, 8); plane(new T.MeshStandardMaterial({ map: ceilTex(), roughness: .95 }), H, Math.PI / 2, 2);
  const add = o => (scene.add(o), o), board = (mat, w, h, x, y, z, ry = 0, rz = 0) => { const p = add(new T.Mesh(new T.PlaneGeometry(w, h), mat)); p.position.set(x, y, z); p.rotation.set(0, ry, rz); p.receiveShadow = true; return p; };
  const cloth = (c, w, h, x, y, z, ry) => { const g = new T.PlaneGeometry(w, h, 18, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setZ(i, Math.sin(u * 13) * .055 * (1 - v / h)); if (v < -h * .45) p.setY(i, v + Math.random() * .22); } g.computeVertexNormals(); const q = add(new T.Mesh(g, new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: .95 }))); q.position.set(x, y, z); q.rotation.y = ry; q.castShadow = q.receiveShadow = true; };

  // prop kits
  const bed = (x, z, r, o = {}) => { base(x, z, r); for (const [i, j] of [[-.42, -.95], [.42, -.95], [-.42, .95], [.42, .95]]) m(cyl(.022, .022, .6, 8), '#8f968f', [i, .3, j]); m(rb(.9, .05, 2, .02), '#7f867f', [0, .5, 0]); for (const j of [-.98, .98]) { m(cyl(.02, .02, .86, 8), '#9aa19a', [0, j < 0 ? 1 : .82, j], [0, 0, 1.571]); for (const i of [-.42, -.21, 0, .21, .42]) m(cyl(.016, .016, j < 0 ? .5 : .32, 6), '#9aa19a', [i, j < 0 ? .76 : .67, j]); } if (!o.bare) { s(rb(.84, .13, 1.88, .05), '#b4ad97', [0, .59, 0]); s(rb(.55, .1, .34, .05), '#c9c2ac', [0, .7, -.74], [.12, .1, 0]); if (Math.random() < .7) s(rb(.88, .05, 1, .02), ['#6d8a86', '#8b5f52', '#8a8a6a'][Math.random() * 3 | 0], [.02, .67, .35], [0, .06, 0]); if (Math.random() < .5) s(cyl(.3, .3, .004, 18), '#4a120f', [.05, .663, -.1], [0, 0, 0], [1, 1, 1.5]); } ob(.95, 2.05, .7); };
  const locker = (x, z, r) => { base(x, z, r); m(rb(.45, .75, .42, .02), '#9aa394', [0, .375, 0]); m(rb(.4, .3, .02, .01), '#87907f', [0, .55, .215]); m(rb(.1, .02, .03, .006), '#40443f', [0, .6, .235]); s(rb(.12, .16, .12, .02), '#7a4a35', [.08, .83, 0]); ob(.45, .42, .75); };
  const drip = (x, z) => { base(x, z, R(0, 3)); m(cyl(.014, .014, 1.75, 8), '#a5aca5', [0, .9, 0]); for (const a of [0, 1.05, 2.1]) m(cap(.012, .5, 5), '#a5aca5', [0, .03, 0], [1.571, a, 0]); m(cap(.009, .22, 5), '#a5aca5', [0, 1.76, 0], [0, 0, 1.571]); s(rb(.1, .19, .03, .012), '#cfd2b8', [.12, 1.62, 0]); };
  const chair = (x, z, r, tip) => { base(x, z, r); const q = tip ? [1.571, 0, 0] : [0, 0, 0], y = tip ? .2 : 0; if (tip) { s(rb(.45, .05, .45), '#51606e', [0, .25, .1], [1.571, 0, 0]); s(rb(.45, .5, .05), '#51606e', [0, .05, -.35], [1.571, 0, 0]); for (const i of [-.18, .18]) for (const j of [.07, .43]) m(cyl(.014, .014, .45, 6), '#777', [i, j, .33], [1.571, 0, 0]); } else { s(rb(.45, .05, .45), '#51606e', [0, .45, 0]); s(rb(.45, .5, .05), '#51606e', [0, .75, -.21], [-.12, 0, 0]); for (const i of [-.18, .18]) for (const j of [-.18, .18]) m(cyl(.014, .014, .45, 6), '#777', [i, .22, j]); } ob(.45, .5, .8); };
  const shelf = (x, z, r, kind) => { base(x, z, r); for (const i of [-.95, .95]) for (const j of [-.22, .22]) m(rb(.04, 2.1, .04, .008), '#5e665f', [i, 1.05, j]); for (let k = 0; k < 5; k++) { m(rb(1.94, .03, .48, .008), '#757d74', [0, .12 + k * .47, 0]); if (k < 4) for (let u = -.82; u < .85; u += kind ? .115 : .2) if (Math.random() < .72) { if (kind) s(box(.09, R(.26, .36), .3), ['#6d5a3c', '#7d3f35', '#4d6170', '#8a835f'][Math.random() * 4 | 0], [u, .29 + k * .47, R(-.04, .06)], [0, 0, Math.random() < .15 ? .2 : 0]); else Math.random() < .5 ? s(cyl(.045, .045, R(.12, .2), 10), ['#8a5226', '#d6d1be', '#4f7d63', '#b7bec2'][Math.random() * 4 | 0], [u, .23 + k * .47, R(-.1, .1)]) : s(box(.15, R(.09, .19), .17), ['#d8d2bd', '#bc4a3c', '#4a7fa3', '#cfae54'][Math.random() * 4 | 0], [u, .22 + k * .47, R(-.08, .08)], [0, R(-.3, .3), 0]); } } ob(2, .5, 2.1); };
  const desk = (x, z, r) => { base(x, z, r); s(rb(1.6, .06, .8, .015), '#6d4a30', [0, .75, 0]); s(rb(.42, .7, .7, .015), '#5b3d28', [-.55, .37, 0]); s(rb(.05, .72, .7, .01), '#5b3d28', [.74, .37, 0]); for (const y of [.2, .42, .62]) m(rb(.12, .02, .03, .006), '#a8a08a', [-.55, y, .36]); s(box(.3, .06, .22), '#d3ccb4', [.4, .81, .15], [0, .3, 0]); ob(1.6, .8, .8); };
  const wheelchair = (x, z, r, tip) => { base(x, z, r); const a = tip ? 1.45 : 0, P = (px, py, pz) => tip ? [-(py) + .3, px + .32, pz] : [px, py, pz]; for (const d of [-.29, .29]) { m(new T.TorusGeometry(.3, .018, 6, 26), '#8f968f', P(d, .32, -.05), [0, 1.571, a]); for (let i = 0; i < 4; i++)m(cyl(.005, .005, .58, 4), '#8f968f', P(d, .32, -.05), tip ? [0, i * .785, 1.571] : [i * .785, 0, 0]); m(new T.TorusGeometry(.08, .016, 6, 14), '#333', P(d * .85, .1, .38), [0, 1.571, a]); } s(rb(.46, .05, .44), '#2f4058', P(0, .5, .02), [0, 0, a]); s(rb(.46, .5, .04), '#2f4058', P(0, .78, -.22), [0, 0, a]); ob(tip ? .9 : .62, .85, .7); };
  const trolley = (x, z, r, tip) => { base(x, z, r); if (tip) { m(rb(.03, .5, .9), '#a4aba5', [.4, .27, 0]); m(rb(.03, .5, .9), '#a4aba5', [-.3, .27, 0]); for (const j of [-.42, .42]) for (const y of [.06, .48]) m(cyl(.012, .012, .8, 6), '#a4aba5', [.05, y, j], [0, 0, 1.571]); for (let i = 0; i < 7; i++) { s(cyl(.03, .03, .11, 8), ['#8a5226', '#d6d1be', '#4f7d63'][i % 3], [R(-1, .9), .03, R(-.8, .8)], [1.571, 0, R(0, 3)]); } ob(.9, .95, .5); } else { for (const y of [.25, .8]) m(rb(.5, .03, .9), '#a4aba5', [0, y, 0]); for (const i of [-.23, .23]) for (const j of [-.42, .42]) m(cyl(.012, .012, .85, 6), '#a4aba5', [i, .45, j]); s(rb(.2, .1, .28), '#c9c2ac', [0, .87, .15]); s(cyl(.03, .03, .14, 8), '#8a5226', [.12, .88, -.2]); ob(.52, .92, .85); } };
  const bench = (x, z, r, n = 4) => { base(x, z, r); m(rb(n * .52, .05, .06), '#565e58', [0, .36, 0]); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * .52; if (Math.random() < .14) continue; s(rb(.46, .05, .44, .02), '#a8562c', [u, .43, .03]); s(rb(.46, .42, .05, .02), '#a8562c', [u, .7, -.21], [-.15, 0, 0]); } for (const i of [-1, 1]) m(rb(.05, .36, .45), '#565e58', [i * (n * .26 - .25), .18, 0]); ob(n * .52, .5, .85); };
  const corpse = (x, z, r, c) => { base(x, z, r); s(rb(.36, .2, .55, .09), c, [0, .12, 0]); s(sph(.11, 12), '#857a68', [.04, .12, -.42]); s(cap(.05, .5, 7), c, [.28, .06, -.05], [1.571, 0, .6]); s(cap(.05, .5, 7), c, [-.3, .06, .05], [1.571, 0, -.9]); s(cap(.07, .72, 8), '#33373a', [.12, .08, .68], [1.571, 0, .12]); s(cap(.07, .72, 8), '#33373a', [-.13, .08, .66], [1.571, 0, -.25]); blood(x, z, 1.1); };
  const bloodMat = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .2, polygonOffset: true, polygonOffsetFactor: -2, map: tex(canvas(256, 256, (g) => { g.fillStyle = '#4a0c0a'; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * 6.283, r = R(58, 92); g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill(); for (let i = 0; i < 30; i++) { const a = R(0, 6.3), r = R(80, 122); g.beginPath(); g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, R(1, 7), 0, 7); g.fill(); } }), false) });
  function blood(x, z, k) { const p = add(new T.Mesh(new T.PlaneGeometry(k * 1.7, k * 1.7), bloodMat)); p.rotation.set(-1.571, 0, R(0, 6)); p.position.set(x, .012 + Math.random() * .004, z); p.receiveShadow = true; return p; }
  blood.mat = bloodMat;
  const shards = (x, z, r) => { base(x, z); for (let i = 0; i < 34; i++) { const a = R(0, 6.3), d = Math.sqrt(Math.random()) * r; m(new T.ConeGeometry(R(.03, .085), .008, 3), '#b9d3d6', [Math.cos(a) * d, .012, Math.sin(a) * d], [0, R(0, 6), 0]); } glass.push({ x, z, r }); };
  const almirah = (x, z, r, scare) => { base(x, z, r); m(rb(1, 2, .05), '#5c6d62', [0, 1, -.27]); m(rb(.04, 2, .55), '#5c6d62', [-.48, 1, 0]); m(rb(.04, 2, .55), '#5c6d62', [.48, 1, 0]); for (const y of [.03, 1.98]) m(rb(1, .05, .55), '#5c6d62', [0, y, 0]); const o = ob(1, .56, 2), leaves = [-1, 1].map(d => { const g = new T.Group(), l = new T.Mesh(rb(.48, 1.9, .03), new T.MeshStandardMaterial({ color: '#64776b', roughness: .5, metalness: .4 })); l.position.set(-d * .24, 0, 0); l.castShadow = true; const h = new T.Mesh(rb(.02, .14, .04), new T.MeshStandardMaterial({ color: '#b9b7a8', metalness: .6, roughness: .4 })); h.position.set(-d * .42, 0, .03); g.add(l, h); const w = new T.Vector3(d * .48, 1, .28).applyAxisAngle(new T.Vector3(0, 1, 0), r); g.position.set(x + w.x, 1, z + w.z); g.rotation.y = r; g.userData = { r, d }; add(g); return g; }); scares.push({ x, z, r, leaves, body: scare, fx: x + Math.sin(r) * .8, fz: z + Math.cos(r) * .8 }); };

  // ---- 1. chamber room ----
  base(4.2, 3.4); m(cyl(.85, .95, .22, 28), '#6e7880', [0, .11, 0]); m(cyl(.85, .8, .3, 28), '#6e7880', [0, 2.75, 0]); m(rb(.5, 2.4, .2), '#4a545c', [0, 1.4, -.78]); for (const d of [-1, 1]) { m(cap(.05, 2.3, 8), '#59636b', [d * .72, 1.4, -.3]); s(cap(.045, 1.2, 7), '#1c1f22', [d * 1.1, .06, -.6], [1.571, 0, d * .9]); } s(rb(.55, 1.5, .1, .04), '#2c4a50', [0, 1.35, -.64]); ob(1.5, .5, 2.5, 0, -.72);
  const pod = add(new T.Mesh(cyl(.82, .82, 2.35, 28, true), new T.MeshStandardMaterial({ color: '#8fd3dc', transparent: true, opacity: .16, roughness: .08, metalness: .2, side: T.DoubleSide, depthWrite: false }))); pod.geometry = new T.CylinderGeometry(.82, .82, 2.35, 28, 1, true, 1.15, 4); pod.position.set(4.2, 1.4, 3.4);
  const podLight = new T.PointLight('#7fe3ee', 7, 9, 1.8); podLight.position.set(4.2, 2.35, 3.5); add(podLight); const ring = add(new T.Mesh(new T.TorusGeometry(.66, .03, 8, 30), new T.MeshBasicMaterial({ color: '#a9f6ff' }))); ring.rotation.x = 1.571; ring.position.set(4.2, 2.58, 3.4);
  for (const [x, w] of [[7.2, 1.6], [9.4, 1.8]]) { base(x, 2.55); m(rb(w, .9, .7), '#59645f', [0, .45, 0]); m(rb(w - .1, .08, .5), '#3b4440', [0, .95, .05], [.35, 0, 0]); m(rb(w - .1, .75, .14), '#4a5450', [0, 1.45, -.22]); for (let i = 0; i < 9; i++)s(cyl(.02, .02, .03, 8), ['#a3342b', '#c9a53a', '#c7c3b2'][i % 3], [-w * .38 + i * w * .095, 1.0, .1]); ob(w, .75, 1.7); }
  const scr = tex(canvas(256, 128, (g) => { g.fillStyle = '#04120f'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#59e0b0'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 256; i += 4)g.lineTo(i, 70 + ((i / 4) % 16 == 7 ? -38 : (i / 4) % 16 == 8 ? 26 : 0)); g.stroke(); g.fillStyle = '#59e0b0'; g.font = '20px monospace'; g.fillText('CHAMBER 03  OPEN', 14, 26); g.fillText('AUDIO: LOCKED', 14, 116); }), false);
  board(new T.MeshBasicMaterial({ map: scr }), .9, .45, 9.2, 1.5, 2.42);
  base(10.9, 8.9); trolley(10.9, 9.6, 0); desk(8.2, 11.3, Math.PI); chair(8.2, 10.2, .4); drip(6.1, 4.4); locker(2.35, 9.2, Math.PI / 2); shelf(2.4, 6.6, Math.PI / 2);
  board(scrawl(["DON'T", 'SPEAK']), 2.4, 1.2, 9.2, 1.75, 11.985, Math.PI);
  // ---- 2. ward ----
  for (const x of [16, 19.4, 22.8, 26.2, 29.6]) { bed(x, 3.15, 0); locker(x + .85, 2.35, 0); }
  for (const x of [16, 19.4, 27.4]) { bed(x, 10.85, Math.PI); locker(x - .85, 11.65, Math.PI); } drip(20.5, 4.2); drip(27.2, 9.6); wheelchair(30.4, 10.6, -.6);
  for (const [x, z, c] of [[17.9, 3.1, '#7d9b93'], [24.6, 3.1, '#94a08a'], [17.8, 10.9, '#7d9b93']]) { cloth(c, 1.9, 1.75, x, 1.25, z, Math.PI / 2); base(x, z, 0); m(cyl(.012, .012, 2.1, 6), '#999', [0, 2.13, 0], [1.571, 0, 0]); }
  base(31.86, 6.9); m(rb(.1, 1, .6), '#a3261f', [.06, 1.35, 0]); m(rb(.04, .84, .46), '#2a0f0d', [.0, 1.35, 0]); board(sign('आग', 'FIRE AXE', { w: 256, h: 128, bg: '#a3261f' }), .6, .3, 31.97, 2.08, 6.9, -Math.PI / 2);
  board(scrawl(['THEY HEAR']), 3.2, 1.6, 14.02, 1.7, 9.6, Math.PI / 2);
  // ---- corridor ----
  wheelchair(9.2, 17.1, 1.2, true); trolley(15.4, 14.8, 0); trolley(27.6, 16.9, .1, true); bed(33.2, 14.65, Math.PI / 2, { bare: 1 }); chair(39.6, 17.4, 2.6, true); bench(20.5, 17.6, Math.PI, 4); drip(5, 14.6); corpse(42.6, 15.3, .7, '#6f7f7c'); base(24, 14.2); s(rb(1.2, .05, .4), '#7a705a', [1.6, .05, 1.2], [.1, .5, .06]);
  shards(24.2, 16.2, 1.25); shards(12.4, 16, 1.05); shards(37.2, 16.2, 1.2); shards(4, 22.6, 1.1); shards(17, 33.6, 1.3); shards(32, 35.6, 1.5);
  // ---- 3. medicine store ----
  shelf(36, 2.4, 0); shelf(39, 2.4, 0); shelf(42, 2.4, 0); shelf(45.6, 5, -Math.PI / 2); shelf(45.6, 8, -Math.PI / 2); shelf(38, 6.4, 0); shelf(41, 6.4, 0); trolley(34.5, 8, 0); desk(43.3, 11.3, Math.PI);
  // ---- 4. operation theatre ----
  base(14, 24); m(rb(.45, .7, .7), '#6b746f', [0, .35, 0]); m(rb(.75, .08, 2.1), '#8b948e', [0, .76, 0]); s(rb(.7, .08, 2, .035), '#28443f', [0, .84, 0]); ob(.8, 2.1, .9); m(cyl(.03, .03, .8, 8), '#8b948e', [0, 2.8, 0]); m(cyl(.55, .62, .14, 24), '#9aa39d', [0, 2.35, 0], [.25, 0, .1]); for (let i = 0; i < 6; i++)s(cyl(.12, .12, .02, 14), '#d9d6c4', [Math.cos(i * 1.047) * .34, 2.27 - Math.cos(i * 1.047) * .03, Math.sin(i * 1.047) * .34 + .02], [.25, 0, .1]);
  blood(14, 24.8, 1.6); trolley(15.5, 23, 0); trolley(9, 20.6, 1.571); shelf(19.6, 23, -Math.PI / 2); locker(8.4, 27.6, Math.PI); corpse(10.4, 26, 2.2, '#2f3b34'); drip(12.7, 25.4); almirah(16.6, 27.65, Math.PI, 1);
  // ---- 5. records ----
  for (const z of [22, 24.6]) { shelf(25, z, 0, 1); shelf(27.4, z, 0, 1); } shelf(22.35, 25.6, Math.PI / 2, 1); desk(33.6, 25.6, -Math.PI / 2); chair(32.4, 25.5, 1.4); almirah(35.65, 22.2, -Math.PI / 2, 1); locker(35.6, 27.4, -Math.PI / 2);
  base(30, 26.8); for (let i = 0; i < 24; i++)s(box(.21, .004, .29), '#cfc8b0', [R(-4, 3), .012 + i * .0006, R(-1.2, .9)], [0, R(0, 6), 0]);
  // ---- 6. washroom ----
  for (const z of [21.2, 23.2]) { base(45.2, z); s(rb(.4, .4, .55, .1), '#c4c4b6', [.2, .2, 0]); s(rb(.2, .4, .45, .04), '#c4c4b6', [.6, .6, 0]); ob(.9, .5, .7, .3); base(44.7, z + 1); s(rb(2.4, 1.9, .06), '#64776b', [.1, 1.1, 0]); ob(2.5, .1, 2, .1); }
  base(38.35, 24); for (const z of [-1.4, 0, 1.4]) { s(rb(.45, .16, .55, .06), '#c4c4b6', [0, .85, z]); m(cap(.015, .12, 6), '#9aa19a', [-.15, 1, z]); } ob(.5, 3.6, 1); board(new T.MeshStandardMaterial({ color: '#8fa3a3', roughness: .06, metalness: .95 }), 3.4, .9, 38.02, 1.65, 24, Math.PI / 2); almirah(39.2, 27.65, Math.PI, 1);
  // ---- 7. reception ----
  base(36, 33.4, 0); s(rb(5, 1.05, .7, .03), '#6b4a31', [0, .53, 0]); s(rb(5.2, .06, .9, .02), '#a39a84', [0, 1.08, 0]); ob(5.2, .85, 1.12); base(38.2, 31.7, 0); s(rb(.7, 1.05, 2.7, .03), '#6b4a31', [0, .53, 0]); s(rb(.9, .06, 2.9, .02), '#a39a84', [0, 1.08, 0]); ob(.85, 2.8, 1.12); base(35, 33.4); s(rb(.42, .34, .34, .04), '#c9c1a6', [0, 1.28, 0], [0, .4, 0]); s(cap(.02, .2, 6), '#7a1d18', [1.4, 1.15, .1], [0, 0, 1.571]);
  for (const [x, z] of [[8, 33], [8, 35.4], [8, 37.8], [14, 35.4], [14, 37.8], [30, 38.4]]) bench(x, z, 0, 5); bench(19.4, 31, .5, 4); trolley(27, 32.2, 1.2, true); wheelchair(20.2, 36.4, 2.4); wheelchair(41.5, 36, 1.8, true); corpse(29.6, 35.6, 1.1, '#5a3336'); corpse(4.2, 38.6, 2.4, '#7f9a98'); bed(44.6, 32.4, 0, { bare: 1 });
  for (const x of [12, 24, 34]) { base(x, 34.6); s(rb(.6, H, .6, .02), '#8d876e', [0, H / 2, 0]); s(rb(.62, 1.4, .62, .02), '#44685f', [0, .7, 0]); ob(.62, .62, 9); }
  board(sign('शांत रहें', 'KEEP SILENCE', { bg: '#e2d9bd', fg: '#8d1f1a' }), 1.6, .8, 12, 2, 34.93); board(sign('ज़िला सरकारी अस्पताल', 'DISTRICT GOVERNMENT HOSPITAL', { w: 1024, h: 200 }), 6, 1.15, 24, 2.55, 30.02);
  // boards above the doors
  for (const [a, b, x, z, r] of [['सामान्य वार्ड', 'GENERAL WARD', 23, 14.03, 0], ['दवा भंडार', 'MEDICINE STORE', 37, 14.03, 0], ['ऑपरेशन थिएटर', 'OPERATION THEATRE', 15, 17.97, Math.PI], ['अभिलेख कक्ष', 'RECORDS ROOM', 31, 17.97, Math.PI], ['शौचालय', 'TOILET', 43, 17.97, Math.PI], ['स्वागत कक्ष  ↓', 'RECEPTION', 4, 28.6, 0]]) { if (b == 'RECEPTION') board(sign(a, b), 1.5, .5, 2.03, 2.2, 21, Math.PI / 2); else board(sign(a, b), 1.7, .52, x, 2.68, z, r); }
  board(sign('शांत रहें', 'KEEP SILENCE', { bg: '#e2d9bd', fg: '#8d1f1a' }), 1.3, .65, 18.5, 1.8, 14.03);
  // windows with moonlight
  const winT = tex(canvas(128, 160, (g) => { const q = g.createLinearGradient(0, 0, 0, 160); q.addColorStop(0, '#6f94c4'); q.addColorStop(1, '#263a58'); g.fillStyle = q; g.fillRect(0, 0, 128, 160); g.strokeStyle = '#10161f'; g.lineWidth = 9; g.strokeRect(2, 2, 124, 156); g.lineWidth = 5; for (const x of [33, 64, 95]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 160); g.stroke(); } g.beginPath(); g.moveTo(0, 74); g.lineTo(128, 74); g.stroke(); g.fillStyle = '#0c1118'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(R(0, 128), R(90, 160), R(5, 15), R(3, 7), R(0, 3), 0, 7); g.fill(); } }), false), winM = new T.MeshBasicMaterial({ map: winT, color: '#b9c9e4' });
  const shaftM = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, opacity: .13, map: tex(canvas(64, 128, (g) => { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#a9c4f0'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 64, 128); }), false) }), poolM = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .2, map: tex(canvas(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 62); q.addColorStop(0, '#7f9fd0'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), false) });
  const win = (x, z, d) => { board(winM, 1.2, 1.4, x, 1.95, z, d > 0 ? 0 : Math.PI); const g = new T.PlaneGeometry(1.2, 3.1); const p = add(new T.Mesh(g, shaftM)); p.position.set(x, 1.15, z + d * 1.05); p.rotation.x = d > 0 ? -.82 : .82; const q = add(new T.Mesh(new T.PlaneGeometry(2, 2.6), poolM)); q.rotation.x = -1.571; q.position.set(x, .02, z + d * 2.1); };
  for (const x of [17.7, 21.1, 24.5, 27.9]) win(x, 2.03, 1); for (const x of [6, 11, 16.5, 31.5, 37, 42]) win(x, 39.97, -1);
  const moons = [], moon = (x, z, i) => { const l = new T.PointLight('#7ea2de', i, 13, 1.7); l.position.set(x, 2.3, z); add(l); l.userData.home = [x, 2.3, z, i]; moons.push(l); }; moon(22.5, 4.2, 9); moon(24, 37.6, 12);
  // one tube light still flickers in the corridor
  const tubeM = new T.MeshBasicMaterial({ color: '#e9ffe9' }), tube = add(new T.Mesh(cyl(.025, .025, 1.2, 8), tubeM)); tube.rotation.z = 1.571; tube.position.set(30, 3.08, 16); base(30, 16); m(rb(1.4, .06, .14), '#9aa19a', [0, 3.15, 0]); const tubeL = new T.PointLight('#d6ffd9', 9, 11, 1.8); tubeL.position.set(30, 2.8, 16); add(tubeL);
  // creepers
  const leafT = tex(canvas(64, 64, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 2); g.quadraticCurveTo(64, 26, 32, 62); g.quadraticCurveTo(0, 26, 32, 2); g.fill(); g.strokeStyle = '#999'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 6); g.lineTo(32, 60); g.stroke(); }), false), spots = [];
  for (const [x, z, dx, dz, n] of [[17, 2.1, 1, 0, 9], [23, 2.1, 1, 0, 9], [29, 2.1, 1, 0, 7], [6, 39.9, 1, 0, 10], [16, 39.9, 1, 0, 10], [32, 39.9, 1, 0, 10], [42, 39.9, 1, 0, 9], [2.1, 25, 0, 1, 9], [45.9, 34, 0, 1, 10], [8, 14.1, 1, 0, 6], [45.9, 16, 0, 1, 6]]) for (let i = 0; i < n; i++) { let u = R(-2.6, 2.6), y = H; const l = R(.6, 2.9), sw = R(0, 6); for (let k = 0; k < l; k += .075) { u += Math.sin(k * 3 + sw) * .02; spots.push([x + dx * (u + R(-.07, .07)) + (dx ? 0 : R(-.08, .08)), y - k, z + dz * (u + R(-.07, .07)) + (dz ? 0 : R(-.08, .08))]); } }
  const vines = new T.InstancedMesh(new T.PlaneGeometry(.13, .15), new T.MeshStandardMaterial({ map: leafT, alphaTest: .5, side: T.DoubleSide, roughness: .8 }), spots.length), d = new T.Object3D(), cc = new T.Color(); spots.forEach((p, i) => { d.position.set(...p); d.rotation.set(R(-.7, .7), R(0, 6.3), R(2.4, 3.9)); d.scale.setScalar(R(.7, 1.5)); d.updateMatrix(); vines.setMatrixAt(i, d.matrix); vines.setColorAt(i, cc.setHSL(R(.22, .31), R(.3, .5), R(.16, .34))); }); add(vines);
  // ---- 8. the yard: a long run from the gate to the ambulance ----
  {
    const g = new T.PlaneGeometry(12, 92), am = tex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#3d4146'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) stain(g, R(0, w), R(0, h), R(30, 110), Math.random() < .5 ? '20,22,25' : '86,92,98', R(.15, .45)); g.strokeStyle = 'rgba(10,11,12,.8)'; for (let i = 0; i < 9; i++) { let x = R(0, w), y = R(0, h); g.lineWidth = R(1, 3); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) g.lineTo(x += R(-40, 40), y += R(-40, 40)); g.stroke(); } })); am.repeat.set(3, 23);
    const f = add(new T.Mesh(g, new T.MeshStandardMaterial({ map: am, roughness: .72 }))); f.rotation.x = -1.571; f.position.set(24, 0, 88); f.receiveShadow = true;
    const bm = tex(canvas(512, 410, (g, w, h) => { g.fillStyle = '#6e6a60'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 26) for (let x = -(y / 26 % 2) * 30; x < w; x += 60) { const l = R(-14, 14); g.fillStyle = `rgb(${112 + l},${74 + l * .7},${58 + l * .6})`; g.fillRect(x + 2, y + 2, 56, 22); } for (let i = 0; i < 18; i++) stain(g, R(0, w), h - R(0, 200), R(40, 110), Math.random() < .5 ? '22,28,16' : '30,26,22', R(.3, .7)); }));
    const wp = [], wu = [], wn = []; for (const [x, n] of [[18, 1], [30, -1]]) for (let z = 42; z < 134; z += 4) { const q = n > 0 ? [[x, 0, z + 4], [x, 0, z], [x, 3.4, z], [x, 3.4, z + 4]] : [[x, 0, z], [x, 0, z + 4], [x, 3.4, z + 4], [x, 3.4, z]], u = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const k of [0, 1, 2, 0, 2, 3]) { wp.push(...q[k]); wu.push(...u[k]); wn.push(n, 0, 0); } }
    const yg = new T.BufferGeometry(); yg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); yg.setAttribute('uv', new T.Float32BufferAttribute(wu, 2)); yg.setAttribute('normal', new T.Float32BufferAttribute(wn, 3)); const yw = add(new T.Mesh(yg, new T.MeshStandardMaterial({ map: bm, roughness: .9, side: T.DoubleSide }))); yw.receiveShadow = true;
    for (const x of [17.9, 30.1]) for (let z = 44; z < 134; z += 4) { base(x, z); s(rb(.4, 3.7, .5, .03), '#565148', [0, 1.85, 0]); for (let k = 0; k < 3; k++) m(cap(.01, 3.9, 4), '#777', [0, 3.75 + k * .16, 2], [1.571, 0, 0]); }
    for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1; base(24 + e * R(16, 34), 40 + i * 3.8); const h = R(7, 20); s(box(R(8, 14), h, 7), '#1a222d', [0, h / 2, 0]); } base(24, 146); s(box(60, 12, 6), '#18202a', [0, 6, 0]);
    // moon and sky
    const sky = add(new T.Mesh(new T.SphereGeometry(55, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;void main(){vec3 d=normalize(v);float h=clamp(d.y,0.,1.);float m=distance(d,normalize(vec3(.35,.42,.85)));gl_FragColor=vec4(mix(vec3(.1,.15,.23),vec3(.012,.02,.045),smoothstep(0.,.6,h))+vec3(.85,.9,1.)*(smoothstep(.055,.05,m)+.22*exp(-m*7.)),1.);}' }))); sky.frustumCulled = false; sky.renderOrder = -5; out.sky = sky;
    for (const x of [20, 28]) { base(x, 42.2); s(box(4.4, 6.5, .35), '#8a836c', [0, 3.25, 0]); s(box(4.4, 1.7, .37), '#44685f', [0, .85, 0]); } base(24, 42.2); s(box(4, 3.8, .35), '#8a836c', [0, 4.6, 0]); board(sign('आपातकालीन', 'EMERGENCY', { w: 512, h: 130, bg: '#b3202a', glow: .5 }), 3.4, .85, 24, 3.5, 42.4);
    const wreck = (x, z, r, c) => { base(x, z, r); s(rb(1.75, .55, 4, .16), c, [0, .62, 0]); s(rb(1.55, .5, 2.1, .16), c, [0, 1.08, -.15]); s(rb(1.45, .36, 2.16, .08), '#0d1114', [0, 1.1, -.15]); s(rb(1.6, .3, 1.7, .08), '#0d1114', [0, 1.12, -.15]); for (const i of [-.85, .85]) for (const j of [-1.25, 1.25]) s(cyl(.33, .33, .2, 18), '#101113', [i, .33, j], [0, 0, 1.571]); for (const i of [-.6, .6]) { s(cyl(.11, .11, .04, 12), '#c9c3a8', [i, .68, 2], [1.571, 0, 0]); } ob(1.9, 4.1, 1.35); };
    const auto = (x, z, r) => { base(x, z, r); s(rb(1.25, .8, 2.3, .14), '#2f6b3c', [0, .62, 0], [0, 0, 1.5]); s(rb(1.15, .7, 1.7, .2), '#d6a91f', [-.72, .62, -.2], [0, 0, 1.5]); for (const [i, j] of [[.72, -.75], [.72, .95]]) s(cyl(.24, .24, .12, 14), '#111', [i, .62, j], [0, 0, 1.571]); ob(2, 2.4, 1.3); };
    const crate = (x, z, r = 0) => { base(x, z, r); s(rb(1.1, 1, .9, .02), '#6b5334', [0, .5, 0]); for (const y of [.12, .5, .88]) s(rb(1.14, .12, .94, .01), '#7d6340', [0, y, 0]); ob(1.15, .95, 1); };
    const bar = (z, x0, x1) => { const w = x1 - x0; base((x0 + x1) / 2, z); for (const i of [-w / 2 + .1, w / 2 - .1]) m(rb(.12, 1.25, .5, .02), '#8a5a1e', [i, .62, 0]); m(cyl(.15, .15, w, 14), '#77807f', [0, 1.13, 0], [0, 0, 1.571]); m(cyl(.09, .09, w, 10), '#c49a22', [0, .93, .12], [0, 0, 1.571]); obs.push({ x0, x1, z0: z - .2, z1: z + .2, h: 1.3, y0: .8, slide: true }); };
    auto(20, 48, .5); crate(28.6, 50.4, .3); crate(27.7, 51.6); bar(55, 18, 28.2); wreck(23.4, 63, 1.35, '#4a2320'); crate(18.9, 61.4); wreck(28.7, 70, .1, '#3b4a55'); crate(26.2, 71.8, .5); bar(78, 19.6, 30);
    base(21, 88, .12); s(rb(2.6, 2.7, 9, .2), '#8d6a2a', [0, 1.55, 0]); s(rb(2.64, .8, 7.6, .06), '#0d1114', [0, 2, .1]); s(rb(2.66, .18, 9.04, .04), '#7a2420', [0, 1.4, 0]); for (const i of [-1.25, 1.25]) for (const j of [-3, 2.8]) s(cyl(.48, .48, .3, 18), '#101113', [i, .48, j], [0, 0, 1.571]); ob(2.8, 9.1, 2.9); wreck(28.8, 86, .25, '#5a5a52'); crate(24.6, 97); crate(23.4, 97.3, .2); bar(103, 18, 28.6); auto(27.6, 110.5, 2.2); crate(20.4, 113, .4); crate(21.6, 113.3); wreck(19.3, 121, .2, '#3a3f45');
    shardsAt.push([24, 45, 1.2], [21, 74, 1.4], [26, 93, 1.3], [24, 107, 1.5]);
    for (const [x, z, c2] of [[21.6, 58.4, '#7f9a98'], [26.6, 82, '#5a3336'], [22.2, 106.4, '#6f7f7c'], [26, 117, '#2f3b34']]) corpse(x, z, R(0, 6), c2);
    // the ambulance that gets him out
    base(25.6, 127.6, .0); s(rb(2.1, 1.9, 3.6, .12), '#d9dcd8', [0, 1.45, -.5]); s(rb(2.05, 1.1, 1.6, .22), '#d9dcd8', [0, 1.02, 1.9]); s(rb(1.8, .6, .5, .08), '#0d1114', [0, 1.75, 1.35], [-.5, 0, 0]); s(rb(2.14, .22, 3.62, .03), '#b3202a', [0, 1.25, -.5]); m(rb(.95, 1.5, .05, .02), '#c6c9c6', [-.5, 1.35, -2.32]); s(rb(.9, 1.45, .1, .02), '#15181b', [.5, 1.35, -2.28]); for (const i of [-1, 1]) for (const j of [-1.5, 1.8]) s(cyl(.36, .36, .24, 18), '#101113', [i, .36, j], [0, 0, 1.571]); s(rb(1.2, .16, .3, .05), '#b3202a', [0, 2.48, .8]); ob(2.2, 5.2, 2.6, 0, .1); board(sign('एम्बुलेंस', 'AMBULANCE', { w: 256, h: 110, bg: '#b3202a' }), .8, .34, 25.1, 2.1, 125.18, Math.PI);
  }

  // doors
  const doorM = new T.MeshStandardMaterial({ color: '#59705f', roughness: .6 }), glassM = new T.MeshStandardMaterial({ color: '#8fb0b4', roughness: .15, metalness: .3 }), hM = new T.MeshStandardMaterial({ color: '#c2bda9', roughness: .35, metalness: .7 });
  for (let r = 0; r < IN; r++)for (let c = 0; c < cols; c++)if (at(c, r) == 'D') {
    const side = at(c - 1, r) != '#', x = c * S + 1, z = r * S + 1, g = new T.Group(); g.position.set(x, 0, z); if (side) g.rotation.y = Math.PI / 2; add(g);
    const leaves = [-1, 1].map(q => { const h = new T.Group(); h.position.set(q, 0, 0); const l = new T.Mesh(rb(.98, 2.2, .06, .012), doorM), w = new T.Mesh(rb(.3, .5, .07, .01), glassM), k = new T.Mesh(rb(.03, .22, .13, .01), hM); l.position.set(-q * .5, 1.11, 0); w.position.set(-q * .5, 1.6, 0); k.position.set(-q * .88, 1.05, 0); l.castShadow = l.receiveShadow = true; h.add(l, w, k); g.add(h); return h; });
    const o = side ? { x0: x - .08, x1: x + .08, z0: z - 1, z1: z + 1, h: 2.3 } : { x0: x - 1, x1: x + 1, z0: z - .08, z1: z + .08, h: 2.3 }; obs.push(o); doors.push({ x, z, side, leaves, o, open: 0, want: 0, dir: 1 });
  }
  { // main gate: rolling shutter
    const g = new T.Group(); g.position.set(24, 0, 41.2); const sh = new T.Mesh(box(4, 2.7, .06), new T.MeshStandardMaterial({ color: '#6f7a80', roughness: .45, metalness: .5, map: tex(canvas(256, 256, (q) => { for (let i = 0; i < 16; i++) { const a = q.createLinearGradient(0, i * 16, 0, i * 16 + 16); a.addColorStop(0, '#fff'); a.addColorStop(.7, '#999'); a.addColorStop(1, '#333'); q.fillStyle = a; q.fillRect(0, i * 16, 256, 16); } for (let i = 0; i < 14; i++) { q.fillStyle = `rgba(110,60,25,${R(.1, .45)})`; q.beginPath(); q.arc(R(0, 256), R(0, 256), R(8, 40), 0, 7); q.fill(); } }), false) })); sh.position.y = 1.35; sh.castShadow = true; g.add(sh); add(g);
    const o = { x0: 22, x1: 26, z0: 41.05, z1: 41.35, h: 2.7 }; obs.push(o); const ex = board(sign('निकास', 'EXIT', { w: 320, h: 150, bg: '#0f5a35', glow: 1.3 }), 1.1, .5, 24, 2.98, 39.96, Math.PI); const l = new T.PointLight('#4dffa0', 5, 8, 1.8); l.position.set(24, 2.6, 39); add(l);
    base(27.2, 39.9); m(rb(.4, .55, .14), '#8b2b22', [0, 1.35, 0]); s(cyl(.05, .05, .06, 14), '#d8c23a', [0, 1.4, -.09], [1.571, 0, 0]); gate = { x: 26.9, z: 39.4, sh, o, open: 0, want: 0, light: l, ex };
  }
  for (const q of shardsAt) shards(...q);
  // merge every static prop into two meshes
  for (const [l, mat] of [[soft, skinMat], [metal, metalMat]]) { const q = new T.Mesh(mergeGeometries(l), mat); q.castShadow = q.receiveShadow = true; add(q); }
  return { pod, podLight, ring, tubeL, tubeM, bloodMat, sky: out.sky, moons };
}
// good places for a wandering infected
export const FLOOR = { ward: [[21, 7], [25, 8], [29, 6.5], [17, 7]], corridor: [[7, 16], [14.5, 16.6], [21.5, 15.6], [29, 15.4], [35.4, 16.8], [40.5, 15.6], [45, 16.6]], store: [[40, 9.4], [36, 4.6], [43, 5]], ot: [[17.5, 24.5], [11.4, 22.6], [16.4, 21.2]], records: [[30, 22], [30, 26.6], [23.6, 27.2]], bath: [[41.5, 22], [41, 26]], passage: [[4, 26], [3.4, 31]], reception: [[10, 31.6], [16, 33.6], [22, 33], [28, 34], [32, 36.4], [42, 34], [17, 38.6], [35, 37], [11, 36.6]] };
