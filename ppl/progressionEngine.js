(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PPL_PROGRESSION_ENGINE = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SCHEMA_VERSION = 1;
  var MAX_SETS_TARGET = 5;
  var REST_STEP_SEC = 15;
  var DEFAULT_MAX_DUMBBELL_KG = 10;

  function roundKg(val) {
    return Math.round(Number(val) * 100) / 100;
  }

  function createDefaultUserSettings() {
    return {
      maxDumbbellKg: DEFAULT_MAX_DUMBBELL_KG,
      dumbbellStepKg: 1,
      autoStartRestTimer: true
    };
  }

  function getVariantById(exercise, variantId) {
    if (!exercise || !Array.isArray(exercise.variants) || !exercise.variants.length) {
      return null;
    }
    var targetId = variantId || exercise.activeVariantId;
    for (var i = 0; i < exercise.variants.length; i++) {
      if (exercise.variants[i].id === targetId) return exercise.variants[i];
    }
    return exercise.variants[0];
  }

  function getEffectiveExerciseConfig(exercise, variant) {
    var v = variant && !variant.isGuideOnly ? variant : null;
    return {
      setsTarget: (v && typeof v.setsTarget === 'number') ? v.setsTarget : exercise.setsTarget,
      repMin: (v && typeof v.repMin === 'number') ? v.repMin : exercise.repMin,
      repMax: (v && typeof v.repMax === 'number') ? v.repMax : exercise.repMax,
      loadMode: (v && v.loadMode) ? v.loadMode : exercise.loadMode,
      defaultLoadKg: (v && typeof v.defaultLoadKg === 'number') ? v.defaultLoadKg : (exercise.defaultLoadKg || 0),
      maxKg: (v && v.maxKg !== undefined) ? v.maxKg : exercise.maxKg,
      isUnilateral: (v && typeof v.isUnilateral === 'boolean') ? v.isUnilateral : Boolean(exercise.isUnilateral),
      defaultRestSec: (v && typeof v.defaultRestSec === 'number') ? v.defaultRestSec : exercise.defaultRestSec,
      restMinFloorSec: (v && typeof v.restMinFloorSec === 'number') ? v.restMinFloorSec : exercise.restMinFloorSec,
      pauseCue: exercise.pauseCue || 'bottom'
    };
  }

  function createInitialExerciseState(exercise, variantId) {
    var v = getVariantById(exercise, variantId);
    var cfg = getEffectiveExerciseConfig(exercise, v);
    return {
      currentTargetLoadKg: cfg.defaultLoadKg,
      currentTargetSets: cfg.setsTarget,
      currentTargetRepMin: cfg.repMin,
      currentTargetRepMax: cfg.repMax,
      tempoStage: typeof exercise.tempoStageDefault === 'number' ? exercise.tempoStageDefault : 0,
      currentRestSec: cfg.defaultRestSec,
      activeVariantId: v ? v.id : (exercise.activeVariantId || 'default'),
      lastSessionDate: null,
      lastSetsSummary: '',
      lastSetsData: null,
      bestSet: null,
      pendingAdvice: null,
      lowPerformanceStreak: 0
    };
  }

  function createInitialAbsState(absSession) {
    var s = absSession || {};
    return {
      targetRounds: s.roundsMin || 2,
      roundsMax: s.roundsMax || 3,
      currentRoundRestSec: s.defaultRoundRestSec || 45,
      roundRestFloorSec: s.roundRestFloorSec || 30,
      bonusReps: 0,
      lastSessionDate: null,
      lastSummary: '',
      pendingAdvice: null,
      lowPerformanceStreak: 0
    };
  }

  function createInitialStore(workoutData) {
    var exState = {};
    var absSession = null;
    if (workoutData && Array.isArray(workoutData.SESSIONS)) {
      for (var i = 0; i < workoutData.SESSIONS.length; i++) {
        var session = workoutData.SESSIONS[i];
        if (session.trackingMode === 'circuit_rounds') {
          absSession = session;
          continue;
        }
        for (var j = 0; j < session.exercises.length; j++) {
          var exo = session.exercises[j];
          exState[exo.id] = createInitialExerciseState(exo, exo.activeVariantId);
        }
      }
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      userSettings: createDefaultUserSettings(),
      exerciseProgressState: exState,
      absCircuitState: createInitialAbsState(absSession),
      activeDraft: null,
      workoutHistory: []
    };
  }

  function getTempoLabel(tempoStage, pauseCue) {
    if (tempoStage === 1) return 'Descente 3 s';
    if (tempoStage === 2) {
      var pausePlace = pauseCue === 'top' ? 'pause 1–2 s en haut' : 'pause 1–2 s en bas';
      return 'Descente 3 s + ' + pausePlace;
    }
    return 'Tempo normal';
  }

  function getSetRepsPair(setItem, isUnilateral) {
    var baseReps = Math.max(0, Number(setItem.reps) || 0);
    if (isUnilateral) {
      var hasLeft = setItem.repsLeft !== undefined && setItem.repsLeft !== null;
      var hasRight = setItem.repsRight !== undefined && setItem.repsRight !== null;
      var left = hasLeft ? Math.max(0, Number(setItem.repsLeft) || 0) : baseReps;
      var right = hasRight ? Math.max(0, Number(setItem.repsRight) || 0) : baseReps;
      return { left: left, right: right, min: Math.min(left, right), max: Math.max(left, right) };
    }
    return { left: baseReps, right: baseReps, min: baseReps, max: baseReps };
  }

  function formatLoadLabel(loadKg, loadMode) {
    var kg = roundKg(loadKg);
    if (loadMode === 'bodyweight') {
      return kg > 0 ? ('PDC +' + kg + ' kg') : 'PDC';
    }
    if (loadMode === 'dumbbell_total_2h') {
      return kg + ' kg (2 mains)';
    }
    return kg + ' kg/main';
  }

  function formatPrLabel(bestSet, loadMode) {
    if (!bestSet) return '';
    var kg = roundKg(bestSet.loadKg || 0);
    var loadText = loadMode === 'bodyweight'
      ? (kg > 0 ? ('PDC +' + kg + ' kg') : 'PDC')
      : (loadMode === 'dumbbell_total_2h' ? (kg + ' kg (2M)') : (kg + ' kg/main'));
    return 'PR ' + loadText + ' × ' + bestSet.reps;
  }

  function formatSetsSummary(loggedSets, exercise, variant) {
    var cfg = getEffectiveExerciseConfig(exercise, variant);
    var completed = (loggedSets || []).filter(function (s) { return s && s.completed; });
    if (!completed.length) return '';
    var load = roundKg(completed[0].loadKg || 0);
    var loadPart = cfg.loadMode === 'bodyweight'
      ? (load > 0 ? ('PDC +' + load + ' kg') : 'PDC')
      : (load + ' kg');
    var repsParts = completed.map(function (s) {
      if (cfg.isUnilateral) {
        var pair = getSetRepsPair(s, true);
        if (pair.left !== pair.right) {
          return pair.left + 'G/' + pair.right + 'D';
        }
        return String(pair.left);
      }
      return String(Math.max(0, Number(s.reps) || 0));
    });
    return loadPart + ' × ' + repsParts.join(', ');
  }

  function computeBestSet(prevBest, loggedSets, exercise, variant) {
    var cfg = getEffectiveExerciseConfig(exercise, variant);
    var completed = (loggedSets || []).filter(function (s) { return s && s.completed; });
    var best = prevBest ? { loadKg: prevBest.loadKg, reps: prevBest.reps, score: prevBest.score, dateISO: prevBest.dateISO } : null;
    for (var i = 0; i < completed.length; i++) {
      var s = completed[i];
      var loadKg = roundKg(s.loadKg || 0);
      var pair = getSetRepsPair(s, cfg.isUnilateral);
      var repVal = cfg.isUnilateral ? pair.min : pair.left;
      var score = cfg.loadMode === 'bodyweight'
        ? (loadKg > 0 ? (1000 + loadKg * 100 + repVal) : repVal)
        : (loadKg * 100 + repVal);
      if (!best || score > best.score) {
        best = {
          loadKg: loadKg,
          reps: repVal,
          score: score,
          dateISO: s.dateISO || new Date().toISOString()
        };
      }
    }
    return best;
  }

  function getMaxKgForExercise(cfg, userSettings) {
    if (cfg.loadMode === 'bodyweight') return null;
    var userCap = (userSettings && typeof userSettings.maxDumbbellKg === 'number' && userSettings.maxDumbbellKg > 0)
      ? userSettings.maxDumbbellKg
      : DEFAULT_MAX_DUMBBELL_KG;
    if (typeof cfg.maxKg === 'number' && cfg.maxKg > 0) {
      return Math.min(cfg.maxKg, userCap);
    }
    return userCap;
  }

  function buildNextHarderVariantAdvice(exercise, state, nextVariantId) {
    var targetVariant = getVariantById(exercise, nextVariantId);
    if (!targetVariant) return null;

    if (nextVariantId === 'unilateral_1arm') {
      return {
        type: 'variant_up',
        level: 4,
        title: 'Passer en 1 bras (unilatéral)',
        message: '3×' + state.currentTargetRepMax + ' strictes validées à 2 mains ! Passe en unilatéral à 1 bras (départ 5 kg, tempo normal, repos 60 s).',
        patch: {
          activeVariantId: 'unilateral_1arm',
          currentTargetLoadKg: 5,
          tempoStage: 0,
          currentRestSec: targetVariant.defaultRestSec || 60
        }
      };
    }

    if (nextVariantId === 'bulgarian_split_squat') {
      var keptLoad = Math.max(8, Math.min(10, state.currentTargetLoadKg || 8));
      return {
        type: 'variant_up',
        level: 4,
        title: 'Passer au Squat Bulgare',
        message: 'Palier maximal validé au Split Squat ! Surélève le pied arrière sur le bord du lit (départ ' + keptLoad + ' kg/main, tempo normal).',
        patch: {
          activeVariantId: 'bulgarian_split_squat',
          currentTargetLoadKg: keptLoad,
          tempoStage: 0,
          currentRestSec: targetVariant.defaultRestSec || 90
        }
      };
    }

    if (nextVariantId === 'weighted_backpack_pushups') {
      var nextVest = roundKg((state.currentTargetLoadKg || 0) + 2);
      return {
        type: 'variant_up',
        level: 4,
        title: 'Passer aux pompes lestées (sac à dos)',
        message: 'Palier maximal validé au poids de corps ! Ajoute +' + nextVest + ' kg dans un sac à dos (tempo normal).',
        patch: {
          activeVariantId: 'weighted_backpack_pushups',
          currentTargetLoadKg: nextVest,
          tempoStage: 0,
          currentRestSec: state.currentRestSec
        }
      };
    }

    return {
      type: 'variant_up',
      level: 4,
      title: 'Variante plus difficile : ' + targetVariant.label,
      message: 'Palier maximal validé ! Passe à la variante « ' + targetVariant.label + ' ».',
      patch: {
        activeVariantId: targetVariant.id,
        tempoStage: 0,
        currentRestSec: targetVariant.defaultRestSec || state.currentRestSec
      }
    };
  }

  /**
   * Évalue la progression déterministe d'un exercice en fin de séance.
   * Retourne { status, shouldUpgrade, advice, nextLowPerformanceStreak, message }.
   * status: 'upgrade' | 'form_check' | 'maintain' | 'below_target' | 'deload_suggest' | 'incomplete'
   */
  function evaluateExerciseProgression(params) {
    var exercise = params.exercise;
    var state = params.state;
    var loggedSets = params.loggedSets || [];
    var cleanForm = params.cleanForm !== false;
    var userSettings = params.userSettings || createDefaultUserSettings();

    var variant = getVariantById(exercise, state.activeVariantId);
    var cfg = getEffectiveExerciseConfig(exercise, variant);
    var stepKg = (typeof userSettings.dumbbellStepKg === 'number' && userSettings.dumbbellStepKg > 0)
      ? userSettings.dumbbellStepKg
      : 1;

    var targetSets = state.currentTargetSets || cfg.setsTarget;
    var repMin = state.currentTargetRepMin || cfg.repMin;
    var repMax = state.currentTargetRepMax || cfg.repMax;
    var targetLoad = roundKg(state.currentTargetLoadKg || 0);
    var tempoStage = Number(state.tempoStage) || 0;
    var currentRestSec = Number(state.currentRestSec) || cfg.defaultRestSec;
    var restFloor = Number(cfg.restMinFloorSec) || 45;
    var prevStreak = Number(state.lowPerformanceStreak) || 0;

    var completed = loggedSets.filter(function (s) { return s && s.completed; });
    if (completed.length < targetSets) {
      return {
        status: 'incomplete',
        shouldUpgrade: false,
        advice: null,
        nextLowPerformanceStreak: prevStreak,
        message: 'Séance partielle (' + completed.length + '/' + targetSets + ' séries validées) : on garde le palier actuel.'
      };
    }

    var allAtOrAboveMax = true;
    var allAtOrAboveTargetLoad = true;
    var anyBelowMin = false;

    for (var i = 0; i < completed.length; i++) {
      var s = completed[i];
      var setLoad = roundKg(s.loadKg || 0);
      if (setLoad < targetLoad) {
        allAtOrAboveTargetLoad = false;
      }
      var pair = getSetRepsPair(s, cfg.isUnilateral);
      if (pair.min < repMax) {
        allAtOrAboveMax = false;
      }
      if (pair.min < repMin) {
        anyBelowMin = true;
      }
    }

    // Cas 1 : Bas de fourchette non atteint
    if (anyBelowMin) {
      var nextStreak = prevStreak + 1;
      if (nextStreak >= 2) {
        var deloadAdvice = null;
        if (cfg.loadMode !== 'bodyweight' && targetLoad > stepKg) {
          var lowerLoad = roundKg(Math.max(stepKg, targetLoad - stepKg));
          deloadAdvice = {
            type: 'deload',
            level: -1,
            title: 'Ajuster la charge (−' + stepKg + ' kg)',
            message: '2 séances sous ' + repMin + ' reps : descends calmement à ' + lowerLoad + ' kg pour retrouver une exécution propre.',
            patch: {
              currentTargetLoadKg: lowerLoad,
              lowPerformanceStreak: 0
            }
          };
        } else if (tempoStage > 0) {
          var lowerTempo = tempoStage - 1;
          deloadAdvice = {
            type: 'deload',
            level: -1,
            title: 'Simplifier le tempo',
            message: '2 séances sous ' + repMin + ' reps : repasse en « ' + getTempoLabel(lowerTempo, cfg.pauseCue) + ' » pour consolider.',
            patch: {
              tempoStage: lowerTempo,
              lowPerformanceStreak: 0
            }
          };
        } else if (cfg.loadMode === 'bodyweight' && targetLoad > 0) {
          var lowerWeight = roundKg(Math.max(0, targetLoad - stepKg));
          deloadAdvice = {
            type: 'deload',
            level: -1,
            title: 'Alléger le lest',
            message: '2 séances sous ' + repMin + ' reps : passe à ' + (lowerWeight > 0 ? ('+' + lowerWeight + ' kg') : 'PDC') + ' pour repartir proprement.',
            patch: {
              currentTargetLoadKg: lowerWeight,
              lowPerformanceStreak: 0
            }
          };
        }

        return {
          status: 'deload_suggest',
          shouldUpgrade: false,
          advice: deloadAdvice,
          nextLowPerformanceStreak: nextStreak,
          message: deloadAdvice
            ? deloadAdvice.message
            : '2 séances sous ' + repMin + ' reps : vérifie ta récupération et ton repos.'
        };
      }

      return {
        status: 'below_target',
        shouldUpgrade: false,
        advice: null,
        nextLowPerformanceStreak: nextStreak,
        message: 'Sous le bas de fourchette (' + repMin + ' reps) : garde la charge et vérifie le repos / la récupération.'
      };
    }

    // Cas 2 : Haut de fourchette atteint sur toutes les séries et à charge cible (ou supérieure)
    if (allAtOrAboveMax && allAtOrAboveTargetLoad) {
      if (!cleanForm) {
        return {
          status: 'form_check',
          shouldUpgrade: false,
          advice: null,
          nextLowPerformanceStreak: 0,
          message: 'Objectif reps atteint, valide d’abord une série propre avant de monter.'
        };
      }

      var maxKg = getMaxKgForExercise(cfg, userSettings);
      var isDumbbell = cfg.loadMode !== 'bodyweight';

      // Niveau 1 : Monter la charge si exercice haltères sous le plafond
      if (isDumbbell && maxKg !== null && targetLoad < maxKg) {
        var nextLoad = roundKg(Math.min(maxKg, targetLoad + stepKg));
        var nextTempoOnLoad = exercise.preserveTempoOnLoadUp ? tempoStage : 0;
        var tempoKeepNote = exercise.preserveTempoOnLoadUp && tempoStage > 0
          ? (' en gardant « ' + getTempoLabel(tempoStage, cfg.pauseCue) + ' »')
          : '';
        var loadAdvice = {
          type: 'load_up',
          level: 1,
          title: 'Monter à ' + formatLoadLabel(nextLoad, cfg.loadMode),
          message: targetSets + '×' + repMax + ' propres à ' + targetLoad + ' kg ! Passe à ' + formatLoadLabel(nextLoad, cfg.loadMode) + tempoKeepNote + ' (objectif : ' + targetSets + '×' + repMin + '–' + repMax + ').',
          patch: {
            currentTargetLoadKg: nextLoad,
            tempoStage: nextTempoOnLoad,
            lowPerformanceStreak: 0
          }
        };
        return {
          status: 'upgrade',
          shouldUpgrade: true,
          advice: loadAdvice,
          nextLowPerformanceStreak: 0,
          message: loadAdvice.message
        };
      }

      // Niveau 2 : Ralentir le tempo (plafond atteint ou PDC sans lest)
      if (tempoStage < 2) {
        var nextTempo = tempoStage + 1;
        var tempoTitle = nextTempo === 1 ? 'Tempo : descente 3 s' : 'Tempo strict : + pause 1–2 s';
        var pauseText = cfg.pauseCue === 'top' ? 'en contraction en haut' : 'en bas';
        var tempoMsg = nextTempo === 1
          ? 'Plafond atteint : garde la charge et ralentis la descente à 3 s sur toutes les reps.'
          : 'Top ! Ajoute en plus 1 à 2 s de pause ' + pauseText + '.';
        var tempoAdvice = {
          type: 'tempo_up',
          level: 2,
          title: tempoTitle,
          message: tempoMsg,
          patch: {
            tempoStage: nextTempo,
            lowPerformanceStreak: 0
          }
        };
        return {
          status: 'upgrade',
          shouldUpgrade: true,
          advice: tempoAdvice,
          nextLowPerformanceStreak: 0,
          message: tempoAdvice.message
        };
      }

      // Niveau 3 : Réduire le temps de repos (-15 s jusqu'au plancher)
      if (currentRestSec > restFloor) {
        var nextRest = Math.max(restFloor, currentRestSec - REST_STEP_SEC);
        var restAdvice = {
          type: 'rest_down',
          level: 3,
          title: 'Repos réduit à ' + nextRest + ' s',
          message: targetSets + '×' + repMax + ' en tempo strict ! Réduis le repos de ' + currentRestSec + ' s à ' + nextRest + ' s.',
          patch: {
            currentRestSec: nextRest,
            lowPerformanceStreak: 0
          }
        };
        return {
          status: 'upgrade',
          shouldUpgrade: true,
          advice: restAdvice,
          nextLowPerformanceStreak: 0,
          message: restAdvice.message
        };
      }

      // Niveau 4 : Variante plus dure si disponible (uniquement si on n'est pas déjà dessus)
      if (exercise.nextHarderVariantId && state.activeVariantId !== exercise.nextHarderVariantId) {
        var variantAdvice = buildNextHarderVariantAdvice(exercise, state, exercise.nextHarderVariantId);
        if (variantAdvice) {
          variantAdvice.patch.lowPerformanceStreak = 0;
          return {
            status: 'upgrade',
            shouldUpgrade: true,
            advice: variantAdvice,
            nextLowPerformanceStreak: 0,
            message: variantAdvice.message
          };
        }
      }

      // Niveau 4 bis : Ajouter +1 série (jusqu'à 5) ou +2 reps sur la fourchette
      if (targetSets < MAX_SETS_TARGET) {
        var nextSets = targetSets + 1;
        var setsAdvice = {
          type: 'sets_up',
          level: 4,
          title: 'Ajouter +1 série (' + nextSets + ' séries)',
          message: 'Palier maximal validé ! Passe de ' + targetSets + ' à ' + nextSets + ' séries.',
          patch: {
            currentTargetSets: nextSets,
            lowPerformanceStreak: 0
          }
        };
        return {
          status: 'upgrade',
          shouldUpgrade: true,
          advice: setsAdvice,
          nextLowPerformanceStreak: 0,
          message: setsAdvice.message
        };
      }

      var nextRepMin = repMin + 2;
      var nextRepMax = repMax + 2;
      var repsAdvice = {
        type: 'reps_up',
        level: 4,
        title: 'Fourchette +2 reps (' + nextRepMin + '–' + nextRepMax + ')',
        message: 'Volume max atteint (' + MAX_SETS_TARGET + ' séries) ! Passe à ' + nextRepMin + '–' + nextRepMax + ' reps' + (cfg.loadMode === 'bodyweight' ? ' ou ajoute du lest en sac à dos.' : '.'),
        patch: {
          currentTargetRepMin: nextRepMin,
          currentTargetRepMax: nextRepMax,
          lowPerformanceStreak: 0
        }
      };
      return {
        status: 'upgrade',
        shouldUpgrade: true,
        advice: repsAdvice,
        nextLowPerformanceStreak: 0,
        message: repsAdvice.message
      };
    }

    // Cas 3 : Dans la fourchette (repMin <= reps < repMax sur au moins une série)
    return {
      status: 'maintain',
      shouldUpgrade: false,
      advice: null,
      nextLowPerformanceStreak: 0,
      message: 'Solide ! Reste à ' + formatLoadLabel(targetLoad, cfg.loadMode) + ' et vise +1 rep sur ta série la plus faible.'
    };
  }

  /**
   * Évalue la progression du finisher Abdos (mode circuit_rounds).
   * 2 tours propres → 3 tours → repos 45 s → 30 s → +2 reps par mouvement.
   */
  function evaluateAbsCircuitProgression(params) {
    var cs = params.circuitState || createInitialAbsState();
    var completedRounds = Number(params.completedRounds) || 0;
    var usedRestSec = Number(params.roundRestSec !== undefined ? params.roundRestSec : cs.currentRoundRestSec) || 45;
    var cleanForm = params.cleanForm !== false;
    var floor = cs.roundRestFloorSec || 30;
    var roundsMax = cs.roundsMax || 3;

    if (completedRounds < cs.targetRounds) {
      return {
        status: 'incomplete',
        shouldUpgrade: false,
        advice: null,
        message: 'Circuit partiel (' + completedRounds + '/' + cs.targetRounds + ' tours) : on garde l’objectif actuel.'
      };
    }

    if (!cleanForm) {
      return {
        status: 'form_check',
        shouldUpgrade: false,
        advice: null,
        message: 'Tours validés ! Assure d’abord une exécution propre avant de monter le niveau.'
      };
    }

    if (cs.targetRounds < roundsMax) {
      var nextRounds = cs.targetRounds + 1;
      var roundAdvice = {
        type: 'abs_rounds_up',
        level: 1,
        title: 'Passer à ' + nextRounds + ' tours',
        message: cs.targetRounds + ' tours propres validés ! Passe à ' + nextRounds + ' tours (repos ' + usedRestSec + ' s).',
        patch: {
          targetRounds: nextRounds,
          lowPerformanceStreak: 0
        }
      };
      return {
        status: 'upgrade',
        shouldUpgrade: true,
        advice: roundAdvice,
        message: roundAdvice.message
      };
    }

    if (usedRestSec > floor) {
      var nextRest = Math.max(floor, usedRestSec - REST_STEP_SEC);
      var restAdvice = {
        type: 'abs_rest_down',
        level: 2,
        title: 'Repos circuit : ' + nextRest + ' s',
        message: roundsMax + ' tours propres à ' + usedRestSec + ' s ! Réduis le repos entre tours à ' + nextRest + ' s.',
        patch: {
          currentRoundRestSec: nextRest,
          lowPerformanceStreak: 0
        }
      };
      return {
        status: 'upgrade',
        shouldUpgrade: true,
        advice: restAdvice,
        message: restAdvice.message
      };
    }

    var nextBonus = (Number(cs.bonusReps) || 0) + 2;
    var repsAdvice = {
      type: 'abs_reps_up',
      level: 3,
      title: '+2 reps par mouvement',
      message: roundsMax + ' tours propres à ' + floor + ' s de repos ! Ajoute +2 reps sur chaque mouvement (bonus total : +' + nextBonus + ').',
      patch: {
        bonusReps: nextBonus,
        lowPerformanceStreak: 0
      }
    };
    return {
      status: 'upgrade',
      shouldUpgrade: true,
      advice: repsAdvice,
      message: repsAdvice.message
    };
  }

  function applyAdvicePatch(targetState, advice) {
    var next = Object.assign({}, targetState);
    if (advice && advice.patch) {
      var keys = Object.keys(advice.patch);
      for (var i = 0; i < keys.length; i++) {
        next[keys[i]] = advice.patch[keys[i]];
      }
    }
    next.pendingAdvice = null;
    return next;
  }

  function validateBackupPayload(rawJson) {
    var parsed;
    try {
      parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    } catch (e) {
      return { ok: false, error: 'JSON invalide.' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Format de sauvegarde non reconnu.' };
    }
    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      return { ok: false, error: 'Version de schéma incompatible (attendu : ' + SCHEMA_VERSION + ').' };
    }
    if (!parsed.userSettings || typeof parsed.userSettings !== 'object') {
      return { ok: false, error: 'Paramètres utilisateur manquants.' };
    }
    if (!parsed.exerciseProgressState || typeof parsed.exerciseProgressState !== 'object') {
      return { ok: false, error: 'État de progression des exercices manquant.' };
    }
    if (!Array.isArray(parsed.workoutHistory)) {
      return { ok: false, error: 'Historique de séances invalide.' };
    }

    var stepVal = Number(parsed.userSettings.dumbbellStepKg);
    var validStep = (stepVal === 0.5 || stepVal === 1 || stepVal === 2) ? stepVal : 1;
    var maxKg = Number(parsed.userSettings.maxDumbbellKg);

    return {
      ok: true,
      data: {
        schemaVersion: SCHEMA_VERSION,
        userSettings: {
          maxDumbbellKg: (!isNaN(maxKg) && maxKg >= 2 && maxKg <= 60) ? roundKg(maxKg) : DEFAULT_MAX_DUMBBELL_KG,
          dumbbellStepKg: validStep,
          autoStartRestTimer: parsed.userSettings.autoStartRestTimer !== false
        },
        exerciseProgressState: parsed.exerciseProgressState,
        absCircuitState: (parsed.absCircuitState && typeof parsed.absCircuitState === 'object')
          ? parsed.absCircuitState
          : createInitialAbsState(),
        activeDraft: (parsed.activeDraft && typeof parsed.activeDraft === 'object')
          ? parsed.activeDraft
          : null,
        workoutHistory: parsed.workoutHistory.slice(0, 200)
      }
    };
  }

  return {
    SCHEMA_VERSION: SCHEMA_VERSION,
    MAX_SETS_TARGET: MAX_SETS_TARGET,
    REST_STEP_SEC: REST_STEP_SEC,
    createDefaultUserSettings: createDefaultUserSettings,
    getVariantById: getVariantById,
    getEffectiveExerciseConfig: getEffectiveExerciseConfig,
    createInitialExerciseState: createInitialExerciseState,
    createInitialAbsState: createInitialAbsState,
    createInitialStore: createInitialStore,
    getTempoLabel: getTempoLabel,
    formatLoadLabel: formatLoadLabel,
    formatPrLabel: formatPrLabel,
    formatSetsSummary: formatSetsSummary,
    computeBestSet: computeBestSet,
    evaluateExerciseProgression: evaluateExerciseProgression,
    evaluateAbsCircuitProgression: evaluateAbsCircuitProgression,
    applyAdvicePatch: applyAdvicePatch,
    validateBackupPayload: validateBackupPayload
  };
}));
