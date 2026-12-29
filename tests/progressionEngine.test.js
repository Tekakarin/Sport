'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const DATA = require('../ppl/workoutData.js');
const ENGINE = require('../ppl/progressionEngine.js');

const ROOT = path.resolve(__dirname, '..');

function makeSets(repsArr, loadKg, extra = {}) {
  return repsArr.map((reps, i) => ({
    setIndex: i + 1,
    reps,
    repsLeft: extra.repsLeft ? extra.repsLeft[i] : reps,
    repsRight: extra.repsRight ? extra.repsRight[i] : reps,
    loadKg,
    completed: extra.completed ? extra.completed[i] : true
  }));
}

test('1. Montée de charge quand charge < 10 kg et toutes les séries atteignent repMax', () => {
  const exo = DATA.EXERCISE_MAP.push_shoulder_press; // 3x10-12, max 10 kg
  const state = Object.assign(ENGINE.createInitialExerciseState(exo), {
    currentTargetLoadKg: 8,
    tempoStage: 1
  });
  const res = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state,
    loggedSets: makeSets([12, 12, 12], 8),
    cleanForm: true,
    userSettings: { maxDumbbellKg: 10, dumbbellStepKg: 1, autoStartRestTimer: true }
  });

  assert.equal(res.status, 'upgrade');
  assert.equal(res.shouldUpgrade, true);
  assert.equal(res.advice.type, 'load_up');
  assert.equal(res.advice.level, 1);
  assert.equal(res.advice.patch.currentTargetLoadKg, 9);
  assert.equal(res.advice.patch.tempoStage, 0);

  // Pas de 2 kg respecté et plafonné à 10 kg
  const resStep2 = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state: Object.assign({}, state, { currentTargetLoadKg: 9 }),
    loggedSets: makeSets([12, 12, 12], 9),
    cleanForm: true,
    userSettings: { maxDumbbellKg: 10, dumbbellStepKg: 2, autoStartRestTimer: true }
  });
  assert.equal(resStep2.advice.patch.currentTargetLoadKg, 10);
});

test('2. Passage en tempoStage = 1 puis 2 au plafond 10 kg', () => {
  const exo = DATA.EXERCISE_MAP.pull_bicep_curl; // 3x10-12, max 10 kg
  const st0 = Object.assign(ENGINE.createInitialExerciseState(exo), {
    currentTargetLoadKg: 10,
    tempoStage: 0
  });
  const r1 = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state: st0,
    loggedSets: makeSets([12, 12, 12], 10),
    cleanForm: true,
    userSettings: ENGINE.createDefaultUserSettings()
  });
  assert.equal(r1.status, 'upgrade');
  assert.equal(r1.advice.type, 'tempo_up');
  assert.equal(r1.advice.patch.tempoStage, 1);

  const st1 = ENGINE.applyAdvicePatch(st0, r1.advice);
  assert.equal(st1.tempoStage, 1);

  const r2 = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state: st1,
    loggedSets: makeSets([12, 12, 12], 10),
    cleanForm: true,
    userSettings: ENGINE.createDefaultUserSettings()
  });
  assert.equal(r2.status, 'upgrade');
  assert.equal(r2.advice.type, 'tempo_up');
  assert.equal(r2.advice.patch.tempoStage, 2);
  assert.match(r2.advice.message, /pause/i);
});

