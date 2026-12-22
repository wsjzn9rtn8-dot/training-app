// Intervall-Timer: Vorbereitung → (Aktivität/Pause × Runden) × Zirkel mit Zirkelpause → Abklingzeit.
const T_DEFAULT = { prep: 10, work: 20, rest: 10, rounds: 3, circles: 1, circleRest: 30, cool: 0, names: [], sound: true, kind: 'timer', label: '' };
state.timer = { ...T_DEFAULT, ...(state.timer || {}) };
state.presets ||= [];
// Fest eingebaute Vorlagen (nicht löschbar). kind = Trainingsart fürs Tagebuch.
const KRAFT_UEB = ['Liegestütz', 'Kniebeugen', 'Sit-ups', 'Ausfallschritte', 'Plank', 'Burpees', 'Dips'];
const kraft = n => ({ prep: 10, work: 20, rest: 10, rounds: 3, circles: n, circleRest: 30, cool: 0, names: KRAFT_UEB.slice(0, n), kind: 'kraft' });
const BUILTIN = [
  { title: '💪 Kraft', items: [
    { name: 'Kraft kurz · 3 Zirkel', t: kraft(3) },
    { name: 'Kraft mittel · 5 Zirkel', t: kraft(5) },
    { name: 'Kraft intensiv · 7 Zirkel', t: kraft(7) },
  ] },
  { title: '🤸 Gymnastik', items: [
    { name: 'Dehnen & Beweglichkeit', t: { prep: 10, work: 45, rest: 15, rounds: 8, circles: 1, circleRest: 0, cool: 0, names: ['Dehnen'], kind: 'gym' } },
    { name: 'Gymnastik 10 Minuten am Stück', t: { prep: 10, work: 600, rest: 0, rounds: 1, circles: 1, circleRest: 0, cool: 0, names: ['Gymnastik'], kind: 'gym' } },
  ] },
  { title: '🥋 Taekwondo', items: [
    { name: 'Kicks: Ap, Dollyo, Yop', t: { prep: 10, work: 20, rest: 10, rounds: 6, circles: 3, circleRest: 60, cool: 0, names: ['Ap Chagi', 'Dollyo Chagi', 'Yop Chagi'], kind: 'tkd' } },
    { name: 'Pratzen / Sparring', t: { prep: 10, work: 120, rest: 60, rounds: 3, circles: 1, circleRest: 0, cool: 0, names: ['Pratzen'], kind: 'tkd' } },
    { name: 'Poomsae', t: { prep: 10, work: 90, rest: 30, rounds: 5, circles: 1, circleRest: 0, cool: 0, names: ['Poomsae'], kind: 'tkd' } },
  ] },
];
// Art aus dem Namen erraten (für alte eigene Vorlagen ohne Art)
const guessKind = n => /kraft/i.test(n) ? 'kraft' : /dehn|gymn|mobil/i.test(n) ? 'gym' : /taekwondo|tkd|kick|poomsae|pratze/i.test(n) ? 'tkd'
  : /sandsack|box/i.test(n) ? 'bag' : /lauf/i.test(n) ? 'run' : 'timer';
function loadPreset(name, t) {
  state.timer = { ...T_DEFAULT, ...structuredClone(t), kind: t.kind || guessKind(name), label: name, sound: state.timer.sound };
  save(); window.scrollTo(0, 0); render();
}

