// Gewohnheiten (Mahlzeiten), Motivator und Serien auf der Seite „Heute“.
state.days ||= {};
const MEALS = [
  { k: 'f', label: 'Frühstück', ico: '🥣' },
  { k: 'm', label: 'Mittag', ico: '🍲' },
  { k: 'a', label: 'Abendessen', ico: '🍽️' },
];
const MOVES = [
  { k: 'gym', label: 'Gymnastik', ico: '🤸', hint: '10 Minuten dehnen und mobilisieren' },
  { k: 'timer', label: 'Intervall', ico: '⏱️', hint: 'Timer mit deiner Lieblingsvorlage starten' },
  { k: 'bag', label: 'Sandsack', ico: '🥊', hint: '3 Runden à 3 Minuten, alles rauslassen' },
  { k: 'run', label: 'Laufen', ico: '🏃', hint: 'Schuhe an, raus, eine Runde – Tempo egal' },
];
const CHEERS = [
  'Du entscheidest. Zehn Minuten reichen.',
  'Bewegung jetzt, gutes Gefühl gleich.',
  'Nur anfangen. Der Rest kommt von allein.',
  'Jedes Mal, wenn du das machst, wirst du stärker.',
  'Du hast das schon oft geschafft. Heute auch.',
];
const DONE_CHEERS = ['Stark! 💪', 'Richtig gut gemacht!', 'Genau so! 🔥', 'Sieg für dich!'];

const dayKey = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() - offset); return d.toLocaleDateString('sv-SE'); };
const day = k => (state.days[k] ||= { meals: {}, moves: [] });
const peek = k => state.days[k] || { meals: {}, moves: [] };
const trained = k => peek(k).moves.length > 0 || state.workouts.some(w => w.date === k);

// Serie: zählt aufeinanderfolgende Tage bis heute; ist heute noch offen, ab gestern (Serie läuft weiter).
function streak(test) {
  let n = 0, i = test(dayKey(0)) ? 0 : 1;
  while (test(dayKey(i))) { n++; i++; }
  return n;
}
function best(test) {
  const keys = Object.keys(state.days).concat(state.workouts.map(w => w.date)).sort();
  if (!keys.length) return 0;
  let b = 0, cur = 0, d = new Date(keys[0] + 'T12:00');
  const end = new Date(dayKey(0) + 'T12:00');
  for (; d <= end; d.setDate(d.getDate() + 1)) {
    cur = test(d.toLocaleDateString('sv-SE')) ? cur + 1 : 0; b = Math.max(b, cur);
  }
  return b;
}
const T_BREAKFAST = k => !!peek(k).meals.f;
const T_ALLMEALS = k => MEALS.every(m => peek(k).meals[m.k]);
const T_TRAINED = trained;
const T_CALM = k => !!peek(k).calm;
const did = type => k => peek(k).moves.some(x => x.t === type);
const DAILY = [
  { k: 'gym', label: 'Gymnastik', ico: '🤸', group: 1 },
  { k: 'kraft', label: 'Kraft', ico: '💪', group: 0 },
];

// Wochenziel: Trainingstage pro Woche (Montag bis Sonntag).
const weekGoal = () => state.goals.week ?? 4;
function mondayOf(offsetWeeks = 0) {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * offsetWeeks); return d;
}
function trainedInWeek(offsetWeeks) {
  const m = mondayOf(offsetWeeks); let n = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(m); d.setDate(m.getDate() + i); if (trained(d.toLocaleDateString('sv-SE'))) n++; }
  return n;
}
function weekStreak() {
  let n = trainedInWeek(0) >= weekGoal() ? 1 : 0;
  for (let w = 1; w < 520 && trainedInWeek(w) >= weekGoal(); w++) n++;
  return n;
}

function logMove(type, viaMotivator, min, note) {
  const e = { t: type, m: !!viaMotivator, at: new Date().toTimeString().slice(0, 5) };
  if (min) e.min = min; if (note) e.note = note;
  day(dayKey(0)).moves.push(e);
  save();
}
const cfgMinutes = cfg => Math.round(buildSeq(cfg).reduce((a, p) => a + p.dur, 0) / 60);