test('3. Réduction du repos de 15 s jusqu’au plancher (60 s poly / 45 s isolation)', () => {
  // Polyarticulaire : 90 -> 75 -> 60 -> plus bas interdit
  const poly = DATA.EXERCISE_MAP.legs_squat_dumbbells; // rest 90, floor 60
  let stPoly = Object.assign(ENGINE.createInitialExerciseState(poly), {
    currentTargetLoadKg: 10,
    tempoStage: 2,
    currentRestSec: 90
  });
  let rp1 = ENGINE.evaluateExerciseProgression({
    exercise: poly,
    state: stPoly,
    loggedSets: makeSets([20, 20, 20], 10),
    cleanForm: true
  });
  assert.equal(rp1.advice.type, 'rest_down');
  assert.equal(rp1.advice.patch.currentRestSec, 75);

  stPoly = ENGINE.applyAdvicePatch(stPoly, rp1.advice);
  let rp2 = ENGINE.evaluateExerciseProgression({
    exercise: poly,
    state: stPoly,
    loggedSets: makeSets([20, 20, 20], 10),
    cleanForm: true
  });
  assert.equal(rp2.advice.type, 'rest_down');
  assert.equal(rp2.advice.patch.currentRestSec, 60);

  // Au plancher 60 s : ne passe pas à 45 s, propose +1 série
  stPoly = ENGINE.applyAdvicePatch(stPoly, rp2.advice);
  let rp3 = ENGINE.evaluateExerciseProgression({
    exercise: poly,
    state: stPoly,
    loggedSets: makeSets([20, 20, 20], 10),
    cleanForm: true
  });
  assert.equal(rp3.advice.type, 'sets_up');
  assert.equal(rp3.advice.patch.currentTargetSets, 4);

  // Isolation : 60 -> 45 -> ne descend pas sous 45 s
  const iso = DATA.EXERCISE_MAP.pull_reverse_curl; // rest 60, floor 45
  let stIso = Object.assign(ENGINE.createInitialExerciseState(iso), {
    currentTargetLoadKg: 10,
    tempoStage: 2,
    currentRestSec: 60
  });
  const ri1 = ENGINE.evaluateExerciseProgression({
    exercise: iso,
    state: stIso,
    loggedSets: makeSets([12, 12, 12], 10),
    cleanForm: true
  });
  assert.equal(ri1.advice.type, 'rest_down');
  assert.equal(ri1.advice.patch.currentRestSec, 45);

  stIso = ENGINE.applyAdvicePatch(stIso, ri1.advice);
  const ri2 = ENGINE.evaluateExerciseProgression({
    exercise: iso,
    state: stIso,
    loggedSets: makeSets([12, 12, 12], 10),
    cleanForm: true
  });
  assert.notEqual(ri2.advice.type, 'rest_down');
  assert.equal(ri2.advice.type, 'sets_up');
});

test('4. Bascule vers la variante supérieure (Triceps 2 mains -> 1 bras, Split Squat -> Bulgare)', () => {
  const tri = DATA.EXERCISE_MAP.push_overhead_triceps;
  const stTri = Object.assign(ENGINE.createInitialExerciseState(tri), {
    currentTargetLoadKg: 10,
    tempoStage: 2,
    currentRestSec: 45,
    activeVariantId: 'two_hands'
  });
  const rTri = ENGINE.evaluateExerciseProgression({
    exercise: tri,
    state: stTri,
    loggedSets: makeSets([15, 15, 15], 10),
    cleanForm: true
  });
  assert.equal(rTri.status, 'upgrade');
  assert.equal(rTri.advice.type, 'variant_up');
  assert.equal(rTri.advice.patch.activeVariantId, 'unilateral_1arm');
  assert.equal(rTri.advice.patch.currentTargetLoadKg, 5);
  assert.equal(rTri.advice.patch.tempoStage, 0);

  const split = DATA.EXERCISE_MAP.legs_split_squat;
  const stSplit = Object.assign(ENGINE.createInitialExerciseState(split), {
    currentTargetLoadKg: 10,
    tempoStage: 2,
    currentRestSec: 60,
    activeVariantId: 'split_squat'
  });
  const rSplit = ENGINE.evaluateExerciseProgression({
    exercise: split,
    state: stSplit,
    loggedSets: makeSets([12, 12, 12], 10, { repsLeft: [12, 12, 12], repsRight: [12, 12, 12] }),
    cleanForm: true
  });
  assert.equal(rSplit.status, 'upgrade');
  assert.equal(rSplit.advice.type, 'variant_up');
  assert.equal(rSplit.advice.patch.activeVariantId, 'bulgarian_split_squat');
  assert.equal(rSplit.advice.patch.tempoStage, 0);
  assert.equal(rSplit.advice.patch.currentTargetLoadKg, 10);
});

