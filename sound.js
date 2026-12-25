// All sound is made in code with Web Audio
let A, out, noiseBuf, chaseG, heartT = 0, beatT = 0, beatN = 0, sirenN = null, vol = .8;
export const setVol = v => { vol = v; if (out) out.gain.value = v; };
export function startAudio() {
  if (A) { A.resume(); return; }
  try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const lim = A.createDynamicsCompressor(); lim.connect(A.destination); out = A.createGain(); out.gain.value = vol; out.connect(lim);
  noiseBuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
  chaseG = A.createGain(); chaseG.gain.value = 0; chaseG.connect(out);
  for (const f of [55, 58.3, 82.6]) { const o = A.createOscillator(), l = A.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f * 2; l.type = 'lowpass'; l.frequency.value = 520; const g = A.createGain(); g.gain.value = .07; o.connect(l).connect(g).connect(chaseG); o.start(); }
}
export const pauseAudio = p => A && (p ? A.suspend() : A.resume());
function chain(g, pan) { const p = A.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p).connect(out); }
function hiss(t, dur, f, q, g, pan, type = 'bandpass', f2) { const s = A.createBufferSource(), b = A.createBiquadFilter(), v = A.createGain(); s.buffer = noiseBuf; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur); b.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(b).connect(v); chain(v, pan); s.start(t, Math.random() * 1.5, dur + .05); }
function tone(t, dur, f, f2, g, pan, type = 'sine', dest) { const o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0004, t + dur); o.connect(v); dest ? v.connect(dest) : chain(v, pan); o.start(t); o.stop(t + dur + .05); }
function voice(t, dur, f0, g, pan, rough) { const o = A.createOscillator(), l = A.createOscillator(), lg = A.createGain(), v = A.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (1.1 + Math.random() * .3), t + dur * .3); o.frequency.linearRampToValueAtTime(f0 * .7, t + dur); l.frequency.value = rough; lg.gain.value = f0 * .35; l.connect(lg).connect(o.frequency); v.gain.setValueAtTime(.0004, t); v.gain.linearRampToValueAtTime(g, t + dur * .2); v.gain.exponentialRampToValueAtTime(.0004, t + dur); for (const [f, q] of [[480, 6], [1050, 8], [2300, 9]]) { const b = A.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * (.85 + Math.random() * .3); b.Q.value = q; o.connect(b).connect(v); } chain(v, pan); o.start(t); l.start(t); o.stop(t + dur + .1); l.stop(t + dur + .1); }
export function play(n, g = 1, pan = 0) {
  if (!A || A.state != 'running' || g < .015) return; const t = A.currentTime, r = Math.random;
  switch (n) {
    case 'step': hiss(t, .07, 420 + r() * 200, 1.2, .3 * g, pan); tone(t, .06, 95, 50, .22 * g, pan); break;
    case 'shuffle': hiss(t, .22, 900 + r() * 400, .8, .16 * g, pan); break;
    case 'glass': for (let i = 0; i < 7; i++) { hiss(t + i * .02 + r() * .03, .1, 3500 + r() * 4500, 9, .7 * g, pan); tone(t + i * .025, .12, 2600 + r() * 3000, 2000, .05 * g, pan, 'triangle'); } break;
    case 'swing': hiss(t, .2, 500, 1.6, .5 * g, pan, 'bandpass', 1900); break;
    case 'hit': hiss(t, .14, 700, .8, 1 * g, pan, 'lowpass', 160); tone(t, .13, 130, 45, .8 * g, pan); hiss(t + .02, .12, 1700, 2, .3 * g, pan); break;
    case 'shove': hiss(t, .1, 300, .8, .8 * g, pan, 'lowpass'); break;
    case 'shot': hiss(t, .32, 5200, .4, 1.6 * g, pan, 'lowpass', 220); tone(t, .2, 190, 38, 1.3 * g, pan); hiss(t + .09, .9, 800, .5, .22 * g, pan, 'lowpass', 180); break;
    case 'dry': hiss(t, .03, 3000, 4, .4 * g, pan); break;
    case 'reload': hiss(t, .05, 2200, 5, .6, 0); hiss(t + .45, .05, 1600, 5, .7, 0); hiss(t + .8, .06, 2600, 5, .8, 0); break;
    case 'click': hiss(t, .025, 3400, 5, .5 * g, pan); break;
    case 'pick': hiss(t, .08, 1300, 2, .4, 0); tone(t + .04, .16, 520, 640, .09, 0, 'triangle'); break;
    case 'door': { const o = A.createOscillator(), b = A.createBiquadFilter(), v = A.createGain(); o.type = 'sawtooth'; b.type = 'bandpass'; b.frequency.value = 1100; b.Q.value = 7; for (let i = 0; i <= 12; i++)o.frequency.linearRampToValueAtTime(90 + r() * 130, t + i * .07); v.gain.setValueAtTime(.28 * g, t); v.gain.exponentialRampToValueAtTime(.0004, t + .95); o.connect(b).connect(v); chain(v, pan); o.start(t); o.stop(t + 1); break; }
    case 'groan': voice(t, .9 + r() * .9, 68 + r() * 32, .75 * g, pan, 21 + r() * 14); break;
    case 'alert': voice(t, .75, 165 + r() * 50, 1.1 * g, pan, 47); hiss(t, .5, 1800, 1.5, .3 * g, pan); break;
    case 'die': voice(t, 1.1, 120, .8 * g, pan, 30); break;
    case 'hurt': voice(t, .28, 145, .5, 0, 5); hiss(t, .12, 500, .8, .7, 0, 'lowpass'); break;
    case 'heal': hiss(t, .5, 2600, 1.4, .25, 0); hiss(t + .5, .5, 2200, 1.4, .25, 0); break;
    case 'sting': for (const f of [233, 247, 349, 370, 523, 554])tone(t, 1.5, f * 2, f * 1.9, .15 * g, 0, 'sawtooth'); hiss(t, .6, 3000, .5, .9 * g, 0, 'lowpass', 150); tone(t, .9, 75, 30, 1.2 * g, 0); break;
    case 'thud': tone(t, .22, 90, 32, .9 * g, pan); hiss(t, .14, 300, .8, .5 * g, pan, 'lowpass'); break;
    case 'radio': for (let i = 0; i < 26; i++)hiss(t + i * .27, .26, 1200 + r() * 2400, 1.2, .08 + r() * .12, pan); for (let i = 0; i < 16; i++)voice(t + .8 + i * .36 + r() * .1, .24, 125 + r() * 45, .3, pan, 3); break;
    case 'crash': hiss(t, .5, 2600, .4, 1.7 * g, pan, 'lowpass', 140); tone(t, .3, 120, 30, 1.3 * g, pan); for (let i = 0; i < 6; i++) { tone(t + i * .03 + r() * .05, .25, 500 + r() * 1500, 300, .1 * g, pan, 'square'); hiss(t + .05 + i * .05, .14, 3500 + r() * 3500, 6, .35 * g, pan); } break;
    case 'bump': tone(t, .16, 110, 38, 1 * g, pan); hiss(t, .1, 500, .8, .7 * g, pan, 'lowpass', 120); break;
    case 'splat': tone(t, .14, 140, 40, .9 * g, pan); hiss(t, .18, 900, .7, .9 * g, pan, 'lowpass', 200); hiss(t + .04, .12, 2400, 2, .3 * g, pan); break;
    case 'wood': for (let i = 0; i < 5; i++) hiss(t + i * .025 + r() * .02, .07, 900 + r() * 1400, 3, .8 * g, pan); tone(t, .1, 160, 60, .5 * g, pan); break;
    case 'boom': hiss(t, 1.4, 1400, .4, 1.8 * g, pan, 'lowpass', 70); tone(t, .8, 80, 24, 1.6 * g, pan); break;
    case 'spark': for (let i = 0; i < 9; i++) hiss(t + i * .06 * r(), .04, 5000 + r() * 4000, 3, .4 * g, pan); break;
    case 'scream': voice(t, 1.7, 520, 1.5 * g, pan, 63); voice(t + .05, 1.6, 690, 1.1 * g, pan, 41); hiss(t, 1.6, 3200, 1.2, .8 * g, pan); break;
    case 'roar': voice(t, 1.5, 58, 1.9 * g, pan, 17); voice(t + .08, 1.3, 91, 1.2 * g, pan, 26); hiss(t, 1.1, 420, .7, .8 * g, pan, 'lowpass', 120); break;
    case 'spit': hiss(t, .22, 1100, 1.5, .8 * g, pan, 'bandpass', 380); tone(t, .15, 260, 90, .4 * g, pan); break;
    case 'sizzle': hiss(t, 1.1, 5200, .8, .3 * g, pan, 'highpass'); break;
    case 'bow': tone(t, .12, 210, 120, .35 * g, pan, 'triangle'); hiss(t, .18, 1500, 2, .35 * g, pan, 'bandpass', 3200); break;
    case 'stretch': for (let i = 0; i < 5; i++) hiss(t + i * .06, .05, 700 + i * 120, 8, .12 * g, pan); break;
    case 'boomgun': hiss(t, .5, 3600, .4, 2 * g, pan, 'lowpass', 130); tone(t, .3, 130, 28, 1.7 * g, pan); hiss(t + .42, .07, 1700, 4, .6 * g, pan); hiss(t + .58, .07, 1200, 4, .6 * g, pan); break;
    case 'crack': hiss(t, .5, 7000, .3, 2 * g, pan, 'lowpass', 260); tone(t, .22, 260, 40, 1.4 * g, pan); hiss(t + .12, 1.6, 900, .4, .35 * g, pan, 'lowpass', 160); break;
    case 'thunder': hiss(t, 3.2, 600, .3, 1.5 * g, pan, 'lowpass', 45); tone(t + .1, 2, 58, 24, 1.1 * g, pan); hiss(t + .5, 2.2, 300, .4, .9 * g, pan, 'lowpass', 40); break;
    case 'bell': for (const [f, k] of [[196, 1], [392, .6], [523, .5], [784, .35], [1046, .2]]) tone(t, 3.6 * (1 - k * .1), f, f * .995, .34 * k * g, pan); hiss(t, .05, 3000, 2, .5 * g, pan); break;
    case 'root': hiss(t, .35, 700, 1, 1 * g, pan, 'lowpass', 90); tone(t, .3, 75, 34, 1 * g, pan); break;
    case 'whip': hiss(t, .3, 400, 1.2, .9 * g, pan, 'bandpass', 2200); break;
    case 'lullaby': [392, 440, 392, 330, 294, 330, 262, 294].forEach((f, i) => { tone(t + i * .55, .75, f, f * .985, .1 * g, pan); tone(t + i * .55 + .02, .75, f * 1.012, f, .05 * g, pan); }); break;
    case 'craft': for (let i = 0; i < 6; i++) { hiss(t + i * .16, .06, 1800 + r() * 1500, 5, .6, 0); if (i % 2) tone(t + i * .16, .07, 620, 480, .18, 0, 'square'); } break;
    case 'film': for (let i = 0; i < 9; i++) voice(t + i * .42 + r() * .2, .32, [150, 220, 130, 260][i % 4] * (1 + r() * .2), .28 * g, pan, 4); [330, 311, 294, 277].forEach((f, i) => tone(t + i * 1, 1.1, f, f, .07 * g, pan, 'sawtooth')); break;
    case 'good': [392, 523, 659].forEach((f, i) => tone(t + i * .11, .5, f, f, .12, 0, 'triangle'));
  }
}
export function siren(on) { if (!A) return; if (on && !sirenN) { const o = A.createOscillator(), l = A.createOscillator(), lg = A.createGain(), v = A.createGain(), f = A.createBiquadFilter(); o.type = 'square'; o.frequency.value = 520; l.frequency.value = .33; lg.gain.value = 190; l.connect(lg).connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 900; v.gain.value = .11; o.connect(f).connect(v).connect(out); o.start(); l.start(); sirenN = [o, l]; } else if (!on && sirenN) { sirenN.forEach(o => o.stop()); sirenN = null; } }
// called every frame: near = how close an infected is (0..1), chase = how many are hunting (0..1)
export function mood(dt, near, chase) {
  if (!A || A.state != 'running') return; const t = A.currentTime;
  chaseG.gain.setTargetAtTime(chase > 0 ? .35 + chase * .65 : 0, t, chase > 0 ? .4 : 1.6);
  if (chase > 0 && (beatT -= dt) <= 0) { beatT = .3 - chase * .1; const k = beatN++ % 8; if ([0, 3, 4, 6].includes(k)) { tone(t, .2, 120, 38, .75, 0, 'sine', chaseG); } if (k % 2 == 0 || chase > .6) tone(t, .07, 330, 160, .16, 0, 'triangle', chaseG); if (k == 4) hiss(t, .1, 1500, .8, .25, 0); }
  // a very soft heartbeat is always there; it gets louder and faster as danger comes closer
  const h = Math.max(.2, near, chase); if ((heartT -= dt) <= 0) { heartT = 1.2 - h * .7; tone(t, .13, 78, 44, .6 * h, 0); tone(t, .07, 125, 70, .16 * h, 0); tone(t + .18, .14, 66, 38, .45 * h, 0); tone(t + .18, .07, 105, 60, .11 * h, 0); }
}
// ---------- ambulance: engine, tyres, a siren that will not switch off ----------
let car = null;
export function carSound(on) {
  if (!A) return; if (!on) { if (car) { car.all.forEach(o => { try { o.stop(); } catch { } }); car.out.disconnect(); car = null; } return; } if (car) return;
  const o = A.createGain(), all = [], osc = (type, f) => { const q = A.createOscillator(); q.type = type; q.frequency.value = f; q.start(); all.push(q); return q; }; o.connect(out);
  const lp = A.createBiquadFilter(), eg = A.createGain(), e1 = osc('sawtooth', 45), e2 = osc('square', 22), g2 = A.createGain(); g2.gain.value = .5; lp.type = 'lowpass'; lp.frequency.value = 300; eg.gain.value = .15; e1.connect(lp); e2.connect(g2).connect(lp); lp.connect(eg).connect(o);
  const n = A.createBufferSource(), nf = A.createBiquadFilter(), ng = A.createGain(); n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1900; nf.Q.value = 5; ng.gain.value = 0; n.connect(nf).connect(ng).connect(o); n.start(); all.push(n);
  const w = A.createBufferSource(), wf = A.createBiquadFilter(), wg = A.createGain(); w.buffer = noiseBuf; w.loop = true; wf.type = 'lowpass'; wf.frequency.value = 500; wg.gain.value = 0; w.connect(wf).connect(wg).connect(o); w.start(); all.push(w);
  const s = osc('triangle', 760), l = osc('sine', .42), lg = A.createGain(), sg = A.createGain(), sf = A.createBiquadFilter(); lg.gain.value = 260; l.connect(lg).connect(s.frequency); sf.type = 'bandpass'; sf.frequency.value = 1000; sg.gain.value = .05; s.connect(sf).connect(sg).connect(o); car = { out: o, all, e1, e2, lp, eg, ng, wg, sg };
}
export function carTune(rpm, load, skid, speed, sirenVol = .05) { if (!car) return; const t = A.currentTime, f = 34 + rpm * 74; car.e1.frequency.setTargetAtTime(f, t, .05); car.e2.frequency.setTargetAtTime(f / 2, t, .05); car.lp.frequency.setTargetAtTime(240 + rpm * 700 + load * 500, t, .08); car.eg.gain.setTargetAtTime(.1 + load * .08, t, .08); car.ng.gain.setTargetAtTime(skid * .22, t, .05); car.wg.gain.setTargetAtTime(Math.min(.16, speed * .006), t, .2); car.sg.gain.setTargetAtTime(sirenVol, t, .3); }
// ---------- steady sounds that chapters switch on: rain, chainsaw ----------
const loops = {};
export function loopSound(n, level) {
  if (!A) return; let l = loops[n]; if (!l) { if (!level) return; const g = A.createGain(), all = []; g.gain.value = 0; g.connect(out); const nz = (type, f, q, v) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), k = A.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; k.gain.value = v; s.connect(b).connect(k).connect(g); s.start(); all.push(s); }, os = (type, f, v) => { const o = A.createOscillator(), k = A.createGain(), b = A.createBiquadFilter(); o.type = type; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 1500; k.gain.value = v; o.connect(b).connect(k).connect(g); o.start(); all.push(o); return o; };
    if (n == 'rain') { nz('highpass', 2600, .4, .16); nz('bandpass', 900, .5, .12); } if (n == 'saw') { const a = os('sawtooth', 92, .3), b = os('square', 46, .2), m = A.createOscillator(), mg = A.createGain(); m.frequency.value = 27; mg.gain.value = 16; m.connect(mg); mg.connect(a.frequency); mg.connect(b.frequency); m.start(); all.push(m); nz('bandpass', 2400, 2, .1); } l = loops[n] = { g, all }; }
  l.g.gain.setTargetAtTime(level, A.currentTime, .12); if (!level) { const q = l; delete loops[n]; setTimeout(() => { q.all.forEach(s => { try { s.stop(); } catch { } }); q.g.disconnect(); }, 900); }
}
