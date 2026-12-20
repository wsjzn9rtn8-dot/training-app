// Trainings-App – Daten bleiben nur auf dem Gerät (localStorage).
const KEY = 'training-app-v1';
const defaults = { workouts: [], meals: [], weights: [], goals: { kcal: 2200, protein: 140, week: 4, mine: '5. Dan 2027' } };
let state = load();

function load() {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return structuredClone(defaults); }
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
const today = () => new Date().toLocaleDateString('sv-SE'); // lokales Datum YYYY-MM-DD
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => new Date(d + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
const $ = sel => document.querySelector(sel);

const views = {
  heute() {
    const meals = state.meals.filter(m => m.date === today());
    const kcal = meals.reduce((a, m) => a + (+m.kcal || 0), 0);
    const prot = meals.reduce((a, m) => a + (+m.protein || 0), 0);
    const sets = state.workouts.filter(w => w.date === today()).reduce((a, w) => a + (+w.sets || 0), 0);
    const pct = (v, g) => Math.min(100, Math.round((v / (g || 1)) * 100));
    const lastW = state.weights.at(-1);
    return `
      <div class="section-title">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <div class="stats">
        <div class="card stat"><div class="lbl">Kalorien</div>
          <div class="val">${kcal}<small> / ${state.goals.kcal}</small></div>
          <div class="ring"><div style="width:${pct(kcal, state.goals.kcal)}%"></div></div></div>
        <div class="card stat"><div class="lbl">Eiweiß</div>
          <div class="val">${prot}<small> / ${state.goals.protein} g</small></div>
          <div class="ring"><div style="width:${pct(prot, state.goals.protein)}%;background:var(--accent2)"></div></div></div>
        <div class="card stat"><div class="lbl">Sätze heute</div><div class="val">${sets}</div></div>
        <div class="card stat"><div class="lbl">Gewicht</div><div class="val">${lastW ? lastW.kg : '–'}<small> kg</small></div></div>
      </div>`;
  },

  training() {
    const byDate = groupBy(state.workouts, 'date');
    return `
      <form class="card" id="f-workout">
        <input name="exercise" placeholder="Übung (z. B. Bankdrücken)" required list="ex-list">
        <datalist id="ex-list">${[...new Set(state.workouts.map(w => w.exercise))].map(e => `<option value="${esc(e)}">`).join('')}</datalist>
        <div class="grid3">
          <input name="sets" type="number" inputmode="numeric" placeholder="Sätze" required>
          <input name="reps" type="number" inputmode="numeric" placeholder="Wdh.">
          <input name="weight" type="number" inputmode="decimal" step="0.5" placeholder="kg">
        </div>
        <button class="btn">Übung eintragen</button>
      </form>
      ${listByDate(byDate, w => `<div><div>${esc(w.exercise)}</div>
        <div class="sub">${w.sets} × ${w.reps || '–'}${w.weight ? ' · ' + w.weight + ' kg' : ''}</div></div>`, 'workouts')}`;
  },

  ernaehrung() {
    const byDate = groupBy(state.meals, 'date');
    return `
      <form class="card" id="f-meal">
        <input name="name" placeholder="Mahlzeit (z. B. Haferflocken mit Quark)" required>
        <div class="grid2">
          <input name="kcal" type="number" inputmode="numeric" placeholder="kcal" required>
          <input name="protein" type="number" inputmode="numeric" placeholder="Eiweiß (g)">
        </div>
        <button class="btn">Mahlzeit eintragen</button>
      </form>
      ${listByDate(byDate, m => `<div><div>${esc(m.name)}</div>
        <div class="sub">${m.kcal} kcal${m.protein ? ' · ' + m.protein + ' g Eiweiß' : ''}</div></div>`, 'meals')}`;
  },

  fortschritt() {
    const ws = [...state.weights].reverse();
    return `
      <form class="card" id="f-weight">
        <input name="kg" type="number" inputmode="decimal" step="0.1" placeholder="Körpergewicht (kg)" required>
        <button class="btn blue">Gewicht eintragen</button>
      </form>
      ${chart(state.weights)}
      <div class="section-title">Verlauf</div>
      <div class="list">${ws.length ? ws.map(w => `<div class="row"><div>${fmtDate(w.date)}</div><div>${w.kg} kg</div></div>`).join('')
        : '<div class="empty">Noch keine Einträge</div>'}</div>
      <div class="section-title">Meine Ziele</div>
      <form class="card" id="f-goals">
        <div class="grid2">
          <input name="kcal" type="number" inputmode="numeric" value="${state.goals.kcal}" placeholder="kcal">
          <input name="protein" type="number" inputmode="numeric" value="${state.goals.protein}" placeholder="Eiweiß g">
        </div>
        <label class="flbl">Trainingstage pro Woche</label>
        <input name="week" type="number" inputmode="numeric" min="1" max="7" value="${state.goals.week ?? 4}">
        <label class="flbl">Mein großes Ziel (steht oben auf „Heute“)</label>
        <input name="mine" value="${esc(state.goals.mine ?? '5. Dan 2027')}" placeholder="z. B. 5. Dan 2027">
        <button class="btn blue">Ziele speichern</button>
      </form>`;
  },
};

function groupBy(arr, k) {
  return arr.reduce((acc, x) => ((acc[x[k]] ||= []).push(x), acc), {});
}
function listByDate(groups, rowHtml, coll) {
  const dates = Object.keys(groups).sort().reverse();
  if (!dates.length) return '<div class="empty">Noch keine Einträge</div>';
  return dates.map(d => `<div class="section-title">${fmtDate(d)}</div><div class="list">${
    groups[d].map(x => `<div class="row">${rowHtml(x)}<button class="del" data-del="${coll}:${x.id}">Löschen</button></div>`).join('')
  }</div>`).join('');
}
function chart(points) {
  if (points.length < 2) return '';
  const W = 340, H = 120, ys = points.map(p => +p.kg);
  const min = Math.min(...ys) - 1, max = Math.max(...ys) + 1;
  const pts = ys.map((y, i) => `${(i / (ys.length - 1)) * W},${H - ((y - min) / (max - min)) * H}`).join(' ');
  return `<div class="card"><svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none">
    <polyline points="${pts}" fill="none" stroke="var(--accent2)" stroke-width="2.5" stroke-linejoin="round"/></svg></div>`;
}

const titles = { heute: 'Heute', timer: 'Timer', training: 'Training', ernaehrung: 'Ernährung', fortschritt: 'Fortschritt' };
let current = 'heute';
function render() {
  $('#title').textContent = titles[current];
  $('#view').innerHTML = views[current]();
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === (current === 'motivator' ? 'heute' : current)));
}

document.querySelector('.tabbar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  current = b.dataset.tab; window.scrollTo(0, 0); render();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  switch (e.target.id) {
    case 'f-workout': state.workouts.push({ id: uid(), date: today(), ...d }); break;
    case 'f-meal': state.meals.push({ id: uid(), date: today(), ...d }); break;
    case 'f-weight': state.weights = state.weights.filter(w => w.date !== today());
      state.weights.push({ date: today(), kg: d.kg }); break;
    case 'f-goals': state.goals = { kcal: +d.kcal || 0, protein: +d.protein || 0, week: Math.min(7, Math.max(1, +d.week || 4)), mine: d.mine.trim() }; break;
  }
  save(); render();
});

document.addEventListener('click', e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  const [coll, id] = b.dataset.del.split(':');
  state[coll] = state[coll].filter(x => x.id !== id);
  save(); render();
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
document.addEventListener('DOMContentLoaded', render);