test('5. Non-déclenchement (série sous repMax, cleanForm false, un seul côté G/D échoue, charge inférieure)', () => {
  const exo = DATA.EXERCISE_MAP.push_shoulder_press;
  const st = Object.assign(ENGINE.createInitialExerciseState(exo), { currentTargetLoadKg: 8 });

  // Une seule série sous repMax
  const rOneShort = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state: st,
    loggedSets: makeSets([12, 12, 11], 8),
    cleanForm: true
  });
  assert.equal(rOneShort.shouldUpgrade, false);
  assert.equal(rOneShort.status, 'maintain');

  // Technique non propre
  const rBadForm = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state: st,
    loggedSets: makeSets([12, 12, 12], 8),
    cleanForm: false
  });
  assert.equal(rBadForm.shouldUpgrade, false);
  assert.equal(rBadForm.status, 'form_check');
  assert.match(rBadForm.message, /propre/i);

  // Charge utilisée < cible
  const rLowLoad = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state: st,
    loggedSets: makeSets([12, 12, 12], 7),
    cleanForm: true
  });
  assert.equal(rLowLoad.shouldUpgrade, false);

  // Unilatéral : G OK (12), D échoue (11)
  const uni = DATA.EXERCISE_MAP.legs_rdl_bstance;
  const stUni = Object.assign(ENGINE.createInitialExerciseState(uni), { currentTargetLoadKg: 10 });
  const rUniFail = ENGINE.evaluateExerciseProgression({
    exercise: uni,
    state: stUni,
    loggedSets: makeSets([12, 12, 12], 10, { repsLeft: [12, 12, 12], repsRight: [12, 11, 12] }),
    cleanForm: true
  });
  assert.equal(rUniFail.shouldUpgrade, false);
  assert.equal(rUniFail.status, 'maintain');
});

test('6. Persistance activeDraft, validation backup JSON et progression circuit Abdos', () => {
  // Simulation sauvegarde / restauration d'un activeDraft interrompu
  const store = ENGINE.createInitialStore(DATA);
  store.activeDraft = {
    sessionId: 'push',
    startedAtISO: '2026-12-29T12:00:00.000Z',
    exercises: {
      push_shoulder_press: {
        cleanForm: true,
        sets: makeSets([12, 11, 10], 8, { completed: [true, true, false] })
      }
    }
  };
  const serialized = JSON.stringify(store);
  const restored = ENGINE.validateBackupPayload(serialized);
  assert.equal(restored.ok, true);
  assert.equal(restored.data.schemaVersion, 1);
  assert.equal(restored.data.activeDraft.sessionId, 'push');
  assert.equal(restored.data.activeDraft.exercises.push_shoulder_press.sets[1].completed, true);
  assert.equal(restored.data.activeDraft.exercises.push_shoulder_press.sets[2].completed, false);

  // Backup corrompu rejeté proprement
  assert.equal(ENGINE.validateBackupPayload('{not-json').ok, false);
  assert.equal(ENGINE.validateBackupPayload(JSON.stringify({ schemaVersion: 99 })).ok, false);

  // Progression circuit Abdos : 2 tours -> 3 tours -> repos 30 s -> +2 reps
  let abs = ENGINE.createInitialAbsState(DATA.SESSION_MAP.abs);
  assert.equal(abs.targetRounds, 2);
  assert.equal(abs.currentRoundRestSec, 45);

  const a1 = ENGINE.evaluateAbsCircuitProgression({ circuitState: abs, completedRounds: 2, roundRestSec: 45, cleanForm: true });
  assert.equal(a1.advice.type, 'abs_rounds_up');
  assert.equal(a1.advice.patch.targetRounds, 3);
  abs = ENGINE.applyAdvicePatch(abs, a1.advice);

  const a2 = ENGINE.evaluateAbsCircuitProgression({ circuitState: abs, completedRounds: 3, roundRestSec: 45, cleanForm: true });
  assert.equal(a2.advice.type, 'abs_rest_down');
  assert.equal(a2.advice.patch.currentRoundRestSec, 30);
  abs = ENGINE.applyAdvicePatch(abs, a2.advice);

  const a3 = ENGINE.evaluateAbsCircuitProgression({ circuitState: abs, completedRounds: 3, roundRestSec: 30, cleanForm: true });
  assert.equal(a3.advice.type, 'abs_reps_up');
  assert.equal(a3.advice.patch.bonusReps, 2);
});

test('7. Streak de sous-performance : 1 séance neutre puis deload_suggest à 2 consécutives', () => {
  const exo = DATA.EXERCISE_MAP.pull_bicep_curl; // repMin 10
  const st0 = Object.assign(ENGINE.createInitialExerciseState(exo), { currentTargetLoadKg: 8, lowPerformanceStreak: 0 });
  const r1 = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state: st0,
    loggedSets: makeSets([9, 9, 8], 8),
    cleanForm: true
  });
  assert.equal(r1.status, 'below_target');
  assert.equal(r1.advice, null);
  assert.equal(r1.nextLowPerformanceStreak, 1);

  const st1 = Object.assign({}, st0, { lowPerformanceStreak: r1.nextLowPerformanceStreak });
  const r2 = ENGINE.evaluateExerciseProgression({
    exercise: exo,
    state: st1,
    loggedSets: makeSets([8, 8, 7], 8),
    cleanForm: true
  });
  assert.equal(r2.status, 'deload_suggest');
  assert.equal(r2.advice.type, 'deload');
  assert.equal(r2.advice.patch.currentTargetLoadKg, 7);
});

