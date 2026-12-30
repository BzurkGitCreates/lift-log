// Training rules. No screen code here, so every rule can be tested on its own.

const pad = n => String(n).padStart(2, '0');
export const dateStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (str, n) => { const [y, m, d] = str.split('-').map(Number); return dateStr(new Date(y, m - 1, d + n)); };
export const weekStart = str => { const [y, m, d] = str.split('-').map(Number); return addDays(str, -((new Date(y, m - 1, d).getDay() + 6) % 7)); };
export const round = n => Math.round(n * 100) / 100;

// Deload: half the sets, rounded up (3 become 2, 2 become 1).
export const plannedSets = (sets, deload) => (deload ? Math.ceil(sets / 2) : sets);

const byTime = (a, b) => (a.date === b.date ? (a.finishedAt || 0) - (b.finishedAt || 0) : a.date < b.date ? -1 : 1);
export const sorted = sessions => [...sessions].sort(byTime);

// "Last time" = the latest normal (non-deload) session of the SAME workout day,
// because one exercise can have different rep ranges on different days.
export function lastTime(sessions, workoutId, exerciseId) {
  for (const s of sorted(sessions).reverse()) {
    if (s.deload || s.workoutId !== workoutId) continue;
    const e = s.entries.find(x => x.exerciseId === exerciseId && x.sets.length);
    if (e) return { ...e, date: s.date };
  }
  return null;
}

// What to aim for today. With no history it returns no numbers at all.
export function suggest(last, item, exercise, deload = false) {
  if (!last) return { first: true, up: false, sets: [] };
  const n = last.sets.length;
  const up = !deload && n >= last.plannedSets && last.sets.every(s => s.reps >= item.repMax);
  const sets = Array.from({ length: Math.max(n, item.sets) }, (_, i) => {
    const s = last.sets[Math.min(i, n - 1)];
    return { weight: up ? round(s.weight + exercise.jump) : s.weight, reps: up ? item.repMin : s.reps };
  });
  return { first: false, up, sets };
}

// Next in the rotation, with the rest day after the final workout.
export function nextWorkout(workouts, sessions, today = dateStr()) {
  const done = sorted(sessions).filter(s => workouts.some(w => w.id === s.workoutId));
  const last = done.at(-1);
  if (!last) return { index: 0, rest: null };
  const i = workouts.findIndex(w => w.id === last.workoutId);
  let rest = null;
  if (i === workouts.length - 1) rest = last.date === today ? 'tomorrow' : last.date === addDays(today, -1) ? 'today' : null;
  return { index: (i + 1) % workouts.length, rest };
}

export function startSession(workout, sessions, getExercise, deload, now = new Date()) {
  return {
    id: String(now.getTime()), workoutId: workout.id, workoutName: workout.name,
    date: dateStr(now), startedAt: now.getTime(), deload,
    entries: workout.items.map(item => newEntry(item, workout.id, sessions, getExercise, deload)),
  };
}

export function newEntry(item, workoutId, sessions, getExercise, deload) {
  const last = lastTime(sessions, workoutId, item.exerciseId);
  const aim = suggest(last, item, getExercise(item.exerciseId), deload);
  const count = plannedSets(item.sets, deload);
  return {
    exerciseId: item.exerciseId, repMin: item.repMin, repMax: item.repMax, plannedSets: count,
    sets: Array.from({ length: count }, (_, i) => ({
      weight: aim.sets[i] ? String(aim.sets[i].weight) : '', reps: aim.sets[i] ? String(aim.sets[i].reps) : '', done: false,
    })),
  };
}

// Returns {weight, reps} or {error: 'weight' | 'reps'}. Blank weight is only allowed for bodyweight exercises.
export function readSet(set, bodyweight) {
  const w = String(set.weight).trim(), r = String(set.reps).trim();
  const weight = w === '' && bodyweight ? 0 : Number(w);
  if ((w === '' && !bodyweight) || !Number.isFinite(weight) || weight < 0 || weight > 5000) return { error: 'weight' };
  if (!/^\d{1,3}$/.test(r) || Number(r) < 1) return { error: 'reps' };
  return { weight, reps: Number(r) };
}

