import { PROGRAM, MUSCLES, ASSUMED_JUMP } from './program.js';
import * as L from './logic.js';

// ---------- storage (everything stays on this device) ----------
const KEY = 'lift-log';
const blank = () => ({ version: 1, workouts: null, exercises: {}, sessions: [], active: null, deload: false });
let loadProblem = '';
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); if (!raw) return blank(); return { ...blank(), ...JSON.parse(raw) }; }
  catch {
    if (raw) { localStorage.setItem(`${KEY}-damaged-${Date.now()}`, raw); loadProblem = 'Saved data could not be read. A copy was kept, and the app started fresh.'; }
    return blank();
  }
}
let state = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { toast('Could not save. Your phone may be out of storage. Make a backup now.'); }
}

const getExercise = id => ({
  name: 'Unknown exercise', muscle: 'Chest', jump: ASSUMED_JUMP, bodyweight: false, oneSide: false, note: '',
  ...PROGRAM.exercises[id], ...state.exercises[id],
});
const workouts = () => state.workouts || PROGRAM.workouts;
const setExercise = (id, change) => { state.exercises[id] = { ...state.exercises[id], ...change }; save(); };
const editProgram = fn => { state.workouts = structuredClone(workouts()); fn(state.workouts); save(); render(); };
const allExercises = () => [...new Set([...Object.keys(PROGRAM.exercises), ...Object.keys(state.exercises)])]
  .map(id => ({ id, ...getExercise(id) })).sort((a, b) => a.name.localeCompare(b.name));

// ---------- small helpers ----------
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false));
  return el;
}
const svg = (tag, props, ...kids) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  el.append(...kids); return el;
};
const btn = (label, onclick, cls = '', extra = {}) => h('button', { type: 'button', class: `btn ${cls}`, onclick, ...extra }, label);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const niceDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); };
const setText = (s, bodyweight) => (bodyweight ? (s.weight ? `+${s.weight} × ${s.reps}` : `BW × ${s.reps}`) : `${s.weight} × ${s.reps}`);
const totalSets = w => w.items.reduce((n, i) => n + i.sets, 0);

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}
function dialog(build) {
  return new Promise(resolve => {
    const d = h('dialog', { class: 'dialog' });
    const close = v => { d.close(); d.remove(); resolve(v); };
    d.addEventListener('cancel', e => { e.preventDefault(); close(null); });
    d.append(...build(close)); document.body.append(d); d.showModal();
  });
}
const ask = (title, body, ok, cancel = 'Cancel') => dialog(close => [
  h('h2', {}, title), h('p', {}, body),
  h('div', { class: 'row end' }, cancel && btn(cancel, () => close(false)), btn(ok, () => close(true), 'primary')),
]);
const field = (label, input) => h('label', { class: 'field' }, h('span', {}, label), input);

// Pick an exercise, or make a new one.
const pickExercise = title => dialog(close => {
  const list = h('div', { class: 'picklist' });
  const show = q => list.replaceChildren(...allExercises().filter(e => e.name.toLowerCase().includes(q.toLowerCase()))
    .map(e => h('button', { type: 'button', class: 'pick', onclick: () => close(e.id) }, e.name, h('small', {}, e.muscle))));
  show('');
  const name = h('input', { type: 'text', maxlength: 80, 'aria-label': 'New exercise name', placeholder: 'New exercise name' });
  const muscle = h('select', { 'aria-label': 'Muscle' }, MUSCLES.map(m => h('option', { value: m }, m)));
  const create = () => {
    const n = name.value.trim();
    if (!n) { name.focus(); return; }
    const same = allExercises().find(e => e.name.toLowerCase() === n.toLowerCase());
    if (same) return close(same.id);
    const id = `custom-${Date.now()}`;
    setExercise(id, { name: n, muscle: muscle.value, jump: ASSUMED_JUMP });
    close(id);
  };
  return [h('h2', {}, title),
    h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search exercises', oninput: e => show(e.target.value) }), list,
    h('details', {}, h('summary', {}, 'Add a new exercise'), name, muscle, btn('Create and use', create, 'primary')),
    h('div', { class: 'row end' }, btn('Cancel', () => close(null)))];
});

