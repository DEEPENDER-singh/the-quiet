// Hero and infected: real skinned models with motion clips, plus layers added in code.
// Body, outfit, hair and motion clips: Quaternius (CC0, public domain). Head gore, mask, clothes, gear and recolouring made for this game.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { piece, merged, metalMat, skinMat, makeAxe, makeBottle, rb, cyl, cap, sph, clamp, mix, ss } from './art.js';
const { sin, cos, max, min, abs, exp, PI } = Math, V3 = T.Vector3;
let H0, Z0, clips = {};
export async function loadChars(onStep) {
  const L = new GLTFLoader(), files = ['hero', 'zombie', 'moves1', 'moves2']; let n = 0; const got = await Promise.all(files.map(async f => { const d = (await import(`./model-${f}.js`)).default, b = Uint8Array.from(atob(d), c => c.charCodeAt(0)), g = await L.parseAsync(b.buffer, ''); onStep?.(++n / 4); return g; }));
  for (const g of got.slice(2)) for (const a of g.animations) clips[a.name] = a; [H0, Z0] = [got[0].scene, got[1].scene];
  const tl = new T.TextureLoader(), tx = (n, srgb) => tl.loadAsync(n + '.jpg').then(t => { t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; });
  const [rc, rn, ro, sc, sn, hc, ec, ha, zc] = await Promise.all([tx('ranger', 1), tx('ranger_n'), tx('ranger_orm'), tx('skin', 1), tx('skin_n'), tx('hand', 1), tx('eye', 1), tx('hair', 1), tx('zskin', 1)]);
  const S = o => new T.MeshStandardMaterial(o), cut = (m, code) => { m.side = T.DoubleSide; m.defines = { USE_UV: '' }; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`).replace('#include <map_fragment>', `vec2 q=vec2((vUv.x-.5)*2.,vUv.y*2.);${code}`); }; m.customProgramCacheKey = () => code; return m; };
  const weave = 'diffuseColor.rgb*=.92+.07*sin(q.x*900.)*sin(q.y*900.)+.12*ns(q*40.);';
  mats = {
    ranger: S({ map: rc, normalMap: rn, roughnessMap: ro, metalnessMap: ro, metalness: 1, roughness: 1.05, side: T.DoubleSide }), skin: S({ map: sc, normalMap: sn, roughness: .55 }), hand: S({ map: hc, roughness: .6 }), hair: S({ map: ha, color: '#241b17', roughness: .5, side: T.DoubleSide }), eyes: S({ map: ec, roughness: .15 }), brows: S({ color: '#120d0a', roughness: .8 }),
    mask: cut(S({ color: '#1b1e23', roughness: .9 }), `float top=1.685-abs(q.x)*.12;if(q.y>top||q.y<1.567)discard;${weave}diffuseColor.rgb*=1.+1.4*smoothstep(.006,.0,abs(q.y-top+.007));`), band: cut(S({ color: '#a3141f', roughness: .7 }), `if(q.y>1.772||q.y<1.737)discard;${weave}diffuseColor.rgb*=.75+.5*smoothstep(.004,.008,min(1.772-q.y,q.y-1.737));`)
  };
  zmats = { body: S({ map: zc, normalMap: sn, roughness: .5 }) };
  const torn = `float t1=ns(q*22.),t2=ns(q*70.+9.);`, dirt = `float bl=smoothstep(.62,.72,ns(q*7.+vec2(3.,8.))*.7+t2*.3);diffuseColor.rgb*=.62+.5*ns(q*9.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.012,.01),bl*.92);${weave}`;
  zmats.shirt = c => cut(S({ color: c, roughness: .95 }), `${torn}float a=abs(q.x);if(q.y<.86+(t1*.09+t2*.03)||a>.31+t1*.1+t2*.03||(a<.1&&q.y>1.455-.07*(1.-a*10.))||ns(q*11.+5.)>.83+t2*.07)discard;${dirt}`);
  zmats.pants = c => cut(S({ color: c, roughness: .95 }), `${torn}if(q.y<(q.x>0.?.16:.33)+t1*.1+t2*.03||(q.y<.8&&ns(q*10.+2.)>.86+t2*.06))discard;${dirt}`);
  zc2 = [['#93b3a8', '#7d9d95'], ['#cfcab8', '#3a4048'], ['#7a4a42', '#4b4a42'], ['#9a9fb0', '#55606e']].map(([a, b]) => [zmats.shirt(a), zmats.pants(b)]);
}
let mats, zmats, zc2; export const nLooks = 4;

// ---------- rig: one mixer, clips split by body part so layers can override each other ----------
const LEG = /^(pelvis|thigh|calf|foot|ball)/, LARM = /^(clavicle|upperarm|lowerarm|hand|index|middle|ring|pinky|thumb).*_l$/;
const part = n => LEG.test(n) ? 'leg' : LARM.test(n) ? 'larm' : 'top', cache = {};
function split(name) { return cache[name] ??= Object.fromEntries(['leg', 'top', 'larm'].map(p => [p, new T.AnimationClip(name + p, clips[name].duration, clips[name].tracks.filter(t => part(t.name.split('.')[0]) == p))])); }
const dur = n => clips[n].duration, up = new V3(0, 1, 0), qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), va = new V3(), vb = new V3();
class Rig {
  constructor(src) {
    this.root = new T.Group(); this.tilt = new T.Group(); this.root.add(this.tilt); this.m = clone(src); this.tilt.add(this.m); this.b = {}; this.mesh = {};
    this.m.traverse(o => { if (o.isBone) this.b[o.name] = o; if (o.isSkinnedMesh) { this.mesh[o.name] = o; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); this.m.updateMatrixWorld(true);
    this.mixer = new T.AnimationMixer(this.m); this.act = {}; this.loops = {}; this.shots = []; this.bent = new Map(); this.ph = Math.random();
  }
  a(name) { return this.act[name] ??= Object.fromEntries(Object.entries(split(name)).map(([p, c]) => { const a = this.mixer.clipAction(c); a.play(); a.paused = true; a.weight = 0; a._w = 0; return [p, a]; })); }
  // hang a rigid thing on a bone; pos is where it sits in the T-pose
  attach(bone, obj, x, y, z, rx = 0, ry = 0, rz = 0) { const g = new T.Group(), b = this.b[bone]; g.applyMatrix4(b.matrixWorld.clone().invert().multiply(new T.Matrix4().compose(new V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new V3(1, 1, 1)))); if (obj) g.add(obj); b.add(g); return g; }
  // same, but say where the thing's own up (y) and front (z) should point in the T-pose
  attachB(bone, obj, p, y, z) { const Y = new V3(...y), Zd = new V3(...z), m = new T.Matrix4().makeBasis(new V3().crossVectors(Y, Zd), Y, Zd).setPosition(...p), g = new T.Group(); g.applyMatrix4(this.b[bone].matrixWorld.clone().invert().multiply(m)); if (obj) g.add(obj); this.b[bone].add(g); return g; }
  // one-shot clip. parts: which body parts it drives; from/to in seconds; rate; fade in/out
  shot(name, { parts = ['leg', 'top', 'larm'], from = 0, to = dur(name), rate = 1, fi = .08, fo = .16, hold = false, tag = '' } = {}) { const s = { name, parts, t: from, from, to, rate, fi, fo, hold, tag, w: 0, age: 0 }; this.shots.push(s); return s; }
  stop(tag) { for (const s of this.shots) if (!tag || s.tag == tag) { s.hold = false; s.to = min(s.to, s.t); } }
  // loops: {clip: weight}, times are set by phase
  update(dt, loops, over = {}) {
    for (const n in this.act) for (const p in this.act[n]) this.act[n][p]._w = 0;
    let rem = { leg: 1, top: 1, larm: 1 };
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.age += dt; s.t = min(s.to, s.t + dt * s.rate); const end = s.t >= s.to && !s.hold; if (end) s.out = (s.out ?? 0) + dt; const w = ss(min(1, s.age / s.fi)) * (end ? 1 - ss(s.out / s.fo) : 1); if (end && s.out >= s.fo) { this.shots.splice(i, 1); }
      const a = this.a(s.name); for (const p of s.parts) { const k = w * rem[p]; if (k > a[p]._w) a[p].time = min(s.t, dur(s.name) - .001); a[p]._w += k; rem[p] -= k; }
    }
    for (const p in over) { const [n, w, t] = over[p], a = this.a(n)[p], k = w * rem[p]; a._w += k; a.time = t % dur(n); rem[p] -= k; }
    let tot = 0; for (const n in loops) tot += loops[n][0]; for (const n in loops) { const a = this.a(n), w = loops[n][0] / (tot || 1); for (const p in a) { if (a[p]._w < .001) a[p].time = loops[n][1] % dur(n); a[p]._w += w * rem[p]; } }
    for (const n in this.act) for (const p in this.act[n]) { const a = this.act[n][p]; a.enabled = a._w > .001; a.setEffectiveWeight(a._w); } for (const [q, v] of this.bent) q.quaternion.copy(v); this.bent.clear(); this.mixer.update(0); // the mixer skips bones that did not change, so undo last frame's bends first
  }
  // turn a bone in the character's own space, on top of the clip
  bend(name, x = 0, y = 0, z = 0) { const b = this.b[name]; if (!this.bent.has(b)) this.bent.set(b, b.quaternion.clone()); b.parent.getWorldQuaternion(qa); this.root.getWorldQuaternion(qb); qa.invert().multiply(qb); qc.setFromEuler(eu.set(x, y, z)); qc.premultiply(qa).multiply(qa.invert()); b.quaternion.premultiply(qc); b.updateWorldMatrix(false, true); }
}
const eu = new T.Euler(0, 0, 0, 'YXZ');

// ---------- cloth strips: simple rope physics, drawn as ribbons ----------
class Strip {
  constructor(scene, anchor, n, len, w0, w1, mat, side) { Object.assign(this, { anchor, n, seg: len / (n - 1), w0, w1, side }); this.p = Array.from({ length: n }, () => new V3()); this.o = Array.from({ length: n }, () => new V3()); const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); const uv = [], ix = []; for (let i = 0; i < n; i++) { uv.push(0, i / (n - 1), 1, i / (n - 1)); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } } g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; scene.add(this.mesh); this.fresh = true; }
  step(dt, body, floor = .02) {
    const a = this.anchor.getWorldPosition(va); if (this.fresh || a.distanceTo(this.p[0]) > 1.5) { this.fresh = false; this.p.forEach((q, i) => { q.copy(a); q.y -= i * this.seg; this.o[i].copy(q); }); }
    const t = performance.now() / 1000, k = min(dt, .033); this.p[0].copy(a);
    for (let i = 1; i < this.n; i++) { const q = this.p[i], o = this.o[i], vx = (q.x - o.x) * .955, vy = (q.y - o.y) * .955, vz = (q.z - o.z) * .955; o.copy(q); q.x += vx + sin(t * 2.3 + i) * .0004; q.y += vy - 7.5 * k * k; q.z += vz + cos(t * 1.9 + i * .7) * .0004; }
    for (let r = 0; r < 4; r++) for (let i = 1; i < this.n; i++) { const q = this.p[i], b = this.p[i - 1]; vb.copy(q).sub(b); const d = vb.length() || 1e-4, e = (d - this.seg) / d; if (i == 1) q.addScaledVector(vb, -e); else { q.addScaledVector(vb, -e * .5); b.addScaledVector(vb, e * .5); } if (q.y < floor) q.y = floor; for (const [c, rad] of body) { vb.copy(q).sub(c); vb.y *= .35; const l = vb.length(); if (l < rad) { q.x += vb.x / l * (rad - l); q.z += vb.z / l * (rad - l); } } }
    const sd = vb.copy(this.side).applyQuaternion(this.anchor.getWorldQuaternion(qa)), P = this.g.attributes.position; for (let i = 0; i < this.n; i++) { const w = mix(this.w0, this.w1, i / (this.n - 1)) / 2, q = this.p[i]; P.setXYZ(i * 2, q.x + sd.x * w, q.y + sd.y * w, q.z + sd.z * w); P.setXYZ(i * 2 + 1, q.x - sd.x * w, q.y - sd.y * w, q.z - sd.z * w); } P.needsUpdate = true; this.g.computeVertexNormals();
  }
}
const clothMat = (c, edge) => { const m = new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: .9 }); m.defines = { USE_UV: '' }; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `float e=min(vUv.x,1.-vUv.x);if(vUv.y>.93+.06*sin(vUv.x*37.)*sin(vUv.x*13.))discard;diffuseColor.rgb*=.85+.15*sin(vUv.x*160.)*sin(vUv.y*420.);${edge ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.27,.09),smoothstep(.11,.09,e)*smoothstep(.04,.06,e));' : ''}diffuseColor.rgb*=.55+.45*smoothstep(1.,.4,vUv.y);`); }; m.customProgramCacheKey = () => 'cloth' + !!edge; return m; };