// Keeps only the sets that were ticked off.
export function finishSession(active, getExercise, now = new Date()) {
  const entries = active.entries.map(e => ({
    exerciseId: e.exerciseId, name: getExercise(e.exerciseId).name, repMin: e.repMin, repMax: e.repMax, plannedSets: e.plannedSets,
    sets: e.sets.filter(s => s.done).map(s => readSet(s, true)).filter(s => !s.error),
  })).filter(e => e.sets.length);
  return { ...active, entries, finishedAt: now.getTime() };
}

// Estimated one-rep max (Epley). None for bodyweight-only sets.
export const e1rm = (w, r) => (w > 0 && r > 0 ? (r === 1 ? w : Math.round(w * (1 + r / 30) * 10) / 10) : null);

export function exerciseHistory(sessions, exerciseId) {
  return sorted(sessions).flatMap(s => {
    const sets = s.entries.filter(e => e.exerciseId === exerciseId).flatMap(e => e.sets);
    if (!sets.length) return [];
    return [{
      date: s.date, workoutName: s.workoutName, sets,
      weight: Math.max(...sets.map(x => x.weight)),
      e1rm: Math.max(...sets.map(x => e1rm(x.weight, x.reps) || 0)) || null,
      reps: Math.max(...sets.map(x => x.reps)),
    }];
  });
}

export function records(sessions, exerciseId) {
  const all = exerciseHistory(sessions, exerciseId).flatMap(h => h.sets.map(s => ({ ...s, date: h.date, e1rm: e1rm(s.weight, s.reps) })));
  if (!all.length) return null;
  const best = f => all.reduce((a, b) => (f(b) > f(a) ? b : a));
  return {
    weight: best(s => s.weight * 1000 + s.reps),
    e1rm: best(s => s.e1rm || 0).e1rm ? best(s => s.e1rm || 0) : null,
    reps: best(s => s.reps * 10000 + s.weight),
  };
}

export function weeklySets(sessions, getExercise, today = dateStr()) {
  const from = weekStart(today), to = addDays(from, 6), out = {};
  for (const s of sessions) if (s.date >= from && s.date <= to)
    for (const e of s.entries) { const m = getExercise(e.exerciseId).muscle; out[m] = (out[m] || 0) + e.sets.length; }
  return out;
}

export function programSets(workouts, getExercise) {
  const out = {};
  for (const w of workouts) for (const i of w.items) { const m = getExercise(i.exerciseId).muscle; out[m] = (out[m] || 0) + i.sets; }
  return out;
}

const cell = v => {
  let s = String(v ?? '');
  if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; // stops spreadsheets running it as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function toCSV(sessions) {
  const rows = [['date', 'workout', 'exercise', 'set', 'weight_lb', 'reps', 'deload']];
  for (const s of sorted(sessions)) for (const e of s.entries) e.sets.forEach((x, i) =>
    rows.push([s.date, s.workoutName, e.name, i + 1, x.weight, x.reps, s.deload ? 'yes' : 'no']));
  return rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

// Throws a readable message if a backup file is not usable.
export function readBackup(textContent) {
  let b;
  try { b = JSON.parse(textContent); } catch { throw new Error('That file is not a Lift Log backup.'); }
  if (b?.app !== 'lift-log' || !b.state || !Array.isArray(b.state.sessions)) throw new Error('That file is not a Lift Log backup.');
  const okSession = s => s && typeof s.date === 'string' && typeof s.workoutId === 'string' && Array.isArray(s.entries)
    && s.entries.every(e => typeof e.exerciseId === 'string' && Array.isArray(e.sets) && e.sets.every(x => Number.isFinite(x.weight) && Number.isFinite(x.reps)));
  const okWorkouts = w => w === null || w === undefined || (Array.isArray(w) && w.length > 0 && w.every(d => d.id && d.name && Array.isArray(d.items)));
  if (!b.state.sessions.every(okSession) || !okWorkouts(b.state.workouts)) throw new Error('That backup looks damaged, so nothing was changed.');
  return b.state;
}
