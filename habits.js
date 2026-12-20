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

function logMove(type, viaMotivator) {
  day(dayKey(0)).moves.push({ t: type, m: !!viaMotivator, at: new Date().toTimeString().slice(0, 5) });
  save();
}
const motWins = () => Object.values(state.days).reduce((a, d) => a + d.moves.filter(x => x.m).length, 0);

const oldHeute = views.heute;
views.heute = () => {
  const t = peek(dayKey(0));
  const s = (lbl, test, ico) => `<div class="card stat"><div class="lbl">${lbl}</div>
    <div class="val">${ico} ${streak(test)}<small> ${streak(test) === 1 ? 'Tag' : 'Tage'}</small></div>
    <div class="sub">Rekord: ${best(test)}</div></div>`;
  const grid = (lbl, test) => `<div class="hrow"><span>${lbl}</span><div class="hdots">${
    Array.from({ length: 14 }, (_, i) => { const k = dayKey(13 - i); return `<i class="${test(k) ? 'on' : ''}${i === 13 ? ' today' : ''}"></i>`; }).join('')}</div></div>`;
  return `
    <button class="motbtn" id="mot-open"><span>⚡</span><span><b>Motivator</b><small>Jetzt etwas tun</small></span><span class="chev">›</span></button>

    <div class="section-title">Mahlzeiten heute</div>
    <div class="meals">${MEALS.map(m => `<button class="meal ${t.meals[m.k] ? 'on' : ''}" data-meal="${m.k}">
      <span class="mico">${m.ico}</span><span>${m.label}</span><span class="check">${t.meals[m.k] ? '✓' : ''}</span></button>`).join('')}</div>

    ${t.moves.length ? `<div class="section-title">Heute bewegt</div><div class="list">${t.moves.map((x, i) => {
      const mv = MOVES.find(m => m.k === x.t) || { ico: '🏋️', label: 'Training' };
      return `<div class="row"><div>${mv.ico} ${mv.label}<div class="sub">${x.at}${x.m ? ' · Motivator' : ''}</div></div>
        <button class="del" data-mdel="${i}">Entfernen</button></div>`; }).join('')}</div>` : ''}

    <div class="section-title">Serien</div>
    <div class="stats">
      ${s('Frühstück in Folge', T_BREAKFAST, '🥣')}
      ${s('Alle 3 Mahlzeiten', T_ALLMEALS, '🍽️')}
      ${s('Training jeden Tag', T_TRAINED, '🔥')}
      <div class="card stat"><div class="lbl">Motivator geschafft</div><div class="val">⚡ ${motWins()}<small> mal</small></div><div class="sub">insgesamt</div></div>
    </div>

    <div class="section-title">Letzte 14 Tage</div>
    <div class="card heat">
      ${grid('Frühstück', T_BREAKFAST)}${grid('Mittag', k => !!peek(k).meals.m)}${grid('Abend', k => !!peek(k).meals.a)}${grid('Training', T_TRAINED)}
    </div>
    ${oldHeute()}`;
};

// ---------- Motivator-Blatt ----------
const sheet = document.createElement('div');
sheet.className = 'sheet'; sheet.hidden = true;
document.body.appendChild(sheet);
function openSheet(doneMsg) {
  const pick = doneMsg ? `<div class="sheet-done">${doneMsg}<small>Motivator geschafft: ${motWins()} mal</small></div>`
    : `<p class="cheer">${CHEERS[Math.floor(Math.random() * CHEERS.length)]}</p>`;
  sheet.innerHTML = `<div class="sheet-panel">
    <div class="sheet-grab"></div>
    <div class="sheet-head"><h2>Motivator</h2><button class="sheet-x" data-sheet="close">Fertig</button></div>
    ${pick}
    ${MOVES.map(m => `<div class="move">
      <span class="mvico">${m.ico}</span><div class="mvtxt"><b>${m.label}</b><small>${m.hint}</small></div>
      ${m.k === 'timer' ? `<button class="mvgo" data-sheet="timer">Start</button>` : ''}
      <button class="mvdone" data-sheet="done:${m.k}">Geschafft ✓</button></div>`).join('')}
  </div>`;
  sheet.hidden = false;
}
const closeSheet = () => { sheet.hidden = true; render(); };

sheet.addEventListener('click', e => {
  if (e.target === sheet) return closeSheet();
  const b = e.target.closest('[data-sheet]'); if (!b) return;
  const a = b.dataset.sheet;
  if (a === 'close') return closeSheet();
  if (a === 'timer') { motivatorTimer = true; sheet.hidden = true; current = 'timer'; render(); startTimer(); return; }
  if (a.startsWith('done:')) { logMove(a.slice(5), true); openSheet(DONE_CHEERS[Math.floor(Math.random() * DONE_CHEERS.length)]); }
});

let motivatorTimer = false;
window.onTimerDone = () => { logMove('timer', motivatorTimer); motivatorTimer = false; };

document.addEventListener('click', e => {
  if (e.target.closest('#t-start')) motivatorTimer = false;
  if (e.target.closest('#mot-open')) return openSheet();
  const m = e.target.closest('[data-meal]');
  if (m) { const d = day(dayKey(0)); d.meals[m.dataset.meal] = !d.meals[m.dataset.meal]; save(); render(); return; }
  const md = e.target.closest('[data-mdel]');
  if (md) { day(dayKey(0)).moves.splice(+md.dataset.mdel, 1); save(); render(); }
});