const FIELDS = [
  { k: 'prep', label: 'Vorbereitung', time: true, min: 0, color: '#ffd60a' },
  { k: 'work', label: 'Aktivität', time: true, min: 5, color: '#30d158' },
  { k: 'rest', label: 'Pause', time: true, min: 0, color: '#ff453a' },
  { k: 'rounds', label: 'Runden', min: 1, color: '#0a84ff' },
  { k: 'circles', label: 'Zirkel', min: 1, color: '#ff9f0a' },
  { k: 'circleRest', label: 'Pause zwischen Zirkeln', time: true, min: 0, color: '#5e5ce6' },
  { k: 'cool', label: 'Abklingzeit', time: true, min: 0, color: '#64d2ff' },
];
const PHASE = {
  prep: { label: 'Vorbereitung', bg: '#ffd60a', fg: '#000' },
  work: { label: 'Aktivität', bg: '#30d158', fg: '#000' },
  rest: { label: 'Pause', bg: '#ff453a', fg: '#fff' },
  circleRest: { label: 'Zirkelpause', bg: '#0a84ff', fg: '#fff' },
  cool: { label: 'Abklingzeit', bg: '#64d2ff', fg: '#000' },
  done: { label: 'Fertig!', bg: '#1c1c1e', fg: '#fff' },
};
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function buildSeq(t) {
  const s = [];
  if (t.prep) s.push({ type: 'prep', dur: t.prep, c: 1 });
  for (let c = 1; c <= t.circles; c++) {
    for (let r = 1; r <= t.rounds; r++) {
      s.push({ type: 'work', dur: t.work, c, r });
      if (r < t.rounds && t.rest) s.push({ type: 'rest', dur: t.rest, c, r });
    }
    if (c < t.circles && t.circleRest) s.push({ type: 'circleRest', dur: t.circleRest, c: c + 1 });
  }
  if (t.cool) s.push({ type: 'cool', dur: t.cool, c: t.circles });
  return s;
}
const phaseName = p => p.type === 'work' ? (((run && run.cfg) || state.timer).names?.[p.c - 1] || PHASE.work.label) : PHASE[p.type].label;

// ---------- Einstellungen ----------
views.timer = () => {
  const t = state.timer;
  const total = buildSeq(t).reduce((a, p) => a + p.dur, 0);
  const row = f => `<div class="row trow">
      <span class="dot" style="background:${f.color}"></span><span class="tlabel">${f.label}</span>
      <button class="step" data-step="${f.k}:-1">−</button>
      <span class="tval">${f.time ? mmss(t[f.k]) : t[f.k]}</span>
      <button class="step" data-step="${f.k}:1">+</button></div>`;
  const names = Array.from({ length: t.circles }, (_, i) =>
    `<input class="tname" data-name="${i}" placeholder="Übung Zirkel ${i + 1} (z. B. Liegestütz)" value="${esc(t.names[i] || '')}">`).join('');
  const kinds = ['kraft', 'gym', 'tkd', 'bag', 'run', 'timer', 'other'].map(typeOf);
  return `
    ${t.label ? `<div class="tlabelpill">Vorlage: <b>${esc(t.label)}</b></div>` : ''}
    <div class="section-title">Wird gespeichert als</div>
    <div class="kindrow">${kinds.map(x => `<button class="kchip ${(t.kind || 'timer') === x.k ? 'on' : ''}" data-tkind="${x.k}">${x.ico} ${x.label}</button>`).join('')}</div>
    <div class="section-title">Zeiten</div>
    <div class="list">${FIELDS.slice(0, 4).map(row).join('')}</div>
    <div class="section-title">Zirkel</div>
    <div class="list">${FIELDS.slice(4, 6).map(row).join('')}</div>
    <div class="section-title">Übungen</div>
    <div class="card names">${names}</div>
    <div class="list">${row(FIELDS[6])}</div>
    <div class="section-title">Gesamt: ${mmss(total)}</div>
    <button class="btn start" id="t-start">▶ Start</button>
    ${BUILTIN.map((g, gi) => `<div class="section-title">${g.title}</div>
    <div class="list">${g.items.map((p, i) => `<div class="row"><button class="linkbtn" data-bi="${gi}:${i}"><div>${p.name}</div>
      <div class="sub">${p.t.circles > 1 ? p.t.circles + ' Zirkel · ' : ''}${p.t.rounds} × ${mmss(p.t.work)}${p.t.rest ? ' / ' + mmss(p.t.rest) + ' Pause' : ''} · ${mmss(buildSeq(p.t).reduce((a, x) => a + x.dur, 0))} gesamt</div></button>
      <span class="chev2">›</span></div>`).join('')}</div>`).join('')}
    <div class="section-title">Meine Vorlagen</div>
    <form class="card" id="f-preset"><div class="grid2b">
      <input name="pname" placeholder="Name, z. B. Tabata Oberkörper" required><button class="btn blue">Speichern</button></div></form>
    <div class="list">${state.presets.length ? state.presets.map((p, i) => `<div class="row">
      <button class="linkbtn" data-preset="${i}"><div>${esc(p.name)}</div>
      <div class="sub">${typeOf(p.t.kind || guessKind(p.name)).ico} ${p.t.circles} Zirkel · ${p.t.rounds} × ${p.t.work}s / ${p.t.rest}s</div></button>
      <button class="del" data-pdel="${i}">Löschen</button></div>`).join('') : '<div class="empty">Noch keine Vorlagen</div>'}</div>`;
};
titles.timer = 'Timer';