// Trainingsarten fürs Tagebuch
const TYPES = [
  { k: 'tkd', label: 'Taekwondo', ico: '🥋' },
  { k: 'timer', label: 'Intervall', ico: '⏱️' },
  { k: 'run', label: 'Laufen', ico: '🏃' },
  { k: 'bag', label: 'Sandsack', ico: '🥊' },
  { k: 'gym', label: 'Gymnastik', ico: '🤸' },
  { k: 'kraft', label: 'Kraft', ico: '💪' },
  { k: 'bike', label: 'Rad', ico: '🚴' },
  { k: 'walk', label: 'Spazieren', ico: '🚶' },
  { k: 'other', label: 'Sonstiges', ico: '✨' },
];
const typeOf = k => TYPES.find(x => x.k === k) || { ico: '🏋️', label: 'Training' };
let pickType = 'tkd';

views.training = () => {
  // alle Einheiten: Tagebuch (state.days) + alte Einträge (state.workouts)
  const byDate = {};
  for (const [k, d] of Object.entries(state.days)) d.moves.forEach((x, i) => (byDate[k] ||= []).push({ ...x, del: `d:${k}:${i}` }));
  state.workouts.forEach(w => (byDate[w.date] ||= []).push({ t: 'kraft', note: `${w.exercise} ${w.sets}×${w.reps || '–'}`, del: `w:${w.id}` }));
  const dates = Object.keys(byDate).sort().reverse();
  const total = k => byDate[k].reduce((a, x) => a + (x.min || 0), 0);
  return `
    <form class="card" id="f-train">
      <div class="typegrid">${TYPES.map(t => `<button type="button" class="tchip ${t.k === pickType ? 'on' : ''}" data-type="${t.k}">
        <span>${t.ico}</span>${t.label}</button>`).join('')}</div>
      <div class="grid2">
        <input name="min" type="number" inputmode="numeric" placeholder="Minuten" min="1">
        <input name="date" type="date" value="${dayKey(0)}" max="${dayKey(0)}">
      </div>
      <input name="note" placeholder="Notiz (optional), z. B. Poomsae Koryo, Pratzen">
      <button class="btn">Training eintragen</button>
    </form>
    ${dates.length ? dates.map(k => `<div class="section-title">${fmtDate(k)}${total(k) ? ' · ' + total(k) + ' Min.' : ''}</div>
      <div class="list">${byDate[k].map(x => { const t = typeOf(x.t); return `<div class="row"><div>${x.del.startsWith('d:')
        ? `<select class="tsel" data-tset="${x.del}">${TYPES.concat(TYPES.some(y => y.k === x.t) ? [] : [{ k: x.t, label: 'Intervall', ico: '⏱️' }])
            .map(y => `<option value="${y.k}" ${y.k === x.t ? 'selected' : ''}>${y.ico} ${y.label}</option>`).join('')}</select>`
        : `${t.ico} ${t.label}`}${x.min ? ` · ${x.min} Min.` : ''}
        <div class="sub">${[x.at, x.m ? 'Motivator' : '', x.note ? esc(x.note) : ''].filter(Boolean).join(' · ')}</div></div>
        <button class="del" data-tdel="${x.del}">Löschen</button></div>`; }).join('')}</div>`).join('')
      : '<div class="empty">Noch keine Einträge. Timer- und Motivator-Einheiten landen hier automatisch.</div>'}`;
};

document.addEventListener('click', e => {
  const tb = e.target.closest('[data-type]');
  if (tb) { pickType = tb.dataset.type; document.querySelectorAll('.tchip').forEach(c => c.classList.toggle('on', c === tb)); return; }
  const td = e.target.closest('[data-tdel]');
  if (td) {
    const [kind, a, b] = td.dataset.tdel.split(':');
    if (kind === 'd') state.days[a].moves.splice(+b, 1); else state.workouts = state.workouts.filter(w => w.id !== a);
    save(); render();
  }
});
document.addEventListener('change', e => {
  const s = e.target.closest('[data-tset]'); if (!s) return;
  const [, k, i] = s.dataset.tset.split(':');
  state.days[k].moves[+i].t = s.value; save(); render();
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'f-train') return;
  const f = Object.fromEntries(new FormData(e.target));
  const k = f.date || dayKey(0);
  const x = { t: pickType, m: false, at: k === dayKey(0) ? new Date().toTimeString().slice(0, 5) : '' };
  if (+f.min) x.min = +f.min; if (f.note.trim()) x.note = f.note.trim();
  day(k).moves.push(x); save(); render();
});
const allTrainedDays = () => new Set(Object.keys(state.days).filter(trained).concat(state.workouts.map(w => w.date))).size;
const motWins = () => Object.values(state.days).reduce((a, d) => a + d.moves.filter(x => x.m).length, 0);