function exerciseSettings(id) {
  const e = getExercise(id);
  return dialog(close => {
    const name = h('input', { type: 'text', value: e.name, maxlength: 80 });
    const muscle = h('select', { value: e.muscle }, MUSCLES.map(m => h('option', { value: m, selected: m === e.muscle }, m)));
    const jump = h('input', { type: 'text', inputmode: 'decimal', value: e.jump });
    const bw = h('input', { type: 'checkbox', checked: e.bodyweight });
    const note = h('textarea', { rows: 2, maxlength: 500, placeholder: 'Seat height, cable setting…', value: e.note });
    const done = () => {
      const j = Number(jump.value.replace(',', '.'));
      if (!name.value.trim()) return name.focus();
      if (!(j > 0 && j <= 100)) { toast('Weight jump must be more than 0 and up to 100 lb.'); return jump.focus(); }
      const change = { name: name.value.trim(), muscle: muscle.value, bodyweight: bw.checked, note: note.value.trim() };
      if (j !== e.jump || state.exercises[id]?.jump !== undefined) change.jump = j;
      setExercise(id, change); close(true);
    };
    return [h('h2', {}, 'Exercise settings'), field('Name', name), field('Counts toward', muscle),
      field('Weight jump (lb)', jump), h('label', { class: 'check' }, bw, 'Bodyweight (weight is optional)'), field('Notes', note),
      h('div', { class: 'row end' }, btn('Cancel', () => close(null)), btn('Save', done, 'primary'))];
  }).then(ok => { if (ok) render(); });
}

// ---------- Train ----------
let tab = 'train', openSession = null, openWorkout = null, chartExercise = null;

function trainView() {
  if (state.active) return sessionView();
  const list = workouts(), { index, rest } = L.nextWorkout(list, state.sessions), next = list[index];
  return [
    h('h1', {}, 'Train'),
    loadProblem && h('p', { class: 'notice' }, loadProblem),
    h('section', { class: 'card hero' },
      rest === 'today' && h('p', { class: 'notice' }, 'Today is your rest day. The rotation starts again next.'),
      rest === 'tomorrow' && h('p', { class: 'notice' }, 'Rotation complete. Next is a rest day, then:'),
      h('p', { class: 'eyebrow' }, 'Up next'), h('h2', {}, next.name),
      h('p', { class: 'muted' }, `${plural(next.items.length, 'exercise')} · ${plural(next.items.reduce((n, i) => n + L.plannedSets(i.sets, state.deload), 0), 'set')}`),
      next.items.length ? btn('Start workout', () => start(next), 'primary big') : h('p', {}, 'Add exercises to this workout in the Program tab.'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state.deload, onchange: e => { state.deload = e.target.checked; save(); render(); } }),
        'Deload: same weights, half the sets')),
    h('h2', {}, 'Rotation'),
    h('ol', { class: 'rotation' }, list.map((w, i) => h('li', {},
      h('button', { type: 'button', class: `pick${i === index ? ' current' : ''}`, onclick: () => start(w), disabled: !w.items.length, 'aria-label': `Start ${w.name}` },
        w.name, h('small', {}, `${plural(totalSets(w), 'set')}${i === index ? ' · next' : ''}`)))),
    h('li', { class: 'rest' }, 'Rest')),
  ];
}
function start(w) {
  state.active = L.startSession(w, state.sessions, getExercise, state.deload);
  save(); render(true);
}

