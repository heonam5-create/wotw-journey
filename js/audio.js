// 사운드 매니저 — WebAudio 효과음 + 크로스페이드 배경음
const SFX = ['flip', 'draw', 'deal', 'place', 'shuffle', 'reveal', 'turn', 'victory', 'heal', 'relic', 'potion', 'hitlight', 'hover', 'click',
  'invalid', 'square', 'select', 'burn', 'shine', 'chips', 'slide', 'sword1', 'sword2', 'grunt', 'shield', 'shield2', 'magic',
  'clash', 'bell', 'plate', 'step1', 'step2',
  'run', 'error', 'confirm', 'pluck',
  'win2', 'lose2', 'achieve', 'crunchbig',
  'unscrew',
  'cannon', 'bigboom', 'collapse', 'clang', 'bigpunch', 'landing', 'thud', 'ray',
  'phit1', 'phit2', 'phit3', 'mhit', 'mdie', 'laser'];
const BGM = { menu: 'assets/bgm/menu.mp3', road1: 'assets/bgm/road1.mp3', road2: 'assets/bgm/road2.mp3', battle: 'assets/bgm/battle.mp3' };

let ctx = null, master = null, sfxGain = null;
let aA = null, aB = null, amb = null, cur = null, wantTrack = null, curName = null, roadFlip = 0;
const buffers = {};
const prefs = Object.assign({ sfx: .8, bgm: .45, mute: false, track: 'auto' }, JSON.parse(localStorage.getItem('wotw-audio') || '{}'));
export const TRACKS = [['auto', '장면에 맞게 자동'], ['menu', '어둠의 동굴'], ['road1', '피난길'], ['road2', '폐허의 밤'], ['battle', '결전'], ['off', '음악 끄기']];
const save = () => localStorage.setItem('wotw-audio', JSON.stringify(prefs));
let lastPlay = {};

let primed = false;
// 모바일은 "사용자가 누른 순간"에만 소리를 허락합니다 → 첫 터치 때 모든 오디오 요소를 깨워둡니다.
function prime() {
  if (primed) return; primed = true;
  if (!aA) { aA = mk(); aB = mk(); }
  for (const a of [aA, aB]) { try { a.muted = true; const pr = a.play(); if (pr) pr.then(() => { if (a !== cur && a !== amb) a.pause(); a.muted = false; if (a === amb && amb.volume === 0) amb.pause(); }).catch(() => { a.muted = false; }); } catch (e) { a.muted = false; } }
}
export const isUnlocked = () => primed;
export function unlock() {
  prime();
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.connect(master);
    applyVol();
    for (const n of SFX) load(n);
  } catch (e) { console.warn(e); }
  if (wantTrack && !cur) playBgm(wantTrack);
}
async function load(n) {
  try {
    const r = await fetch(`assets/sfx/${n}.mp3`);
    const ab = await r.arrayBuffer();
    buffers[n] = await new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej));
  } catch (e) { /* 무시 */ }
}
function applyVol() {
  if (sfxGain) sfxGain.gain.value = prefs.mute ? 0 : prefs.sfx;
  for (const a of [aA, aB]) if (a) a.volume = prefs.mute ? 0 : (a === cur ? prefs.bgm : a.volume);
}
// 효과음: 약간의 음정 흔들림으로 반복감 감소 (타격감)
export function sfx(name, { vol = 1, rate = 1, jitter = 0.06, delay = 0 } = {}) {
  if (!ctx || !buffers[name] || prefs.mute) return;
  const now = performance.now();
  if (lastPlay[name] && now - lastPlay[name] < 40) return;
  lastPlay[name] = now;
  const src = ctx.createBufferSource();
  src.buffer = buffers[name];
  src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(g); g.connect(sfxGain);
  src.start(ctx.currentTime + delay / 1000);
}

function mk() { const a = new Audio(); a.loop = true; a.preload = 'auto'; a.volume = 0; a.setAttribute('playsinline', ''); return a; }
let lastScene = 'menu';
export function playBgm(name) {
  lastScene = name;
  if (prefs.track === 'off') { stopBgm(); return; }
  if (prefs.track && prefs.track !== 'auto') name = prefs.track;
  else if (name === 'road') name = (roadFlip++ % 2) ? 'road2' : 'road1';
  wantTrack = name;
  if (curName === name || (name.startsWith('road') && curName && curName.startsWith('road'))) return;
  if (!aA) { aA = mk(); aB = mk(); }
  const next = cur === aA ? aB : aA;
  const prev = cur;
  next.src = BGM[name];
  next.muted = false;
  const pr = next.play(); if (pr) pr.catch(() => { curName = null; });
  cur = next; curName = name;
  fade(next, prefs.mute ? 0 : prefs.bgm, 1200);
  if (prev) fade(prev, 0, 1200, () => prev.pause());
}
function fade(a, to, ms, done) {
  const from = a.volume, t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step); else done && done();
  };
  step();
}
// 전투 중 외계 벌집 앰비언스 (배경음 위에 낮게 깔림)
export function ambience(on) { return;
  if (!amb) { amb = new Audio('assets/bgm/hive.mp3'); amb.loop = true; amb.volume = 0; }
  const target = on && !prefs.mute ? prefs.bgm * 0.55 : 0;
  if (on && amb.paused) amb.play().catch(() => {});
  fade(amb, target, 900, () => { if (!on) amb.pause(); });
}
export function setPref(k, v) { prefs[k] = v; save(); applyVol(); if (cur) cur.volume = prefs.mute ? 0 : prefs.bgm; }
export const getPrefs = () => ({ ...prefs });

function stopBgm() { if (cur) { const c = cur; fade(c, 0, 600, () => c.pause()); } cur = null; curName = null; }
// 배경음악 고르기: 바로 적용
export function setTrack(t) { prefs.track = t; save(); curName = null; if (t === 'off') { stopBgm(); return; } playBgm(t === 'auto' ? lastScene : t); }
export const getTrack = () => prefs.track;