views.heute = () => {
  const t = peek(dayKey(0));
  const s = (lbl, test, ico) => `<div class="card stat"><div class="lbl">${lbl}</div>
    <div class="val">${ico} ${streak(test)}<small> ${streak(test) === 1 ? 'Tag' : 'Tage'}</small></div>
    <div class="sub">Rekord: ${best(test)}</div></div>`;
  const grid = (lbl, test) => `<div class="hrow"><span>${lbl}</span><div class="hdots">${
    Array.from({ length: 14 }, (_, i) => { const k = dayKey(13 - i); return `<i class="${test(k) ? 'on' : ''}${i === 13 ? ' today' : ''}"></i>`; }).join('')}</div></div>`;
  return `
    ${(state.goals.mine ?? '5. Dan 2027') ? `<div class="goalpill">🥋 Mein Ziel: <b>${esc(state.goals.mine ?? '5. Dan 2027')}</b></div>` : ''}
    <button class="motbtn" id="mot-open"><span class="motico">⚡</span><span class="mottxt"><b>Motivator</b><small>Jetzt etwas tun</small></span><span class="chev">›</span></button>

    <div class="section-title">Mahlzeiten heute</div>
    <div class="meals">${MEALS.map(m => `<button class="meal ${t.meals[m.k] ? 'on' : ''}" data-meal="${m.k}">
      <span class="mico">${m.ico}</span><span>${m.label}</span><span class="check">${t.meals[m.k] ? '✓' : ''}</span></button>`).join('')}</div>
    <button class="calm ${t.calm ? 'on' : ''}" data-calm><span class="mico">🌙</span><span class="ctxt"><b>Ruhiger Abend</b><small>Heute Abend gut auf mich geachtet</small></span><span class="check">${t.calm ? '✓' : ''}</span></button>

    <div class="section-title">Jeden Tag</div>
    <div class="daily">${DAILY.map(d => { const ok = did(d.k)(dayKey(0)), n = streak(did(d.k));
      return `<button class="dly ${ok ? 'on' : ''}" data-daily="${d.k}"><span class="mico">${d.ico}</span>
        <span class="ctxt"><b>${d.label}</b><small>${ok ? 'Heute erledigt' : 'Timer starten ›'} · ${n} ${n === 1 ? 'Tag' : 'Tage'} in Folge</small></span>
        <span class="check">${ok ? '✓' : ''}</span></button>`; }).join('')}</div>

    ${t.moves.length ? `<div class="section-title">Heute bewegt</div><div class="list">${t.moves.map((x, i) => {
      const mv = typeOf(x.t);
      return `<div class="row"><div>${mv.ico} ${mv.label}${x.min ? ` · ${x.min} Min.` : ''}<div class="sub">${x.at}${x.m ? ' · Motivator' : ''}</div></div>
        <button class="del" data-mdel="${i}">Entfernen</button></div>`; }).join('')}</div>` : ''}

    <div class="section-title">Diese Woche</div>
    <div class="card week">
      <div class="wtop"><span><b>${trainedInWeek(0)}</b> / ${weekGoal()} Trainingstage</span>
        <span class="sub">${weekStreak()} ${weekStreak() === 1 ? 'Woche' : 'Wochen'} in Folge geschafft</span></div>
      <div class="wdays">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((n, i) => { const d = mondayOf(0); d.setDate(d.getDate() + i);
        const k = d.toLocaleDateString('sv-SE'); return `<span class="${trained(k) ? 'on' : ''}${k === dayKey(0) ? ' today' : ''}">${n}</span>`; }).join('')}</div>
    </div>

    <div class="section-title">Serien</div>
    <div class="stats">
      ${s('Frühstück in Folge', T_BREAKFAST, '🥣')}
      ${s('Alle 3 Mahlzeiten', T_ALLMEALS, '🍽️')}
      ${s('Training jeden Tag', T_TRAINED, '🔥')}
      ${s('Ruhige Abende', T_CALM, '🌙')}
      <div class="card stat"><div class="lbl">Motivator geschafft</div><div class="val">⚡ ${motWins()}<small> mal</small></div><div class="sub">insgesamt</div></div>
      <div class="card stat"><div class="lbl">Trainingstage gesamt</div><div class="val">🏆 ${allTrainedDays()}</div><div class="sub">seit Start</div></div>
    </div>

    <div class="section-title">Letzte 14 Tage</div>
    <div class="card heat">
      ${grid('Frühstück', T_BREAKFAST)}${grid('Mittag', k => !!peek(k).meals.m)}${grid('Abend', k => !!peek(k).meals.a)}${grid('Training', T_TRAINED)}${grid('Ruhig', T_CALM)}
    </div>
`;
};