// ---------- hero ----------
export function makeHero(scene) {
  const r = new Rig(H0); for (const k in r.mesh) if (mats[k]) r.mesh[k].material = mats[k];
  const hr = new T.Group(); r.attach('Head', merged([piece(sph(.05), '#1d1613', [0, 0, 0], [0, 0, 0], [1, .92, 1]), piece(cyl(.03, .03, .03), '#a3141f', [0, -.032, .022], [.9, 0, 0]), piece(cyl(.008, .008, .17, 6), '#8a8f96', [0, .0, 0], [0, 0, 1.25])]), 0, 1.815, -.085);
  // gear
  r.attach('spine_03', merged([piece(rb(.27, .3, .13, .05), '#24272c'), piece(rb(.2, .14, .06, .03), '#2e3238', [0, -.05, -.085]), piece(cap(.055, .22), '#5a1019', [0, .19, 0], [0, 0, 1.571]), piece(cyl(.058, .058, .02), '#4a3524', [.08, .19, 0], [0, 0, 1.571]), piece(cyl(.058, .058, .02), '#4a3524', [-.08, .19, 0], [0, 0, 1.571]), piece(rb(.04, .31, .14, .012), '#4a3524', [.075, 0, -.004]), piece(rb(.04, .31, .14, .012), '#4a3524', [-.075, 0, -.004])]), 0, 1.27, -.205);
  r.attach('thigh_r', merged([piece(rb(.05, .19, .1, .02), '#141619'), piece(cyl(.095, .095, .028, 16), '#141619', [.085, -.05, -.02])]), -.2, .78, -.01);
  r.attach('pelvis', merged([piece(rb(.08, .1, .05, .018), '#3a2a1e'), piece(rb(.082, .035, .056, .01), '#5b4330', [0, .035, 0]), piece(rb(.07, .09, .05, .018), '#3a2a1e', [-.03, 0, -.12], [0, .4, 0])]), .185, .98, .05, 0, 1.2, 0);
  r.axe = makeAxe(); r.attachB('hand_r', r.axe, [-.79, 1.43, -.03], [0, 0, 1], [-1, 0, 0]); r.axe.scale.setScalar(1.04);
  r.axeBack = makeAxe(); r.axeBack.rotation.y = 1.571; r.attach('spine_03', r.axeBack, .14, 1.02, -.33, 0, 0, .42);
  r.torch = merged([piece(cyl(.02, .02, .17), '#15171b', [0, 0, 0], [1.571, 0, 0]), piece(cyl(.034, .022, .05), '#2d3138', [0, 0, .105], [1.571, 0, 0])], metalMat); const lens = r.lens = new T.Mesh(new T.CircleGeometry(.031, 16), new T.MeshBasicMaterial({ color: '#fff3d0' })); lens.position.z = .132; r.torch.add(lens); r.attachB('hand_l', r.torch, [.79, 1.43, -.03], [0, 0, 1], [1, 0, 0]);
  r.gunHold = r.attachB('hand_r', null, [-.8, 1.43, -.03], [0, 0, 1], [-1, 0, 0]);
  r.gunHip = r.attach('thigh_r', null, -.21, .86, 0, PI / 2, 0, 0); r.bottle = makeBottle(); r.attach('hand_r', r.bottle, -.79, 1.43, -.03, PI / 2, 0, 0);
  // flowing cloth
  const red = clothMat('#8d111c'), dark = clothMat('#23262c', 1), sash = clothMat('#7a0f18', 1), X = new V3(1, 0, 0), Z = new V3(0, 0, 1), at = (b, x, y, z) => r.attach(b, null, x, y, z);
  r.cloth = [new Strip(scene, at('Head', .03, 1.752, -.12), 9, .5, .035, .05, red, X), new Strip(scene, at('Head', -.02, 1.752, -.125), 8, .38, .035, .045, red, X), new Strip(scene, at('pelvis', .0, 1.0, .125), 9, .56, .17, .2, sash, X), new Strip(scene, at('pelvis', 0, 1.0, -.165), 10, .68, .3, .36, dark, X), new Strip(scene, at('pelvis', .19, 1.0, -.03), 8, .46, .16, .19, dark, Z), new Strip(scene, at('pelvis', -.19, 1.0, -.03), 8, .46, .16, .19, dark, Z)];
  r.lean = 0; r.yv = 0; r.spd = 0; r.cr = 0; r.t = 0; r.tw = 0; r.torchW = 0; r.aimW = 0; r.combat = 0; r.legYaw = 0; r.pitch = 0; r.trail = makeTrail(scene); r.dispose = () => { for (const c of r.cloth) { scene.remove(c.mesh); c.g.dispose(); } scene.remove(r.trail.mesh); }; return r;
}
// o: speed, mvAng (movement direction relative to facing), crouch, aim, pitch, weapon, torch, combat, swing, turn, grabbed
export function animHero(r, o, dt) {
  const k = (a, b, s) => mix(a, b, 1 - exp(-dt * s)); r.t += dt; r.spd = k(r.spd, o.speed, 9); r.cr = k(r.cr, o.crouch ? 1 : 0, 10); r.torchW = k(r.torchW, o.torch && o.aim < .5 && !o.busy && o.speed < 4.2 ? 1 : 0, 9); r.aimW = k(r.aimW, o.aim, 14); r.combat = k(r.combat, o.combat ? 1 : 0, 5); r.pitch = k(r.pitch, o.pitch, 14);
  const v = r.spd, back = abs(o.mvAng) > 1.9 ? -1 : 1, idle = clamp(1 - v / .7), wk = clamp(v / .7) * clamp((2.7 - v) / 1.1), sp = clamp((v - 3.7) / 1.2), jg = max(0, 1 - idle - wk - sp);
  // stride phase: walk, jog and sprint stay in step with each other
  const rate = wk * v / 1.55 + jg * max(.95, v * .37) + sp * max(1.3, v * .3); r.ph += dt * back * rate / max(.01, wk + jg + sp) * (v > .1 ? 1 : 0); r.ph = (r.ph % 1 + 1) % 1; r.cph = ((r.cph ?? 0) + dt * back * (v / 1.5)) % 1; if (r.cph < 0) r.cph++;
  const c = r.cr, s = 1 - c, L = {}, put = (n, w, t) => { if (w > .003) L[n] = [w, t]; };
  put('Idle_Loop', s * idle * (1 - r.combat), r.t); put('Sword_Idle', s * idle * r.combat, r.t); put('Walk_Loop', s * wk, r.ph * dur('Walk_Loop')); put('Jog_Fwd_Loop', s * jg, r.ph * dur('Jog_Fwd_Loop')); put('Sprint_Loop', s * sp, r.ph * dur('Sprint_Loop')); put('Crouch_Idle_Loop', c * idle, r.t); put('Crouch_Fwd_Loop', c * (1 - idle), r.cph * dur('Crouch_Fwd_Loop'));
  const over = {}; if (r.torchW > .01) over.larm = ['Idle_Torch_Loop', r.torchW * .92, r.t]; if (r.aimW > .01) { over.top = ['Pistol_Aim_Neutral', r.aimW, 0]; over.larm = ['Pistol_Aim_Neutral', r.aimW, 0]; }
  r.update(dt, L, over);
  // legs follow the movement direction while the chest keeps facing the target
  let want = o.lockLegs ? (back < 0 ? o.mvAng - Math.sign(o.mvAng) * PI : o.mvAng) * clamp(v) : 0; r.legYaw = k(r.legYaw, want, 9); r.m.updateMatrixWorld(true);
  if (abs(r.legYaw) > .01) { r.bend('pelvis', 0, r.legYaw, 0); r.bend('spine_01', 0, -r.legYaw * .6, 0); r.bend('spine_02', 0, -r.legYaw * .4, 0); }
  r.yv = k(r.yv, o.turn, 7); const ln = clamp(r.yv * v * .012, -.2, .2); r.tilt.rotation.z = -ln; if (!o.busy) { r.bend('spine_01', ln ? abs(ln) * .3 : 0, 0, 0); }
  if (r.aimW > .02) { r.bend('spine_02', -r.pitch * .5 * r.aimW, 0, 0); r.bend('spine_03', -r.pitch * .5 * r.aimW, 0, 0); } else if (!o.busy) r.bend('Head', -r.pitch * .5 * s - .1, clamp(o.look || 0, -.7, .7), 0);
  if (o.grabbed) { const j = sin(r.t * 23) * .09; r.bend('spine_01', -.22 + j, j, 0); r.bend('Head', -.35, .5 + j, 0); }
}
export function clothHero(r, dt) { r.root.updateMatrixWorld(true); const w = n => r.b[n].getWorldPosition(new V3()), th = ['thigh_l', 'thigh_r', 'calf_l', 'calf_r'].map(w), md = (a, b, t) => a.clone().lerp(b, t), body = [[md(th[0], th[2], .45), .125], [md(th[1], th[3], .45), .125], [w('pelvis'), .15], [w('spine_03').add(new V3(0, .05, 0)), .17], [th[2], .09], [th[3], .09]]; for (const c of r.cloth) { c.step(dt, body); c.mesh.visible = r.root.visible; } }
function makeTrail(scene) { const n = 16, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); const uv = [], ix = []; for (let i = 0; i < n; i++) { uv.push(i / (n - 1), 0, i / (n - 1), 1); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } } g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { o: { value: 0 }, c: { value: new T.Color('#ffd9b0') } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float o;uniform vec3 c;void main(){float a=(1.-u.x)*(1.-u.x)*smoothstep(0.,.75,u.y)*o;gl_FragColor=vec4(c,a*.55);}' })); m.frustumCulled = false; scene.add(m); return { mesh: m, h: [], n }; }
export function trail(r, on, dt, c) { const t = r.trail, A = r.axe.localToWorld(new V3(0, .12, .02)), B = r.axe.localToWorld(new V3(0, .52, .17)); if (!on && t.mesh.material.uniforms.o.value < .02) { t.h.length = 0; t.mesh.visible = false; return; } t.mesh.visible = true; t.h.unshift([A, B]); if (t.h.length > t.n) t.h.pop(); const P = t.mesh.geometry.attributes.position; for (let i = 0; i < t.n; i++) { const [a, b] = t.h[min(i, t.h.length - 1)]; P.setXYZ(i * 2, a.x, a.y, a.z); P.setXYZ(i * 2 + 1, b.x, b.y, b.z); } P.needsUpdate = true; const o = t.mesh.material.uniforms; if (c) o.c.value.set(c); o.o.value = mix(o.o.value, on ? 1 : 0, 1 - exp(-dt * (on ? 40 : 14))); }

// ---------- infected ----------
const W = '#4a1210', D = '#120404', SK = '#77796a', HAIR = ['#1c1713', null, '#241d17', '#4d4840'], heads = [];
function gore(i) {
  if (heads[i]) return heads[i]; const l = [];
  // empty sockets, open mouth with teeth, swollen ears that turned into hearing organs
  for (const x of [.031, -.031]) l.push(piece(sph(.024, 12), W, [x, .099, .081], [0, 0, 0], [1.1, .85, .55]), piece(sph(.0185, 12), '#050202', [x, .099, .089], [0, 0, 0], [1.1, .85, .5]), piece(cap(.0035, .045, 5), D, [x * 1.05, .058, .092], [-.1, 0, x * 2]));
  l.push(piece(sph(.027, 14), D, [0, .022, .086], [.2, 0, 0], [1, 1.35, .55]), piece(sph(.019, 12), '#2b0807', [0, .018, .094], [.2, 0, 0], [1, 1.4, .42])); for (const x of [-.018, -.009, 0, .009, .018]) l.push(piece(new T.ConeGeometry(.0044, .016, 5), '#b3a57e', [x, .05 - abs(x) * .2, .097 - abs(x) * .35], [PI + .1, 0, 0]), piece(new T.ConeGeometry(.0042, .014, 5), '#b3a57e', [x, .008 + abs(x) * .3, .094 - abs(x) * .4], [.1, 0, 0]));
  for (const d of [1, -1]) { l.push(piece(sph(.026, 14), SK, [d * .08, .088, -.014], [0, d * .7, d * -.3], [.45, 1.75, 1.15]), piece(sph(.0195, 12), W, [d * .086, .088, -.006], [0, d * .7, d * -.3], [.45, 1.8, 1.1])); for (let k = 0; k < 3; k++) l.push(piece(cap(.0035, .05, 5), W, [d * (.074 - k * .004), .05 + k * .035, .02 + k * .008], [.5 - k * .7, 0, d * .5])); }
  if (HAIR[i]) for (let k = 0; k < 22; k++) { const a = PI * (.96 + (k % 11) / 10 * 1.08), lo = k > 10, x = cos(a) * .073, z = sin(a) * .088 - .012, h = .05 + (k * 7 % 5) * .017; l.push(piece(cap(.0065, h, 4), HAIR[i], [x * (lo ? 1.02 : .82), (lo ? .1 : .165) - h * .2, z * (lo ? 1.02 : .85)], [z * 3 * (lo ? .3 : 1), 0, x * (lo ? 1.2 : 6)], [1.5, 1, .8])); } else l.push(piece(sph(.03, 10), W, [.03, .19, 0], [0, 0, 0], [1.3, .35, 1.2]));
  return heads[i] = l;
}
const headGeo = {};
export function makeInfected(i) {
  const r = new Rig(Z0), [sh, pn] = zc2[i]; r.mesh.body.material = zmats.body; r.mesh.shirt.material = sh; r.mesh.pants.material = pn;
  const h = headGeo[i] ??= merged(gore(i)).geometry, m = new T.Mesh(h, skinMat); m.castShadow = true; r.attach('Head', m, 0, 1.6, -.017); r.look = i; r.tw = Math.random() * .5 - .25; r.spd = 0; r.t = Math.random() * 9; r.cW = 0; r.grab = 0; r.bite = 0; r.fast = 0; return r;
}
// o: speed, crawl, fast, hunt, grab (0..1), bite (0..1), lunge
export function animInfected(r, o, dt) {
  const k = (a, b, s) => mix(a, b, 1 - exp(-dt * s)); r.t += dt; r.spd = k(r.spd, o.speed, 7); r.cW = k(r.cW, o.crawl ? 1 : 0, 6); r.grab = k(r.grab, o.grab || 0, 13); r.fast = k(r.fast, o.fast ? 1 : 0, 8); r.bite = o.bite || 0;
  const v = r.spd, w = clamp(v / .45), L = {}, put = (n, q, t) => { if (q > .003) L[n] = [q, t]; }; r.ph = (r.ph + dt * (r.fast > .5 ? max(1.25, v * .31) : v / 1.32)) % 1; r.cph = ((r.cph ?? Math.random()) + dt * (v * .75 + .06)) % 1;
  const s = 1 - r.cW, g = 1 - r.grab; put('Zombie_Idle_Loop', s * (1 - w) * g, r.t); put('Zombie_Walk_Fwd_Loop', s * w * (1 - r.fast) * g, r.ph * dur('Zombie_Walk_Fwd_Loop')); put('Sprint_Loop', s * w * r.fast * g, r.ph * dur('Sprint_Loop')); put('Swim_Fwd_Loop', r.cW, r.cph * dur('Swim_Fwd_Loop')); put('Push_Loop', s * r.grab, r.t * 1.6);
  r.update(dt, L); r.m.position.y = r.cW * .14 + (r.lift || 0); r.m.updateMatrixWorld(true);
  const n = r.t + r.tw * 40, tw = sin(n * 7.3) * sin(n * 1.7) > .82 ? .28 : 0;
  if (!o.dead) { if (r.cW < .5) r.bend('spine_02', r.fast * .2, r.tw * .6 + sin(n * .9) * .05, r.tw * .5); r.bend('Head', (o.hunt ? -.45 : .1) - r.cW * .5 + r.bite * .5, r.tw + tw + (o.hunt ? sin(n * 4) * .1 : 0), r.tw * 1.2 + tw); if (r.bite > .01) { r.bend('spine_03', r.bite * .14, 0, 0); } }
  // running infected reach forward for you
  if (r.fast > .1 && r.grab < .5 && !r.shots.length) for (const d of ['l', 'r']) { r.bend('upperarm_' + d, -.95 * r.fast + sin(n * 9 + (d == 'l' ? 0 : 2)) * .2, 0, 0); r.bend('lowerarm_' + d, .45 * r.fast, 0, 0); }
}
export { dur };
// ---------- special infected ----------
const tintBody = (r, c, o = {}) => { const m = r.mesh.body.material.clone(); m.color.set(c); Object.assign(m, o); r.mesh.body.material = m; return m; };
export function makeSpecial(type) {
  const r = makeInfected(type == 'brute' ? 2 : type == 'riot' ? 1 : type == 'screamer' ? 1 : 0); r.kind = type; const at = (b, l, x, y, z) => { const m = merged(l); m.castShadow = true; return r.attach(b, m, x, y, z); };
  if (type == 'brute') { tintBody(r, '#c9a79a'); r.root.userData.k = 1.42; for (const d of ['l', 'r']) { r.b['clavicle_' + d].scale.setScalar(1.24); r.b['calf_' + d].scale.set(1.15, 1.15, 1.15); } r.b.Head.scale.setScalar(.86); const l = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, q = .06 + (i % 5) * .035; l.push(piece(sph(.045 + (i % 4) * .016, 10), i % 3 ? '#6a2a24' : '#8d6a5c', [cos(a) * q, (i % 7) * .055 - .12, sin(a) * q * .5], [0, 0, 0], [1, .85, .8])); } at('spine_03', l, .05, 1.42, -.16); at('spine_03', l.slice(0, 9), .22, 1.5, -.02); at('lowerarm_r', [0, 1, 2, 3, 4].map(i => piece(new T.ConeGeometry(.03, .16, 6), '#c2b594', [-i * .045, .06, .02 * (i % 2)], [.3, 0, .3])), -.5, 1.47, -.06); }
  if (type == 'riot') { tintBody(r, '#c8d0cc'); at('spine_03', [piece(rb(.4, .36, .3, .08), '#171b22', [0, 0, 0]), piece(rb(.26, .09, .02, .01), '#c9ced2', [0, .06, .155]), ...[-.1, 0, .1].map(x => piece(rb(.08, .11, .05, .015), '#242a33', [x, -.1, .16])), piece(rb(.1, .06, .32, .02), '#242a33', [.15, .18, 0]), piece(rb(.1, .06, .32, .02), '#242a33', [-.15, .18, 0])], 0, 1.3, -.005); at('Head', [piece(new T.SphereGeometry(.135, 20, 10, 0, 6.3, 0, 1.65), '#1c222b', [0, .1, -.005], [-.12, 0, 0], [1, 1.02, 1.1]), piece(rb(.27, .03, .05, .01), '#0f1318', [0, .1, .13])], 0, 1.6, -.017); for (const d of ['l', 'r']) at('calf_' + d, [piece(rb(.12, .26, .06, .03), '#171b22')], d == 'l' ? .114 : -.114, .33, .04); }
  if (type == 'screamer') { tintBody(r, '#e6ddd2'); r.petals = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, p = new T.Group(), m = merged([piece(sph(.075, 12), '#8d5f58', [0, .085, 0], [0, 0, 0], [.75, 1.35, .22]), piece(sph(.06, 10), '#4a1210', [0, .085, .012], [0, 0, 0], [.7, 1.4, .16]), ...[0, 1, 2].map(k => piece(new T.ConeGeometry(.006, .03, 5), '#cbbd95', [(k - 1) * .03, .05 + (k % 2) * .05, .03], [1.2, 0, 0]))]); m.rotation.x = -.15; p.add(m); const g = r.attach('Head', p, 0, 1.69, .05); p.userData.a = a; r.petals.push(p); } r.open = 0; for (const d of ['l', 'r']) r.b['lowerarm_' + d].scale.setScalar(1.12); }
  if (type == 'spitter') { tintBody(r, '#b9c98a'); r.sac = merged([piece(sph(.095, 14), '#8fa03a', [0, 0, 0], [0, 0, 0], [1, .85, .9]), piece(sph(.05, 10), '#c9d85a', [.03, .01, .06]), piece(sph(.04, 10), '#c9d85a', [-.035, -.02, .06])]); r.attach('neck_01', r.sac, 0, 1.5, .06); }
  return r;
}
export function animSpecial(r, dt, open = 0) { if (r.petals) { r.open = mix(r.open, open, 1 - exp(-dt * 9)); for (const p of r.petals) { const a = p.userData.a, o = .25 + r.open * 1.15 + sin(r.t * 3 + a) * .05; p.rotation.set(0, 0, 0); p.rotation.order = 'ZXY'; p.rotation.z = a; p.rotation.x = o; } } if (r.sac) r.sac.scale.setScalar(1 + open * .8 + sin(r.t * 4) * .06); }
// the tall one: every limb pulled long, bark for skin, no face to speak of
export function makeTall() {
  const r = makeInfected(1); r.mesh.shirt.visible = r.mesh.pants.visible = false; tintBody(r, '#c2ad8a', { roughness: .9 }); const L = (n, k) => { for (const d of ['l', 'r']) r.b[n + '_' + d].position.multiplyScalar(k); }; L('calf', 1.95); L('foot', 2); L('lowerarm', 2.05); L('hand', 2.2); for (const d of ['l', 'r']) { r.b['hand_' + d].scale.setScalar(1.5); r.b['foot_' + d].scale.setScalar(1.25); for (const f of ['index', 'middle', 'ring', 'pinky']) r.b[f + '_02_' + d].position.multiplyScalar(2), r.b[f + '_03_' + d].position.multiplyScalar(2.2); } for (const n of ['spine_02', 'spine_03', 'neck_01', 'Head']) r.b[n].position.multiplyScalar(n == 'neck_01' ? 1.5 : 1.28); r.m.position.y = 0; r.lift = .82; r.root.userData.k = 1.42;
  const l = []; for (let i = 0; i < 16; i++) { const a = i * 2.4; l.push(piece(cap(.012, .14 + (i % 4) * .07, 5), i % 2 ? '#3f3324' : '#5a4a34', [cos(a) * .08, .12 + (i % 5) * .05, sin(a) * .06 - .04], [sin(a) * .7 - .4, 0, -cos(a) * .7])); } r.attach('spine_03', merged(l), 0, 1.36, -.1); r.attach('Head', merged([piece(sph(.04, 14), '#050302', [0, .015, .075], [.1, 0, 0], [1, 2.1, .6]), ...[-.02, 0, .02].map(x => piece(new T.ConeGeometry(.005, .035, 5), '#cbbd95', [x, .085, .09], [PI, 0, 0])), ...[-1, 1].map(d => piece(cap(.01, .2, 5), '#3f3324', [d * .06, .24, -.02], [0, 0, -d * .5]))]), 0, 1.6, -.017); return r;
}
// ---------- people who are still alive ----------
let WM = null; export async function loadWoman() { if (WM) return; const d = (await import('./model-woman.js')).default, g = await new GLTFLoader().parseAsync(Uint8Array.from(atob(d), c => c.charCodeAt(0)).buffer, ''), tl = new T.TextureLoader(), t = n => tl.loadAsync(n + '.jpg').then(t => { t.flipY = false; t.colorSpace = T.SRGBColorSpace; return t; }); const [a, b] = await Promise.all([t('wskin'), t('whand')]); WM = { s: g.scene, skin: new T.MeshStandardMaterial({ map: a, roughness: .55 }), hand: new T.MeshStandardMaterial({ map: b, roughness: .6 }) }; }
export function makePerson(kind) {
  const w = kind == 'woman', r = new Rig(w ? WM.s : H0); for (const k in r.mesh) if (mats[k]) r.mesh[k].material = mats[k]; const cloth = mats.ranger.clone(); cloth.color.set({ woman: '#a9c0b4', old: '#d8c9a4', guard: '#93a4c4' }[kind]); r.mesh.ranger.material = cloth; if (w) { r.mesh.skin.material = WM.skin; r.mesh.hand.material = WM.hand; } else { r.mesh.mask.visible = false; r.mesh.band.visible = kind == 'guard'; const h = mats.hair.clone(); h.color.set(kind == 'old' ? '#9a958c' : '#1a1411'); r.mesh.hair.material = h; } r.spd = 0; r.t = Math.random() * 5; return r;
}
export function animPerson(r, dt, loop = 'Idle_Loop', yaw = 0) { r.t += dt; r.update(dt, { [loop]: [1, r.t] }); r.m.updateMatrixWorld(true); if (yaw) r.bend('Head', 0, yaw, 0); }