function sessionView() {
  const a = state.active;
  const done = a.entries.flatMap(e => e.sets).filter(s => s.done).length, all = a.entries.flatMap(e => e.sets).length;
  return [
    h('header', { class: 'session-head' }, h('div', {}, h('h1', {}, a.workoutName), h('p', { class: 'muted' }, `${niceDate(a.date)}${a.deload ? ' · Deload' : ''}`)),
      h('strong', { class: 'count', 'aria-label': `${done} of ${all} sets done` }, `${done}/${all}`)),
    a.entries.map((e, i) => entryCard(a, e, i)),
    btn('Add exercise for today', async () => {
      const id = await pickExercise('Add exercise for today');
      if (!id) return;
      a.entries.push(L.newEntry({ exerciseId: id, sets: 2, repMin: 8, repMax: 12 }, a.workoutId, state.sessions, getExercise, a.deload)); save(); render();
    }, 'wide'),
    btn('Finish workout', finish, 'primary big'),
    btn('Discard workout', async () => { if (await ask('Discard this workout?', 'Everything logged in it will be lost.', 'Discard', 'Keep going')) { state.active = null; save(); render(true); } }, 'quiet wide'),
  ];
}
async function finish() {
  const a = state.active, sets = a.entries.flatMap(e => e.sets), left = sets.filter(s => !s.done).length;
  if (left === sets.length) return void ask('Nothing logged yet', 'Tick at least one set with the ✓ button before finishing.', 'OK', null);
  if (left && !(await ask('Finish now?', `${plural(left, 'set')} not ticked. ${left === 1 ? 'It' : 'They'} will be left out.`, 'Finish', 'Keep going'))) return;
  const s = L.finishSession(a, getExercise);
  state.sessions.push(s); state.active = null; save(); render(true);
  toast(`${s.workoutName} saved: ${plural(s.entries.reduce((n, e) => n + e.sets.length, 0), 'set')}.`);
}

function entryCard(a, e, index) {
  const ex = getExercise(e.exerciseId), last = L.lastTime(state.sessions, a.workoutId, e.exerciseId);
  const aim = L.suggest(last, { sets: e.plannedSets, repMin: e.repMin, repMax: e.repMax }, ex, a.deload);
  let hint;
  if (aim.first) hint = ex.bodyweight ? `First time on this day. Leave weight blank for bodyweight, and aim for ${e.repMin}-${e.repMax} reps.`
    : `First time on this day. Pick a weight you can lift for ${e.repMin}-${e.repMax} reps.`;
  else if (aim.up) hint = `Every set hit ${e.repMax} last time. Go up ${ex.jump} lb.`;
  else hint = a.deload ? 'Deload: same weight as last time.' : `Match or beat last time (${niceDate(last.date).replace(/, \d{4}$/, '')}).`;
  const swap = async () => {
    const id = await pickExercise('Swap for today');
    if (!id || id === e.exerciseId) return;
    if (e.sets.some(s => s.done) && !(await ask('Swap this exercise?', 'Sets already ticked for it will be cleared.', 'Swap'))) return;
    a.entries[index] = L.newEntry({ exerciseId: id, sets: (e.sets.length || 1) * (a.deload ? 2 : 1), repMin: e.repMin, repMax: e.repMax }, a.workoutId, state.sessions, getExercise, a.deload);
    save(); render();
  };
  return h('section', { class: `card entry${e.sets.length && e.sets.every(s => s.done) ? ' complete' : ''}` },
    h('h2', {}, ex.name),
    h('p', { class: 'target' }, `${plural(e.plannedSets, 'set')} × ${e.repMin}-${e.repMax} reps`),
    h('p', { class: aim.up ? 'hint up' : 'hint' }, hint),
    ex.oneSide && h('p', { class: 'hint' }, "One side at a time: log your weaker side's reps."),
    ex.note && h('p', { class: 'note' }, ex.note),
    h('div', { class: 'set head' }, h('span', {}, 'Set'), h('span', {}, 'Last'), h('span', {}, ex.bodyweight ? '+ lb' : 'lb'), h('span', {}, 'Reps'), h('span', {})),
    e.sets.map((s, i) => setRow(e, ex, s, i, aim.first ? 'New' : last.sets[i] ? setText(last.sets[i], ex.bodyweight) : 'Extra')),
    h('div', { class: 'row' },
      btn('+ Set', () => { const p = e.sets.at(-1); e.sets.push({ weight: p?.weight || '', reps: '', done: false }); save(); render(); }, 'small'),
      btn('− Set', () => {
        if (e.sets.at(-1)?.done) return toast('Untick the last set first.');
        if (!e.sets.length) return;
        e.sets.pop(); save(); render();
      }, 'small'),
      btn('Swap', swap, 'small'), btn('Notes', () => exerciseSettings(e.exerciseId), 'small')));
}