// ---------- Motivator-Seite ----------
// Jede Auswahl startet einen passenden Timer; ist er durch, zählt es als „Motivator geschafft“.
const MOT_TIMERS = {
  gym: { prep: 10, work: 600, rest: 0, rounds: 1, circles: 1, circleRest: 0, cool: 0, names: ['Gymnastik'], kind: 'gym' },
  bag: { prep: 10, work: 180, rest: 60, rounds: 3, circles: 1, circleRest: 0, cool: 0, names: ['Sandsack'], kind: 'bag' },
  run: { prep: 10, work: 1200, rest: 0, rounds: 1, circles: 1, circleRest: 0, cool: 0, names: ['Laufen'], kind: 'run' },
};
MOVES.find(m => m.k === 'gym').hint = '10 Minuten dehnen und mobilisieren';
MOVES.find(m => m.k === 'timer').hint = 'Dein Intervall-Timer, wie eingestellt';
MOVES.find(m => m.k === 'bag').hint = '3 Runden à 3 Minuten, 1 Minute Pause';
MOVES.find(m => m.k === 'run').hint = '20 Minuten raus, Tempo egal';
let motMsg = '';

views.motivator = () => `
  <button class="backbtn" data-mot="back">‹ Heute</button>
  ${motMsg ? `<div class="sheet-done">${motMsg}<small>Motivator geschafft: ${motWins()} mal</small></div>`
    : `<p class="cheer">${CHEERS[Math.floor(Math.random() * CHEERS.length)]}</p>`}
  ${MOVES.map(m => `<button class="motopt" data-mot="go:${m.k}">
      <span class="mvico">${m.ico}</span><span class="mvtxt"><b>${m.label}</b><small>${m.hint}</small></span>
      <span class="play">▶</span></button>`).join('')}
  <div class="section-title">Ohne Timer gemacht?</div>
  <div class="donechips">${MOVES.map(m => `<button data-mot="done:${m.k}">${m.ico} ${m.label} ✓</button>`).join('')}</div>`;
titles.motivator = 'Motivator';

let motivatorTimer = null;
window.onTimerDone = cfg => {
  if (motivatorTimer && cfg === motivatorTimer.cfg) {
    logMove(cfg.kind || motivatorTimer.k, true, cfgMinutes(cfg), cfg.label);
    motMsg = DONE_CHEERS[Math.floor(Math.random() * DONE_CHEERS.length)];
    current = 'motivator';
  } else logMove(cfg.kind || 'timer', false, cfgMinutes(cfg), cfg.label);
  motivatorTimer = null; render();
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-mot]'); if (!b) return;
  const a = b.dataset.mot;
  if (a === 'back') { current = 'heute'; motMsg = ''; return render(); }
  if (a.startsWith('go:')) {
    const k = a.slice(3);
    const cfg = k === 'timer' ? state.timer : { ...MOT_TIMERS[k], sound: state.timer.sound };
    motivatorTimer = { k, cfg }; motMsg = '';
    return startTimer(cfg);
  }
  if (a.startsWith('done:')) {
    logMove(a.slice(5), true, { gym: 10, bag: 11, run: 20 }[a.slice(5)]);
    motMsg = DONE_CHEERS[Math.floor(Math.random() * DONE_CHEERS.length)];
    window.scrollTo(0, 0); render();
  }
});

document.addEventListener('click', e => {
  if (e.target.closest('#t-start')) motivatorTimer = null;
  if (e.target.closest('#mot-open')) { motMsg = ''; current = 'motivator'; window.scrollTo(0, 0); return render(); }
  const dl = e.target.closest('[data-daily]');
  if (dl) { current = 'timer'; render(); const g = DAILY.find(d => d.k === dl.dataset.daily).group;
    document.querySelectorAll('[data-bi]')[0] && document.querySelector(`[data-bi="${g}:0"]`)?.closest('.list')?.previousElementSibling?.scrollIntoView({ behavior: 'smooth' }); return; }
  if (e.target.closest('[data-calm]')) { const d = day(dayKey(0)); d.calm = !d.calm; save(); render(); return; }
  const m = e.target.closest('[data-meal]');
  if (m) { const d = day(dayKey(0)); d.meals[m.dataset.meal] = !d.meals[m.dataset.meal]; save(); render(); return; }
  const md = e.target.closest('[data-mdel]');
  if (md) { day(dayKey(0)).moves.splice(+md.dataset.mdel, 1); save(); render(); }
});
