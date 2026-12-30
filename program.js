// THE BUILT-IN PROGRAM
// Source: macro67.xlsx (MacroFactor "AP Program" export).
// This is the one file to edit to change the default split.
// You can also change everything inside the app (Program tab).

const JUMP = 5; // lb. Assumed until the real smallest jumps are known.

const ex = (name, muscle, extra = {}) => ({ name, muscle, jump: JUMP, bodyweight: false, oneSide: false, ...extra });
const oneSide = { oneSide: true };

// id: ex(name, muscle it counts toward)
const exercises = {
  'chest-press':    ex('Seated Plate-Loaded Machine Chest Press', 'Chest'),
  'incline-press':  ex('Seated Plate-Loaded Machine Incline Press', 'Chest'),
  'smith-incline':  ex('45° Incline Smith Machine Press', 'Chest'),
  'db-bench':       ex('Dumbbell Bench Press', 'Chest'),
  'cable-fly':      ex('Horizontal Cable Fly', 'Chest'),
  'low-fly':        ex('High-To-Low Cable Fly', 'Chest'),
  'shoulder-press': ex('Pin-Loaded Machine Shoulder Press', 'Front delts'),
  'lateral-raise':  ex('Single Arm High Cable Lateral Raise', 'Side delts', oneSide),
  'rear-delt':      ex('Single Arm Machine Rear Delt Fly', 'Rear delts', oneSide),
  'overhead-ext':   ex('Cable Rope Overhead Triceps Extension', 'Triceps'),
  'triceps-dip':    ex('Seated Pin-Loaded Machine Triceps Dip', 'Triceps'),
  'pushdown':       ex('Cable Rope Triceps Pushdown', 'Triceps'),
  'quinton':        ex('Quinton Press', 'Triceps'),
  'machine-row':    ex('Overhand Grip Plate-Loaded Machine Row', 'Back'),
  'wide-pulldown':  ex('Wide Grip Cable Lat Pulldown', 'Back'),
  'close-pulldown': ex('Neutral Close Grip Cable Lat Pulldown', 'Back'),
  'cable-row':      ex('Neutral Grip Cable Row', 'Back'),
  'db-row':         ex('Single Arm Dumbbell Row (Elbow-Out)', 'Back', oneSide),
  'pullover':       ex('Plate-Loaded Machine Pullover', 'Back'),
  'archer-row':     ex('Cable Archer Row', 'Back'),
  'bayesian':       ex('Single Arm Bayesian Curl', 'Biceps', oneSide),
  'bar-curl':       ex('Cable Straight Bar Biceps Curl', 'Biceps'),
  'reverse-curl':   ex('Cable Reverse Curl', 'Forearms'),
  'leg-press':      ex('45° Leg Press', 'Quads'),
  'hack-squat':     ex('Hack Squat', 'Quads'),
  'leg-ext':        ex('Leg Extension', 'Quads'),
  'seated-ham':     ex('Seated Hamstring Curl', 'Hamstrings'),
  'lying-ham':      ex('Lying Single Leg Hamstring Curl', 'Hamstrings', oneSide),
  'rdl':            ex('Lever-Arm Belt Squat Machine Romanian Deadlift', 'Hamstrings'),
  'abduction':      ex('Seated Machine Hip Abduction', 'Glutes'),
  'glute-kick':     ex('Cable Glute Kickback', 'Glutes', oneSide),
  'back-ext':       ex('Bodyweight Glute Ham Developer Back Extension', 'Glutes', { bodyweight: true }),
  'calf-raise':     ex('Standing Machine Calf Raise', 'Calves'),
  'crunch':         ex('Kneeling Cable Crunch', 'Abs'),
  'situp':          ex('Decline Weighted Sit-Up', 'Abs'),
};

const day = (id, name, rows) => ({
  id, name,
  items: rows.map(([exerciseId, sets, repMin, repMax]) => ({ exerciseId, sets, repMin, repMax })),
});

// Workouts in rotation order. After the last one comes a rest day.
// Each row: [exercise id, sets, lowest reps, highest reps]
const workouts = [
  day('anterior-a', 'Anterior A @ Pitt', [
    ['chest-press',    2, 8, 12],
    ['incline-press',  3, 8, 12],
    ['lateral-raise',  3, 8, 12],
    ['shoulder-press', 2, 8, 12],
    ['overhead-ext',   3, 8, 12],
    ['leg-press',      2, 8, 12],
    ['leg-ext',        3, 8, 12],
    ['crunch',         3, 10, 15],
  ]),
  day('posterior-a', 'Posterior A @ Pitt', [
    ['machine-row',    2, 8, 12],
    ['wide-pulldown',  2, 8, 12],
    ['cable-row',      2, 8, 12],
    ['bayesian',       2, 8, 12],
    ['reverse-curl',   3, 8, 12],
    ['seated-ham',     3, 8, 12],
    ['abduction',      2, 8, 12],
    ['calf-raise',     2, 12, 20],
  ]),
  day('anterior-b', 'Anterior B @ Pitt', [
    ['smith-incline',  2, 8, 12],
    ['cable-fly',      3, 10, 15],
    ['lateral-raise',  3, 10, 15],
    ['triceps-dip',    2, 8, 12],
    ['pushdown',       2, 10, 15],
    ['hack-squat',     2, 8, 12],
    ['leg-ext',        3, 10, 15],
    ['situp',          3, 10, 15],
  ]),
  day('posterior-b', 'Posterior B @ Pitt', [
    ['db-row',         2, 8, 12],
    ['pullover',       2, 8, 12],
    ['rear-delt',      2, 12, 15],
    ['bar-curl',       2, 8, 12],
    ['reverse-curl',   3, 8, 12],
    ['seated-ham',     3, 10, 15],
    ['glute-kick',     2, 10, 15],
    ['calf-raise',     2, 12, 20],
    ['rdl',            3, 8, 12],
  ]),
  day('anterior-c', 'Anterior C @ Pitt', [
    ['db-bench',       2, 8, 12],
    ['low-fly',        3, 8, 12],
    ['lateral-raise',  3, 8, 12],
    ['shoulder-press', 2, 8, 12],
    ['quinton',        2, 8, 12],
    ['overhead-ext',   3, 8, 12],
    ['leg-press',      2, 8, 12],
    ['leg-ext',        3, 8, 12],
    ['crunch',         3, 10, 15],
  ]),
  day('posterior-c', 'Posterior C @ Pitt', [
    ['machine-row',    2, 8, 12],
    ['close-pulldown', 2, 8, 12],
    ['archer-row',     3, 8, 12],
    ['bayesian',       2, 8, 12],
    ['reverse-curl',   2, 8, 12],
    ['lying-ham',      3, 8, 12],
    ['back-ext',       2, 10, 15],
    ['calf-raise',     2, 12, 20],
    ['glute-kick',     2, 8, 12],
  ]),
];

export const MUSCLES = ['Chest', 'Back', 'Front delts', 'Side delts', 'Rear delts', 'Biceps', 'Triceps',
  'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs'];
export const ASSUMED_JUMP = JUMP;
export const PROGRAM = { name: 'AP Program', exercises, workouts };