function setRow(e, ex, s, i, lastText) {
  const n = i + 1;
  const input = (key, label, placeholder, mode) => h('input', {
    type: 'text', inputmode: mode, value: s[key], placeholder, disabled: s.done, 'aria-label': `${ex.name}, set ${n} ${label}`, autocomplete: 'off', maxlength: 7,
    oninput: ev => { s[key] = ev.target.value.replace(',', '.'); ev.target.classList.remove('bad'); save(); },
    onfocus: ev => ev.target.select(),
  });
  const w = input('weight', ex.bodyweight ? 'added weight' : 'weight', ex.bodyweight ? 'BW' : 'lb', 'decimal');
  const r = input('reps', 'reps', `${e.repMin}-${e.repMax}`, 'numeric');
  const tick = () => {
    if (s.done) { s.done = false; save(); return render(); }
    const v = L.readSet(s, ex.bodyweight);
    if (v.error) { const f = v.error === 'weight' ? w : r; f.classList.add('bad'); f.focus(); return toast(v.error === 'weight' ? 'Enter the weight you used.' : 'Enter the reps you did.'); }
    s.weight = ex.bodyweight && !v.weight ? '' : String(v.weight); s.reps = String(v.reps); s.done = true;
    e.sets.slice(i + 1).forEach(x => { if (!x.done && x.weight === '') x.weight = s.weight; }); // same weight carries to the next set
    save(); render();
  };
  return h('div', { class: `set${s.done ? ' done' : ''}` }, h('span', {}, n), h('span', { class: 'last' }, lastText), w, r,
    btn('✓', tick, 'tick', { 'aria-pressed': String(s.done), 'aria-label': `${ex.name}, set ${n} done` }));
}

// ---------- History ----------
function historyView() {
  const s = openSession && state.sessions.find(x => x.id === openSession);
  if (s) return editSession(s);
  const list = L.sorted(state.sessions).reverse();
  return [h('h1', {}, 'History'),
    list.length ? list.map(x => h('button', { type: 'button', class: 'pick', onclick: () => { openSession = x.id; render(true); } }, x.workoutName,
      h('small', {}, `${niceDate(x.date)} · ${plural(x.entries.reduce((n, e) => n + e.sets.length, 0), 'set')}${x.deload ? ' · Deload' : ''}`)))
      : h('p', { class: 'empty' }, 'No workouts yet. Your finished workouts will be listed here.')];
}
function editSession(s) {
  const change = (e, set, key) => ev => {
    const v = L.readSet({ weight: set.weight, reps: set.reps, [key]: ev.target.value.replace(',', '.') }, true);
    if (v.error) { ev.target.value = set[key]; return toast('That number is not valid, so it was not changed.'); }
    set[key] = v[key]; save(); toast('Saved.');
  };
  return [btn('‹ All workouts', () => { openSession = null; render(true); }, 'quiet'), h('h1', {}, s.workoutName), h('p', { class: 'muted' }, `${niceDate(s.date)}${s.deload ? ' · Deload' : ''}`),
    s.entries.map(e => h('section', { class: 'card' }, h('h2', {}, getExercise(e.exerciseId).name),
      h('div', { class: 'set edit head' }, h('span', {}, 'Set'), h('span', {}, 'lb'), h('span', {}, 'Reps'), h('span', {})),
      e.sets.map((x, i) => h('div', { class: 'set edit' }, h('span', {}, i + 1),
        h('input', { type: 'text', inputmode: 'decimal', value: x.weight, 'aria-label': `Set ${i + 1} weight`, onchange: change(e, x, 'weight') }),
        h('input', { type: 'text', inputmode: 'numeric', value: x.reps, 'aria-label': `Set ${i + 1} reps`, onchange: change(e, x, 'reps') }),
        btn('✕', async () => {
          if (!(await ask('Delete this set?', 'This cannot be undone.', 'Delete'))) return;
          e.sets.splice(i, 1); s.entries = s.entries.filter(y => y.sets.length);
          if (!s.entries.length) { state.sessions = state.sessions.filter(y => y !== s); openSession = null; }
          save(); render();
        }, 'tick', { 'aria-label': `Delete set ${i + 1}` }))),
      btn('+ Set', () => { e.sets.push({ ...e.sets.at(-1) }); save(); render(); }, 'small'))),
    btn('Delete workout', async () => {
      if (!(await ask('Delete this workout?', 'It will be removed from your history, charts and records. This cannot be undone.', 'Delete'))) return;
      state.sessions = state.sessions.filter(x => x !== s); openSession = null; save(); render(true);
    }, 'quiet wide')];
}