test('8. Tous les videoFile référencés dans workoutData.js existent et ne sont pas vides', () => {
  const checked = new Set();
  for (const session of DATA.SESSIONS) {
    for (const exo of session.exercises) {
      assert.ok(exo.videoFile, `Exercice sans vidéo : ${exo.id}`);
      checked.add(exo.videoFile);
      if (Array.isArray(exo.variants)) {
        for (const v of exo.variants) {
          assert.ok(v.videoFile, `Variante sans vidéo : ${exo.id}/${v.id}`);
          checked.add(v.videoFile);
        }
      }
    }
  }
  assert.equal(checked.size, 27);
  for (const rel of checked) {
    const abs = path.join(ROOT, rel);
    assert.equal(fs.existsSync(abs), true, `Clip manquant : ${rel}`);
    const stat = fs.statSync(abs);
    assert.ok(stat.size > 10_000, `Clip trop petit/vide : ${rel} (${stat.size} bytes)`);
  }
});

test('9. Correctifs audit : preserveTempoOnLoadUp, alignement tempoStageDefault, lest pompes surélevées, formatPrLabel', () => {
  // Floor Flyes conserve sa descente 3 s (tempoStage = 1) quand la charge monte de 6 à 7 kg
  const fly = DATA.EXERCISE_MAP.push_floor_flyes;
  assert.equal(fly.tempoStageDefault, 1);
  assert.equal(fly.preserveTempoOnLoadUp, true);
  const stFly = ENGINE.createInitialExerciseState(fly);
  const rFly = ENGINE.evaluateExerciseProgression({
    exercise: fly,
    state: stFly,
    loggedSets: makeSets([15, 15, 15], 6),
    cleanForm: true,
    userSettings: ENGINE.createDefaultUserSettings()
  });
  assert.equal(rFly.advice.type, 'load_up');
  assert.equal(rFly.advice.patch.currentTargetLoadKg, 7);
  assert.equal(rFly.advice.patch.tempoStage, 1);

  // Exercices dont la consigne inclut déjà tempo lent + pause démarrent à tempoStageDefault = 2
  for (const id of ['push_classic_pushups', 'pull_row_close', 'legs_squat_dumbbells', 'legs_glute_bridge', 'legs_calf_raise']) {
    assert.equal(DATA.EXERCISE_MAP[id].tempoStageDefault, 2, `${id} devrait démarrer à tempoStageDefault=2`);
  }

  // Pompes pieds surélevés proposent bien la variante lest sac à dos au palier max
  const elev = DATA.EXERCISE_MAP.push_elevated_pushups;
  const stElev = Object.assign(ENGINE.createInitialExerciseState(elev), {
    tempoStage: 2,
    currentRestSec: elev.restMinFloorSec
  });
  const rElev = ENGINE.evaluateExerciseProgression({
    exercise: elev,
    state: stElev,
    loggedSets: makeSets([12, 12, 12], 0),
    cleanForm: true
  });
  assert.equal(rElev.advice.type, 'variant_up');
  assert.equal(rElev.advice.patch.activeVariantId, 'weighted_backpack_pushups');
  assert.equal(rElev.advice.patch.currentTargetLoadKg, 2);

  // PR label explicite selon loadMode
  assert.equal(ENGINE.formatPrLabel({ loadKg: 10, reps: 12 }, 'dumbbell_per_hand'), 'PR 10 kg/main × 12');
  assert.equal(ENGINE.formatPrLabel({ loadKg: 10, reps: 15 }, 'dumbbell_total_2h'), 'PR 10 kg (2M) × 15');
  assert.equal(ENGINE.formatPrLabel({ loadKg: 0, reps: 15 }, 'bodyweight'), 'PR PDC × 15');
  assert.equal(ENGINE.formatPrLabel({ loadKg: 2, reps: 12 }, 'bodyweight'), 'PR PDC +2 kg × 12');
});