document.addEventListener('click', e => {
  const st = e.target.closest('[data-step]');
  if (st) {
    const [k, dir] = st.dataset.step.split(':');
    const f = FIELDS.find(x => x.k === k), t = state.timer;
    const inc = f.time ? (t[k] + +dir < 60 || (t[k] === 60 && +dir < 0) ? 5 : 15) : 1;
    t[k] = Math.max(f.min, Math.min(f.time ? 3600 : 99, t[k] + +dir * inc));
    save(); render(); return;
  }
  const pr = e.target.closest('[data-preset]');
  if (pr) { const p = state.presets[pr.dataset.preset]; return loadPreset(p.name, p.t); }
  const bi = e.target.closest('[data-bi]');
  if (bi) { const [g, i] = bi.dataset.bi.split(':'); const p = BUILTIN[g].items[i]; return loadPreset(p.name, p.t); }
  const kc = e.target.closest('[data-tkind]');
  if (kc) { state.timer.kind = kc.dataset.tkind; save(); render(); return; }
  const pd = e.target.closest('[data-pdel]');
  if (pd) { state.presets.splice(+pd.dataset.pdel, 1); save(); render(); return; }
  if (e.target.closest('#t-start')) startTimer(state.timer);
});
document.addEventListener('input', e => {
  if (e.target.dataset.name !== undefined) { state.timer.names[+e.target.dataset.name] = e.target.value; save(); }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'f-preset') return;
  const name = new FormData(e.target).get('pname');
  const { sound, label, ...t } = state.timer;
  state.presets.push({ name, t: structuredClone(t) }); state.timer.label = name; save(); render();
});

// ---------- Ton (Web Audio) ----------
let ac;
function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // iOS: auch im Lautlos-Modus hörbar
  ac ||= new (window.AudioContext || window.webkitAudioContext)();
  ac.resume();
  const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start();
}
function beep(long) {
  if (!ac || !state.timer.sound) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, d = long ? 0.9 : 0.15;
  o.type = 'sine'; o.frequency.value = long ? 1175 : 880;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.8, t + 0.01);
  g.gain.setValueAtTime(0.8, t + d - 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
}

// ---------- Bildschirm anlassen ----------
let wakeLock = null;
async function keepAwake() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (run && document.visibilityState === 'visible') keepAwake(); });

// ---------- Ablauf ----------
let run = null, tickId = null;
const ov = document.getElementById('run');