// ---------- Progress ----------
function lineChart(points, label) {
  const W = 340, H = 150, L0 = 38, R = 10, T = 12, B = 22, vals = points.map(p => p.v);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo === hi) { lo = Math.max(0, lo - 5); hi += 5; }
  const x = i => (points.length === 1 ? (L0 + W - R) / 2 : L0 + (i * (W - L0 - R)) / (points.length - 1));
  const y = v => T + ((hi - v) * (H - T - B)) / (hi - lo);
  const short = d => d.slice(5).replace('-', '/');
  const t = (px, py, s, anchor) => { const n = svg('text', { x: px, y: py, 'text-anchor': anchor }); n.textContent = s; return n; };
  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${label}: ${points.map(p => `${p.d} ${p.v}`).join(', ')}` },
    svg('line', { x1: L0, x2: W - R, y1: y(hi), y2: y(hi) }), svg('line', { x1: L0, x2: W - R, y1: y(lo), y2: y(lo) }),
    t(L0 - 5, y(hi) + 4, L.round(hi), 'end'), t(L0 - 5, y(lo) + 4, L.round(lo), 'end'),
    svg('polyline', { points: points.map((p, i) => `${x(i)},${y(p.v)}`).join(' ') }),
    ...points.map((p, i) => svg('circle', { cx: x(i), cy: y(p.v), r: 3.5 })));
  if (points.length === 1) g.append(t(x(0), H - 5, short(points[0].d), 'middle'));
  else g.append(t(L0, H - 5, short(points[0].d), 'start'), t(W - R, H - 5, short(points.at(-1).d), 'end'));
  return h('figure', {}, h('figcaption', {}, label), g);
}
function progressView() {
  const week = L.weeklySets(state.sessions, getExercise), plan = L.programSets(workouts(), getExercise);
  const logged = allExercises().filter(e => L.records(state.sessions, e.id));
  if (!logged.some(e => e.id === chartExercise)) chartExercise = logged[0]?.id || null;
  const bars = MUSCLES.filter(m => plan[m] || week[m]).map(m => {
    const did = week[m] || 0, goal = plan[m] || 0;
    return h('div', { class: 'bar' }, h('span', {}, m), h('div', { class: 'track' }, h('i', { style: `width:${goal ? Math.min(100, (did / goal) * 100) : 100}%` })), h('b', {}, `${did}/${goal}`));
  });
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const out = [h('h1', {}, 'Progress'),
    h('section', { class: 'card' }, h('h2', {}, 'Sets this week'), h('p', { class: 'muted' }, `${sum(week)} of ${sum(plan)} planned, Monday to Sunday`), bars)];
  if (!chartExercise) return [...out, h('section', { class: 'card' }, h('h2', {}, 'Charts and records'), h('p', { class: 'empty' }, 'These start with your first finished workout.'))];
  const ex = getExercise(chartExercise), hist = L.exerciseHistory(state.sessions, chartExercise), pr = L.records(state.sessions, chartExercise);
  const weights = hist.map(p => ({ d: p.date, v: p.weight })), max = hist.filter(p => p.e1rm).map(p => ({ d: p.date, v: p.e1rm }));
  return [...out, h('section', { class: 'card' }, h('h2', {}, 'Charts and records'),
    h('select', { 'aria-label': 'Exercise', onchange: e => { chartExercise = e.target.value; render(); } }, logged.map(e => h('option', { value: e.id, selected: e.id === chartExercise }, e.name))),
    h('dl', { class: 'records' },
      h('dt', {}, 'Heaviest set'), h('dd', {}, setText(pr.weight, ex.bodyweight)),
      pr.e1rm && [h('dt', {}, 'Best estimated max'), h('dd', {}, `${pr.e1rm.e1rm} lb`)],
      h('dt', {}, 'Most reps'), h('dd', {}, setText(pr.reps, ex.bodyweight))),
    weights.some(p => p.v) ? lineChart(weights, ex.bodyweight ? 'Top added weight (lb)' : 'Top weight (lb)') : lineChart(hist.map(p => ({ d: p.date, v: p.reps })), 'Most reps in a set'),
    max.length > 0 && lineChart(max, 'Estimated one-rep max (lb)'))];
}

// ---------- Program ----------
function programView() {
  const w = workouts().find(x => x.id === openWorkout);
  if (w) return editWorkout(w);
  const total = workouts().reduce((n, x) => n + totalSets(x), 0);
  return [h('h1', {}, 'Program'), h('p', { class: 'muted' }, `${plural(workouts().length, 'workout')} in rotation, then rest · ${total} sets`),
    workouts().map(x => h('button', { type: 'button', class: 'pick', onclick: () => { openWorkout = x.id; render(true); } }, x.name, h('small', {}, `${plural(x.items.length, 'exercise')} · ${plural(totalSets(x), 'set')}`))),
    h('section', { class: 'card' }, h('h2', {}, 'Exercise settings'), h('p', { class: 'muted' }, `Weight jumps are assumed to be ${ASSUMED_JUMP} lb until you change them.`),
      btn('Choose an exercise', async () => { const id = await pickExercise('Exercise settings'); if (id) exerciseSettings(id); }, 'wide')),
    state.workouts && btn('Reset workouts to the original split', async () => {
      if (await ask('Reset the workouts?', 'Your edits to the workouts will be lost. Logged workouts are kept.', 'Reset')) { state.workouts = null; save(); render(); }
    }, 'quiet wide')];
}
function editWorkout(w) {
  const edit = fn => editProgram(all => fn(all.find(x => x.id === w.id)));
  const num = (item, i, key, label, max) => h('label', { class: 'mini' }, h('span', {}, label), h('input', {
    type: 'text', inputmode: 'numeric', value: item[key], 'aria-label': `${getExercise(item.exerciseId).name} ${label}`,
    onchange: ev => {
      const v = Number(ev.target.value), t = { ...item, [key]: v };
      if (!Number.isInteger(v) || v < 1 || v > max) { toast(`Use a whole number from 1 to ${max}.`); return render(); }
      if (key === 'repMin' && v > item.repMax) t.repMax = v;
      if (key === 'repMax' && v < item.repMin) t.repMin = v;
      edit(x => { x.items[i] = t; });
    },
  }));
  return [btn('‹ All workouts', () => { openWorkout = null; render(true); }, 'quiet'),
    h('input', { class: 'title', type: 'text', value: w.name, maxlength: 60, 'aria-label': 'Workout name', onchange: ev => { const v = ev.target.value.trim(); if (v) edit(x => { x.name = v; }); else render(); } }),
    h('p', { class: 'muted' }, `${plural(totalSets(w), 'set')}. Changes apply from the next workout you start.`),
    w.items.map((item, i) => h('section', { class: 'card' }, h('h2', {}, `${i + 1}. ${getExercise(item.exerciseId).name}`),
      h('div', { class: 'row' }, num(item, i, 'sets', 'Sets', 20), num(item, i, 'repMin', 'Min reps', 100), num(item, i, 'repMax', 'Max reps', 100)),
      h('div', { class: 'row' },
        btn('↑', () => edit(x => { x.items.splice(i - 1, 0, ...x.items.splice(i, 1)); }), 'small', { disabled: i === 0, 'aria-label': 'Move up' }),
        btn('↓', () => edit(x => { x.items.splice(i + 1, 0, ...x.items.splice(i, 1)); }), 'small', { disabled: i === w.items.length - 1, 'aria-label': 'Move down' }),
        btn('Swap', async () => { const id = await pickExercise('Swap exercise'); if (id) edit(x => { x.items[i].exerciseId = id; }); }, 'small'),
        btn('Settings', () => exerciseSettings(item.exerciseId), 'small'),
        btn('Remove', async () => { if (await ask('Remove this exercise?', 'It leaves this workout only. Its logged history is kept.', 'Remove')) edit(x => { x.items.splice(i, 1); }); }, 'small')))),
    btn('Add exercise', async () => { const id = await pickExercise('Add exercise'); if (id) edit(x => { x.items.push({ exerciseId: id, sets: 2, repMin: 8, repMax: 12 }); }); }, 'primary wide')];
}

// ---------- Data ----------
function download(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function dataView() {
  const restore = async ev => {
    const file = ev.target.files[0]; ev.target.value = '';
    if (!file) return;
    try {
      const s = L.readBackup(await file.text());
      if (!(await ask('Restore this backup?', `It has ${plural(s.sessions.length, 'workout')} and replaces the ${state.sessions.length} on this phone.`, 'Restore'))) return;
      state = { ...blank(), sessions: s.sessions, workouts: s.workouts || null, exercises: s.exercises || {}, deload: !!s.deload, active: state.active };
      save(); render(); toast('Backup restored.');
    } catch (err) { toast(err.message); }
  };
  const { active, ...keep } = state;
  return [h('h1', {}, 'Data'), h('p', { class: 'muted' }, `${plural(state.sessions.length, 'workout')} saved on this phone only. Clearing Chrome's site data would erase them, so back up regularly.`),
    h('section', { class: 'card' }, h('h2', {}, 'Backup'), btn('Save a backup file', () => download(`lift-log-backup-${L.dateStr()}.json`, 'application/json', JSON.stringify({ app: 'lift-log', savedAt: new Date().toISOString(), state: keep })), 'primary wide'),
      h('label', { class: 'btn wide' }, 'Restore from a backup', h('input', { type: 'file', accept: '.json,application/json', class: 'hidden', onchange: restore }))),
    h('section', { class: 'card' }, h('h2', {}, 'Spreadsheet'), h('p', { class: 'muted' }, 'A CSV file with one row per set.'),
      btn('Export CSV', () => (state.sessions.length ? download(`lift-log-${L.dateStr()}.csv`, 'text/csv', '\ufeff' + L.toCSV(state.sessions)) : toast('Nothing to export yet.')), 'wide'))];
}

// ---------- screen, navigation, keep-awake ----------
const views = { train: trainView, history: historyView, progress: progressView, program: programView, data: dataView };
function render(toTop = false) {
  const main = document.getElementById('main'), y = scrollY;
  main.replaceChildren(...views[tab]().flat(9).filter(Boolean));
  scrollTo(0, toTop ? 0 : y);
  document.getElementById('nav').replaceChildren(...Object.keys(views).map(k => h('button', {
    type: 'button', 'aria-current': k === tab ? 'page' : null,
    onclick: () => { tab = k; openSession = openWorkout = null; render(true); },
  }, k[0].toUpperCase() + k.slice(1))));
  keepAwake();
}
let lock = null, asking = false;
async function keepAwake() {
  const want = tab === 'train' && !!state.active && document.visibilityState === 'visible';
  if (!want) { lock?.release(); lock = null; return; }
  if (lock || asking || !navigator.wakeLock) return;
  asking = true;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* low battery or not allowed */ }
  asking = false;
}
document.addEventListener('visibilitychange', keepAwake);

render();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