function startTimer(cfg = state.timer) {
  unlockAudio(); keepAwake();
  const seq = buildSeq(cfg);
  run = { cfg, seq, i: 0, paused: false, remMs: seq[0].dur * 1000, lastSec: seq[0].dur };
  run.endAt = performance.now() + run.remMs;
  ov.hidden = false; document.body.classList.add('running');
  clearInterval(tickId); tickId = setInterval(tick, 100); paint();
}
function stopTimer() {
  clearInterval(tickId); run = null; ov.hidden = true; document.body.classList.remove('running');
  wakeLock?.release?.(); wakeLock = null;
}
function goTo(i) {
  if (i < 0) i = 0;
  if (i >= run.seq.length) { run.i = run.seq.length; run.paused = true; paint(); return; }
  run.i = i; run.remMs = run.seq[i].dur * 1000; run.lastSec = run.seq[i].dur;
  run.endAt = performance.now() + run.remMs; paint();
}
function tick() {
  if (!run || run.paused || run.i >= run.seq.length) return;
  const now = performance.now();
  let rem = run.endAt - now, changed = false;
  while (rem <= 0 && run.i < run.seq.length) { // Phasenwechsel (holt auch nach, falls das iPhone kurz gesperrt war)
    if (!changed) beep(true);
    changed = true; run.i++;
    if (run.i >= run.seq.length) { run.paused = true; window.onTimerDone?.(run.cfg); break; }
    run.endAt += run.seq[run.i].dur * 1000; rem = run.endAt - now;
    run.lastSec = run.seq[run.i].dur;
  }
  run.remMs = Math.max(0, rem);
  const sec = Math.ceil(run.remMs / 1000);
  if (sec !== run.lastSec) { if (sec >= 1 && sec <= 3 && !changed) beep(false); run.lastSec = sec; }
  paint();
}

function paint() {
  if (!run) return;
  const { seq, i } = run, done = i >= seq.length, p = done ? { type: 'done' } : seq[i];
  const ph = PHASE[p.type], next = seq[i + 1];
  const sec = done ? 0 : Math.ceil(run.remMs / 1000);
  const totalLeft = done ? 0 : sec + seq.slice(i + 1).reduce((a, x) => a + x.dur, 0);
  const cur = seq.slice(i).find(x => x.type === 'work');
  const roundsLeft = cur ? seq.slice(i).filter(x => x.type === 'work' && x.c === cur.c).length : 0;
  const t = run.cfg;

  ov.querySelector('.run-main').style.cssText = `background:${ph.bg};color:${ph.fg}`;
  ov.querySelector('.run-label').textContent = done ? ph.label : phaseName(p);
  ov.querySelector('.run-sub').textContent = done ? 'Gut gemacht 💪'
    : p.type === 'prep' ? 'Gleich geht’s los'
    : [t.circles > 1 ? `Zirkel ${p.c}/${t.circles}` : '', p.r && t.rounds > 1 ? `Runde ${p.r}/${t.rounds}` : ''].filter(Boolean).join(' · ');
  ov.querySelector('.run-time').textContent = mmss(sec);
  ov.querySelector('.run-total').textContent = mmss(totalLeft);
  const nx = ov.querySelector('.run-next');
  const np = next ? PHASE[next.type] : PHASE.done;
  nx.style.cssText = `background:${np.bg};color:${np.fg}`;
  nx.querySelector('b').textContent = done ? '–' : next ? phaseName(next) : 'Ende';
  ov.querySelector('.run-rounds').textContent = roundsLeft;
  const play = ov.querySelector('.run-play');
  play.textContent = done ? '↺' : run.paused ? '▶' : '❚❚';
  play.style.color = done || run.paused ? '#000' : ph.bg;
  play.style.background = done || run.paused ? '#30d158' : '#1c1c1e';
  ov.querySelector('.run-sound').textContent = t.sound ? '🔊' : '🔇';
}

ov.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !run) return;
  const a = b.dataset.act;
  if (a === 'close') return stopTimer();
  if (a === 'sound') { state.timer.sound = !state.timer.sound; save(); unlockAudio(); return paint(); }
  if (a === 'play') {
    if (run.i >= run.seq.length) return startTimer(run.cfg);
    unlockAudio();
    if (run.paused) { run.paused = false; run.endAt = performance.now() + run.remMs; } else run.paused = true;
    return paint();
  }
  if (a === 'next') return goTo(run.i + 1);
  if (a === 'prev') {
    const elapsed = run.seq[run.i]?.dur * 1000 - run.remMs;
    return goTo(elapsed > 2000 || run.i >= run.seq.length ? Math.min(run.i, run.seq.length - 1) : run.i - 1);
  }
});
