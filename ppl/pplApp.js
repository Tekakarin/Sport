(function () {
  'use strict';

  var DATA = window.PPL_WORKOUT_DATA;
  var ENGINE = window.PPL_PROGRESSION_ENGINE;
  if (!DATA || !ENGINE) return;

  var STORE_KEY = 'ppl_routine_store_v1';
  var SPEED_OPTIONS = [0.5, 0.75, 1];

  var store = loadStore();
  var ui = {
    activeTab: (store.activeDraft && DATA.SESSION_MAP[store.activeDraft.sessionId])
      ? store.activeDraft.sessionId
      : 'push',
    planOpen: false,
    openVideoIds: {},
    videoRates: {},
    openHistoryIds: {},
    unilatSplitIds: {},
    cleanFormMap: {},
    lastRecapItems: [],
    lastRecapTitle: '',
    lastRecapDurationSec: 0,
    lastRecapSessionId: '',
    resetArmed: false,
    resetArmTimer: null,
    settingsMsg: '',
    settingsMsgError: false,
    modalVideoFile: null,
    modalVideoTitle: '',
    modalVideoRate: 1
  };

  var restTimer = {
    active: false,
    paused: false,
    label: '',
    totalSec: 60,
    remainingSec: 60,
    endTs: 0,
    intervalId: null
  };

  var draftSessionMap = {};
  var audioCtx = null;

  /* ---------- Storage ---------- */
  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var validated = ENGINE.validateBackupPayload(raw);
        if (validated.ok) {
          return mergeMissingExercises(validated.data);
        }
      }
    } catch (e) {}
    return ENGINE.createInitialStore(DATA);
  }

  function mergeMissingExercises(loaded) {
    var fresh = ENGINE.createInitialStore(DATA);
    var keys = Object.keys(fresh.exerciseProgressState);
    for (var i = 0; i < keys.length; i++) {
      var id = keys[i];
      if (!loaded.exerciseProgressState[id]) {
        loaded.exerciseProgressState[id] = fresh.exerciseProgressState[id];
      }
    }
    if (!loaded.absCircuitState) {
      loaded.absCircuitState = fresh.absCircuitState;
    }
    if (!loaded.userSettings) {
      loaded.userSettings = fresh.userSettings;
    }
    return loaded;
  }

  function saveStore() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  /* ---------- Helpers ---------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function roundKg(v) {
    return Math.round(Number(v) * 100) / 100;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function fmtSec(sec) {
    var s = Math.max(0, Math.ceil(Number(sec) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m > 0 ? (m + ':' + pad2(r)) : (r + ' s');
  }

  function fmtDuration(sec) {
    var s = Math.max(1, Math.round(Number(sec) || 1));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m > 0 ? (m + ' min ' + pad2(r) + ' s') : (r + ' s');
  }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    return d.getDate() + ' ' + months[d.getMonth()] + ' · ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function getExState(exo) {
    if (!store.exerciseProgressState[exo.id]) {
      store.exerciseProgressState[exo.id] = ENGINE.createInitialExerciseState(exo, exo.activeVariantId);
    }
    return store.exerciseProgressState[exo.id];
  }

  function getActiveVariant(exo) {
    var st = getExState(exo);
    return ENGINE.getVariantById(exo, st.activeVariantId);
  }

  function getEffCfg(exo) {
    return ENGINE.getEffectiveExerciseConfig(exo, getActiveVariant(exo));
  }

  /* ---------- Audio ---------- */
  function initAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
    } catch (e) {}
  }

  function playRestDoneSound() {
    try {
      initAudio();
      if (audioCtx) {
        var now = audioCtx.currentTime;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1174.66, now + 0.14);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.32, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.4);
      }
      if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
    } catch (e) {}
  }

  /* ---------- Draft Management ---------- */
  function buildDefaultSetsForExercise(exo) {
    var st = getExState(exo);
    var cfg = getEffCfg(exo);
    var count = st.currentTargetSets || cfg.setsTarget;
    var defaultLoad = roundKg(st.currentTargetLoadKg !== undefined ? st.currentTargetLoadKg : cfg.defaultLoadKg);
    var defaultReps = st.currentTargetRepMin || cfg.repMin;
    var sets = [];
    for (var i = 0; i < count; i++) {
      var prev = (Array.isArray(st.lastSetsData) && st.lastSetsData[i]) ? st.lastSetsData[i] : null;
      var repsVal = prev && Number(prev.reps) > 0 ? Number(prev.reps) : defaultReps;
      var repsL = prev && prev.repsLeft != null ? Number(prev.repsLeft) : repsVal;
      var repsR = prev && prev.repsRight != null ? Number(prev.repsRight) : repsVal;
      sets.push({
        setIndex: i + 1,
        reps: repsVal,
        repsLeft: repsL,
        repsRight: repsR,
        loadKg: defaultLoad,
        completed: false
      });
    }
    return sets;
  }

  function ensureWorkingDraft(sessionId) {
    if (store.activeDraft && store.activeDraft.sessionId === sessionId) {
      draftSessionMap[sessionId] = store.activeDraft;
      return store.activeDraft;
    }
    if (draftSessionMap[sessionId]) {
      return draftSessionMap[sessionId];
    }
    var session = DATA.SESSION_MAP[sessionId];
    if (!session) return null;

    var draft;
    if (session.trackingMode === 'circuit_rounds') {
      var absSt = store.absCircuitState;
      draft = {
        sessionId: 'abs',
        startedAtISO: new Date().toISOString(),
        completedRounds: 0,
        roundChecks: [false, false, false],
        cleanForm: true,
        roundRestSec: absSt.currentRoundRestSec || 45
      };
    } else {
      var exDrafts = {};
      for (var i = 0; i < session.exercises.length; i++) {
        var exo = session.exercises[i];
        exDrafts[exo.id] = {
          cleanForm: true,
          sets: buildDefaultSetsForExercise(exo)
        };
      }
      draft = {
        sessionId: sessionId,
        startedAtISO: new Date().toISOString(),
        exercises: exDrafts
      };
    }
    draftSessionMap[sessionId] = draft;
    return draft;
  }

  function persistDraft(sessionId) {
    var d = draftSessionMap[sessionId];
    if (!d) return;
    if (!d.startedAtISO) d.startedAtISO = new Date().toISOString();
    store.activeDraft = d;
    saveStore();
  }

  function hasAnyDraftProgress(draft) {
    if (!draft) return false;
    if (draft.sessionId === 'abs') {
      return (draft.roundChecks || []).some(Boolean);
    }
    var exIds = Object.keys(draft.exercises || {});
    for (var i = 0; i < exIds.length; i++) {
      var ex = draft.exercises[exIds[i]];
      if (ex && Array.isArray(ex.sets) && ex.sets.some(function (s) { return s.completed; })) {
        return true;
      }
    }
    return false;
  }

  /* ---------- Rest Timer ---------- */
  function stopRestTimer() {
    if (restTimer.intervalId !== null) {
      clearInterval(restTimer.intervalId);
      restTimer.intervalId = null;
    }
    restTimer.active = false;
    restTimer.paused = false;
    updateRestBarUI();
  }

  function startRestTimer(seconds, label) {
    var sec = Math.max(10, Math.round(Number(seconds) || 60));
    if (restTimer.intervalId !== null) clearInterval(restTimer.intervalId);
    restTimer.active = true;
    restTimer.paused = false;
    restTimer.label = label || 'Repos';
    restTimer.totalSec = sec;
    restTimer.remainingSec = sec;
    restTimer.endTs = Date.now() + sec * 1000;
    restTimer.intervalId = setInterval(tickRestTimer, 200);
    updateRestBarUI();
  }

  function tickRestTimer() {
    if (!restTimer.active || restTimer.paused) return;
    var rem = (restTimer.endTs - Date.now()) / 1000;
    if (rem <= 0) {
      stopRestTimer();
      playRestDoneSound();
      return;
    }
    restTimer.remainingSec = rem;
    updateRestBarUI();
  }

  function toggleRestPause() {
    if (!restTimer.active) return;
    if (restTimer.paused) {
      restTimer.paused = false;
      restTimer.endTs = Date.now() + restTimer.remainingSec * 1000;
    } else {
      restTimer.paused = true;
      restTimer.remainingSec = Math.max(0, (restTimer.endTs - Date.now()) / 1000);
    }
    updateRestBarUI();
  }

  function addRestSeconds(delta) {
    if (!restTimer.active) return;
    if (restTimer.paused) {
      restTimer.remainingSec = Math.max(5, restTimer.remainingSec + delta);
    } else {
      restTimer.endTs += delta * 1000;
      restTimer.remainingSec = Math.max(5, (restTimer.endTs - Date.now()) / 1000);
    }
    if (restTimer.remainingSec > restTimer.totalSec) {
      restTimer.totalSec = restTimer.remainingSec;
    }
    updateRestBarUI();
  }

  function updateRestBarUI() {
    var bar = document.getElementById('pplRestBar');
    if (!bar) return;
    bar.classList.toggle('is-active', restTimer.active);
    if (!restTimer.active) return;
    var timeEl = document.getElementById('pplRestTime');
    var labelEl = document.getElementById('pplRestLabel');
    var progEl = document.getElementById('pplRestProg');
    var pauseEl = document.getElementById('pplRestPauseBtn');
    if (timeEl) timeEl.textContent = fmtSec(restTimer.remainingSec);
    if (labelEl) labelEl.textContent = restTimer.label;
    if (progEl) {
      var pct = restTimer.totalSec > 0 ? Math.max(0, Math.min(100, (restTimer.remainingSec / restTimer.totalSec) * 100)) : 0;
      progEl.style.width = pct + '%';
    }
    if (pauseEl) pauseEl.textContent = restTimer.paused ? '▶' : '⏸';
  }

  /* ---------- Finish Session ---------- */
  function finishActiveSession() {
    var sessionId = ui.activeTab;
    var session = DATA.SESSION_MAP[sessionId];
    var draft = ensureWorkingDraft(sessionId);
    if (!session || !draft) return;

    var startMs = Date.parse(draft.startedAtISO);
    var durationSec = !isNaN(startMs) ? Math.max(15, Math.round((Date.now() - startMs) / 1000)) : 60;
    var nowISO = new Date().toISOString();
    var recapItems = [];

    if (session.trackingMode === 'circuit_rounds') {
      var roundsDone = (draft.roundChecks || []).filter(Boolean).length;
      if (roundsDone === 0) {
        alert('Valide au moins 1 tour avant de terminer le circuit Abdos.');
        return;
      }
      var absState = store.absCircuitState;
      var absEval = ENGINE.evaluateAbsCircuitProgression({
        circuitState: absState,
        completedRounds: roundsDone,
        roundRestSec: absState.currentRoundRestSec,
        cleanForm: draft.cleanForm !== false
      });

      var summary = roundsDone + ' tour' + (roundsDone > 1 ? 's' : '') + ' · repos ' + absState.currentRoundRestSec + ' s' + (absState.bonusReps > 0 ? (' · +' + absState.bonusReps + ' reps') : '');
      absState.lastSessionDate = nowISO;
      absState.lastSummary = summary;
      absState.pendingAdvice = absEval.advice || null;

      store.workoutHistory.unshift({
        id: 'ppl_' + Date.now(),
        sessionId: 'abs',
        dateISO: nowISO,
        durationSec: durationSec,
        exercises: [{
          exerciseId: 'abs_circuit',
          name: session.title,
          summary: summary,
          rounds: roundsDone,
          restSecUsed: absState.currentRoundRestSec,
          cleanForm: draft.cleanForm !== false
        }]
      });

      recapItems.push({
        isAbs: true,
        id: 'abs_circuit',
        name: session.title,
        summary: summary,
        eval: absEval
      });
    } else {
      var loggedExercises = [];
      var totalCompletedSets = 0;

      for (var i = 0; i < session.exercises.length; i++) {
        var exo = session.exercises[i];
        var exDraft = draft.exercises[exo.id];
        if (!exDraft) continue;
        var completed = exDraft.sets.filter(function (s) { return s.completed; });
        if (!completed.length) continue;

        totalCompletedSets += completed.length;
        var st = getExState(exo);
        var variant = getActiveVariant(exo);
        var cfg = getEffCfg(exo);
        var cleanForm = exDraft.cleanForm !== false;

        var evalRes = ENGINE.evaluateExerciseProgression({
          exercise: exo,
          state: st,
          loggedSets: completed,
          cleanForm: cleanForm,
          userSettings: store.userSettings
        });

        var exSummary = ENGINE.formatSetsSummary(completed, exo, variant);
        st.lastSessionDate = nowISO;
        st.lastSetsSummary = exSummary;
        st.lastSetsData = completed.map(function (s) {
          return { reps: s.reps, repsLeft: s.repsLeft, repsRight: s.repsRight, loadKg: s.loadKg };
        });
        st.bestSet = ENGINE.computeBestSet(st.bestSet, completed, exo, variant);
        st.lowPerformanceStreak = evalRes.nextLowPerformanceStreak;
        st.pendingAdvice = evalRes.advice || null;

        loggedExercises.push({
          exerciseId: exo.id,
          name: exo.name,
          variantId: st.activeVariantId,
          tempoStageUsed: st.tempoStage,
          restSecUsed: st.currentRestSec,
          cleanForm: cleanForm,
          summary: exSummary,
          sets: completed.map(function (s) {
            return {
              setIndex: s.setIndex,
              reps: Number(s.reps) || 0,
              repsLeft: cfg.isUnilateral ? (Number(s.repsLeft) || 0) : undefined,
              repsRight: cfg.isUnilateral ? (Number(s.repsRight) || 0) : undefined,
              loadKg: roundKg(s.loadKg || 0),
              completed: true
            };
          })
        });

        recapItems.push({
          isAbs: false,
          id: exo.id,
          name: exo.name,
          summary: exSummary,
          eval: evalRes
        });
      }

      if (totalCompletedSets === 0) {
        alert('Valide au moins une série avant de terminer la séance.');
        return;
      }

      store.workoutHistory.unshift({
        id: 'ppl_' + Date.now(),
        sessionId: sessionId,
        dateISO: nowISO,
        durationSec: durationSec,
        exercises: loggedExercises
      });
    }

    if (store.workoutHistory.length > 200) store.workoutHistory.length = 200;
    delete draftSessionMap[sessionId];
    if (store.activeDraft && store.activeDraft.sessionId === sessionId) {
      store.activeDraft = null;
    }
    stopRestTimer();
    saveStore();

    ui.lastRecapTitle = session.title;
    ui.lastRecapDurationSec = durationSec;
    ui.lastRecapSessionId = sessionId;
    ui.lastRecapItems = recapItems;
    renderPpl();
    openRecapModal();
  }

  /* ---------- Rendering Helpers ---------- */
  function getExerciseHistoryEntries(exerciseId, limit) {
    var out = [];
    for (var i = 0; i < store.workoutHistory.length; i++) {
      var h = store.workoutHistory[i];
      if (!h || !Array.isArray(h.exercises)) continue;
      for (var j = 0; j < h.exercises.length; j++) {
        if (h.exercises[j].exerciseId === exerciseId) {
          out.push({
            dateISO: h.dateISO,
            entry: h.exercises[j]
          });
          if (out.length >= (limit || 8)) return out;
        }
      }
    }
    return out;
  }

  function renderSparklineSvg(entries) {
    if (!entries || entries.length < 2) return '';
    var pts = entries.slice().reverse().map(function (item) {
      var sets = item.entry.sets || [];
      if (!sets.length) return 0;
      var best = 0;
      for (var i = 0; i < sets.length; i++) {
        var vol = (Number(sets[i].loadKg) || 1) * (Number(sets[i].reps) || 0);
        if (vol > best) best = vol;
      }
      return best;
    });
    var min = Math.min.apply(null, pts);
    var max = Math.max.apply(null, pts);
    var span = Math.max(1, max - min);
    var w = 240;
    var h = 38;
    var coords = pts.map(function (val, idx) {
      var x = (idx / (pts.length - 1)) * (w - 16) + 8;
      var y = h - 6 - ((val - min) / span) * (h - 12);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    return '<div class="ppl-spark-wrap">' +
      '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="38" aria-label="Courbe de progression">' +
        '<polyline fill="none" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="' + coords.join(' ') + '"/>' +
        coords.map(function (c) {
          var p = c.split(',');
          return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="#10B981"/>';
        }).join('') +
      '</svg>' +
    '</div>';
  }

  function renderVideoBlock(exo, variant) {
    var videoFile = (variant && variant.videoFile !== undefined) ? variant.videoFile : exo.videoFile;
    var videoBadge = (variant && variant.videoBadge !== undefined) ? variant.videoBadge : exo.videoBadge;

    if (!videoFile) {
      return '<div class="ppl-badges"><span class="ppl-badge is-novideo">Sans vidéo</span></div>';
    }

    var isOpen = Boolean(ui.openVideoIds[exo.id]);
    var rate = ui.videoRates[exo.id] || 1;
    var html = '';

    if (videoBadge) {
      html += '<div class="ppl-badges"><span class="ppl-badge is-ref">ℹ️ ' + esc(videoBadge) + '</span></div>';
    }

    if (!isOpen) {
      html += '<div class="ppl-video-box">' +
        '<div class="ppl-video-placeholder">' +
          '<span class="ppl-video-meta">Clip court en boucle (hors-ligne)</span>' +
          '<button type="button" class="ppl-video-trigger" data-action="toggle-video" data-exo="' + esc(exo.id) + '">▶ Voir le mouvement</button>' +
        '</div>' +
      '</div>';
      return html;
    }

    html += '<div class="ppl-video-box">' +
      '<video class="ppl-video-player" data-exo-video="' + esc(exo.id) + '" src="./' + esc(videoFile) + '" loop muted playsinline autoplay preload="metadata"></video>' +
      '<div class="ppl-video-controls">' +
        '<div class="ppl-vid-group">' +
          '<button type="button" class="ppl-vid-btn" data-action="vid-play" data-exo="' + esc(exo.id) + '">⏸</button>' +
          SPEED_OPTIONS.map(function (spd) {
            return '<button type="button" class="ppl-vid-btn' + (rate === spd ? ' active' : '') + '" data-action="vid-speed" data-exo="' + esc(exo.id) + '" data-rate="' + spd + '">' + spd + '×</button>';
          }).join('') +
        '</div>' +
        '<div class="ppl-vid-group">' +
          '<button type="button" class="ppl-vid-btn" data-action="vid-fullscreen" data-file="' + esc(videoFile) + '" data-title="' + esc(exo.name) + '">⛶</button>' +
          '<button type="button" class="ppl-vid-btn" data-action="toggle-video" data-exo="' + esc(exo.id) + '">Masquer</button>' +
        '</div>' +
      '</div>' +
    '</div>';
    return html;
  }

  function renderPlanCard() {
    var p = DATA.PLANNING_INFO;
    return '<div class="ppl-plan-card' + (ui.planOpen ? ' open' : '') + '">' +
      '<button type="button" class="ppl-plan-head" data-action="toggle-plan">' +
        '<span class="ppl-plan-title">🗓️ ' + esc(p.summary) + '</span>' +
        '<span class="ppl-plan-toggle">' + (ui.planOpen ? 'Fermer' : 'Planning') + '</span>' +
      '</button>' +
      '<div class="ppl-plan-body">' +
        '<div class="ppl-week-strip">' +
          p.schedule.map(function (cell) {
            return '<div class="ppl-week-cell is-' + esc(cell.type) + '">' +
              '<span class="ppl-week-day">' + esc(cell.day) + '</span>' +
              '<span class="ppl-week-act">' + esc(cell.activity) + '</span>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="ppl-plan-note">' + esc(p.restGuide) + '</div>' +
      '</div>' +
    '</div>';
  }

  function renderDraftBanner() {
    var d = store.activeDraft;
    if (!d || !hasAnyDraftProgress(d)) return '';
    var sess = DATA.SESSION_MAP[d.sessionId];
    var label = sess ? sess.label : d.sessionId;
    var sameTab = d.sessionId === ui.activeTab;
    return '<div class="ppl-draft-banner">' +
      '<div class="ppl-draft-text">Séance en cours détectée : <strong>' + esc(label) + '</strong> (auto-sauvegardée).</div>' +
      '<div class="ppl-draft-actions">' +
        '<button type="button" class="ppl-btn-amber" data-action="resume-draft">' + (sameTab ? 'Continuer la séance' : 'Reprendre ' + esc(label)) + '</button>' +
        '<button type="button" class="ppl-btn-ghost" data-action="discard-draft">Abandonner</button>' +
      '</div>' +
    '</div>';
  }

  function renderExerciseCard(exo, idx, draft) {
    var st = getExState(exo);
    var variant = getActiveVariant(exo);
    var cfg = getEffCfg(exo);
    var exDraft = draft.exercises[exo.id];
    var sets = exDraft ? exDraft.sets : [];
    var doneCount = sets.filter(function (s) { return s.completed; }).length;
    var allDone = sets.length > 0 && doneCount >= sets.length;
    var isUnilat = cfg.isUnilateral;
    var splitGD = isUnilat && Boolean(ui.unilatSplitIds[exo.id]);
    var cleanForm = exDraft ? (exDraft.cleanForm !== false) : true;
    var stepKg = store.userSettings.dumbbellStepKg || 1;
    var loadUnit = cfg.loadMode === 'bodyweight' ? 'PDC +' : (cfg.loadMode === 'dumbbell_total_2h' ? 'kg 2M' : 'kg');

    var cueText = (variant && variant.cue) ? variant.cue : exo.cue;
    var tempoLabel = st.tempoStage > 0 ? ENGINE.getTempoLabel(st.tempoStage, cfg.pauseCue) : '';

    var html = '<article class="ppl-exo-card' + (allDone ? ' is-complete' : '') + '">';

    // Header
    html += '<div class="ppl-exo-head">' +
      '<div class="ppl-exo-title-wrap">' +
        '<span class="ppl-exo-index">' + (allDone ? '✓' : (idx + 1)) + '</span>' +
        '<div style="min-width:0;flex:1;">' +
          '<div class="ppl-exo-name">' + esc(exo.name) + '</div>' +
          '<div class="ppl-exo-sub">' + esc(exo.muscles) + (exo.role ? ' · ' + esc(exo.role) : '') + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';

    // Badges
    html += '<div class="ppl-badges">' +
      '<span class="ppl-badge is-target">' + st.currentTargetSets + ' × ' + st.currentTargetRepMin + '–' + st.currentTargetRepMax + (isUnilat ? ' / côté' : '') + '</span>' +
      '<span class="ppl-badge">🎯 ' + esc(ENGINE.formatLoadLabel(st.currentTargetLoadKg, cfg.loadMode)) + '</span>' +
      '<span class="ppl-badge">⏱ ' + st.currentRestSec + ' s</span>' +
      (tempoLabel ? '<span class="ppl-badge is-tempo">🐢 ' + esc(tempoLabel) + '</span>' : '') +
      (st.bestSet ? '<span class="ppl-badge is-pr">' + esc(ENGINE.formatPrLabel(st.bestSet, cfg.loadMode)) + '</span>' : '') +
      (st.pendingAdvice ? '<span class="ppl-badge is-up">' + (st.pendingAdvice.type === 'deload' ? '↓ Ajustement' : '↑ Palier suggéré') + '</span>' : '') +
    '</div>';

    // Pending advice banner
    if (st.pendingAdvice) {
      var isDeload = st.pendingAdvice.type === 'deload';
      html += '<div class="ppl-advice-strip' + (isDeload ? ' is-deload' : '') + '">' +
        '<div class="ppl-advice-text"><strong>' + esc(st.pendingAdvice.title) + '</strong> — ' + esc(st.pendingAdvice.message) + '</div>' +
        '<div class="ppl-advice-actions">' +
          '<button type="button" class="ppl-advice-btn" data-action="apply-advice" data-exo="' + esc(exo.id) + '">Appliquer</button>' +
          '<button type="button" class="ppl-advice-dismiss" data-action="dismiss-advice" data-exo="' + esc(exo.id) + '">Ignorer</button>' +
        '</div>' +
      '</div>';
    }

    // Variant selector
    if (Array.isArray(exo.variants) && exo.variants.length > 1) {
      html += '<div class="ppl-variants">' +
        exo.variants.map(function (v) {
          return '<button type="button" class="ppl-var-btn' + (v.id === st.activeVariantId ? ' active' : '') + '" data-action="select-variant" data-exo="' + esc(exo.id) + '" data-variant="' + esc(v.id) + '">' + esc(v.label) + '</button>';
        }).join('') +
      '</div>';
    }

    // Video block
    html += renderVideoBlock(exo, variant);

    // Cue & last session note
    html += '<div class="ppl-cue-line">' + esc(cueText) + '</div>';
    if (st.lastSetsSummary) {
      html += '<div class="ppl-last-note">Dernière fois : <strong>' + esc(st.lastSetsSummary) + '</strong></div>';
    }

    // Sets toolbar
    html += '<div class="ppl-sets-toolbar">' +
      '<button type="button" class="ppl-inline-toggle' + (cleanForm ? ' is-on' : '') + '" data-action="toggle-clean" data-exo="' + esc(exo.id) + '">' + (cleanForm ? '✅ Technique propre' : '⚠️ Technique dégradée') + '</button>' +
      (isUnilat
        ? '<button type="button" class="ppl-inline-toggle' + (splitGD ? ' is-on' : '') + '" data-action="toggle-unilat" data-exo="' + esc(exo.id) + '">' + (splitGD ? 'G / D séparés' : 'Score unique (G=D)') + '</button>'
        : '') +
    '</div>';

    // Sets rows
    html += '<div class="ppl-sets-wrap">';
    for (var sIdx = 0; sIdx < sets.length; sIdx++) {
      var s = sets[sIdx];
      var loadDisplay = roundKg(s.loadKg || 0);
      html += '<div class="ppl-set-row' + (s.completed ? ' is-done' : '') + (splitGD ? ' is-unilat-split' : '') + '">' +
        '<span class="ppl-set-idx">S' + (sIdx + 1) + '</span>';

      if (splitGD) {
        html += '<div class="ppl-unilat-stack">' +
          '<div class="ppl-num-ctrl">' +
            '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="loadKg" data-delta="' + (-stepKg) + '">−</button>' +
            '<div class="ppl-num-field">' +
              '<input type="number" step="0.5" min="0" inputmode="decimal" class="ppl-num-input" data-input-set="1" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="loadKg" value="' + loadDisplay + '">' +
              '<span class="ppl-num-unit">' + esc(loadUnit) + '</span>' +
            '</div>' +
            '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="loadKg" data-delta="' + stepKg + '">+</button>' +
          '</div>' +
          '<div class="ppl-unilat-line">' +
            '<div class="ppl-num-ctrl">' +
              '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="repsLeft" data-delta="-1">−</button>' +
              '<div class="ppl-num-field">' +
                '<input type="number" step="1" min="0" inputmode="numeric" class="ppl-num-input" data-input-set="1" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="repsLeft" value="' + s.repsLeft + '">' +
                '<span class="ppl-num-unit">G</span>' +
              '</div>' +
              '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="repsLeft" data-delta="1">+</button>' +
            '</div>' +
            '<div class="ppl-num-ctrl">' +
              '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="repsRight" data-delta="-1">−</button>' +
              '<div class="ppl-num-field">' +
                '<input type="number" step="1" min="0" inputmode="numeric" class="ppl-num-input" data-input-set="1" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="repsRight" value="' + s.repsRight + '">' +
                '<span class="ppl-num-unit">D</span>' +
              '</div>' +
              '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="repsRight" data-delta="1">+</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      } else {
        html += '<div class="ppl-num-ctrl">' +
          '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="loadKg" data-delta="' + (-stepKg) + '">−</button>' +
          '<div class="ppl-num-field">' +
            '<input type="number" step="0.5" min="0" inputmode="decimal" class="ppl-num-input" data-input-set="1" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="loadKg" value="' + loadDisplay + '">' +
            '<span class="ppl-num-unit">' + (cfg.loadMode === 'bodyweight' && loadDisplay === 0 ? 'PDC' : esc(loadUnit)) + '</span>' +
          '</div>' +
          '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="loadKg" data-delta="' + stepKg + '">+</button>' +
        '</div>' +
        '<div class="ppl-num-ctrl">' +
          '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="reps" data-delta="-1">−</button>' +
          '<div class="ppl-num-field">' +
            '<input type="number" step="1" min="0" inputmode="numeric" class="ppl-num-input" data-input-set="1" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="reps" value="' + s.reps + '">' +
            '<span class="ppl-num-unit">' + (isUnilat ? 'reps/c' : 'reps') + '</span>' +
          '</div>' +
          '<button type="button" class="ppl-num-btn" data-action="adj-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" data-field="reps" data-delta="1">+</button>' +
        '</div>';
      }

      html += '<button type="button" class="ppl-check-btn" data-action="toggle-set" data-exo="' + esc(exo.id) + '" data-set="' + sIdx + '" aria-label="Valider série ' + (sIdx + 1) + '">' + (s.completed ? '✓' : '○') + '</button>' +
      '</div>';
    }
    html += '</div>';

    // Exercise history accordion
    var histOpen = Boolean(ui.openHistoryIds[exo.id]);
    html += '<button type="button" class="ppl-exo-hist-btn" data-action="toggle-exo-hist" data-exo="' + esc(exo.id) + '">' +
      '<span>📈 Progression & historique</span>' +
      '<span>' + (histOpen ? '▲' : '▼') + '</span>' +
    '</button>';

    if (histOpen) {
      var histEntries = getExerciseHistoryEntries(exo.id, 8);
      html += '<div class="ppl-exo-hist-panel">';
      if (!histEntries.length) {
        html += '<div class="ppl-last-note">Aucune séance enregistrée pour cet exercice.</div>';
      } else {
        html += renderSparklineSvg(histEntries);
        for (var hi = 0; hi < histEntries.length; hi++) {
          var he = histEntries[hi];
          html += '<div class="ppl-exo-hist-row">' +
            '<span>' + esc(fmtDate(he.dateISO)) + '</span>' +
            '<strong>' + esc(he.entry.summary) + '</strong>' +
          '</div>';
        }
      }
      html += '<div class="ppl-last-note">Palier actuel : ' + esc(ENGINE.getTempoLabel(st.tempoStage, cfg.pauseCue)) + ' · Repos ' + st.currentRestSec + ' s</div>' +
      '</div>';
    }

    html += '</article>';
    return html;
  }

  function renderAbsView(session, draft) {
    var absSt = store.absCircuitState;
    var checks = draft.roundChecks || [false, false, false];
    var doneRounds = checks.filter(Boolean).length;
    var html = '';

    html += '<div class="ppl-session-head">' +
      '<div class="ppl-session-title-row">' +
        '<div class="ppl-session-title">' + esc(session.title) + '</div>' +
        '<div class="ppl-session-prog-label">' + doneRounds + ' / ' + absSt.targetRounds + ' tours</div>' +
      '</div>' +
      '<div class="ppl-mini-track"><div class="ppl-mini-bar" style="width:' + Math.min(100, (doneRounds / absSt.targetRounds) * 100) + '%"></div></div>' +
    '</div>';

    if (absSt.pendingAdvice) {
      html += '<div class="ppl-advice-strip">' +
        '<div class="ppl-advice-text"><strong>' + esc(absSt.pendingAdvice.title) + '</strong> — ' + esc(absSt.pendingAdvice.message) + '</div>' +
        '<div class="ppl-advice-actions">' +
          '<button type="button" class="ppl-advice-btn" data-action="apply-abs-advice">Appliquer</button>' +
          '<button type="button" class="ppl-advice-dismiss" data-action="dismiss-abs-advice">Ignorer</button>' +
        '</div>' +
      '</div>';
    }

    // Round tracker card
    html += '<div class="ppl-abs-rounds-card">' +
      '<div class="ppl-badges">' +
        '<span class="ppl-badge is-target">Objectif : ' + absSt.targetRounds + ' tours</span>' +
        '<span class="ppl-badge">⏱ Repos ' + absSt.currentRoundRestSec + ' s</span>' +
        (absSt.bonusReps > 0 ? '<span class="ppl-badge is-up">+' + absSt.bonusReps + ' reps/mvt</span>' : '') +
      '</div>' +
      (absSt.lastSummary ? '<div class="ppl-last-note">Dernière fois : <strong>' + esc(absSt.lastSummary) + '</strong></div>' : '') +
      '<div class="ppl-round-grid">' +
        [0, 1, 2].map(function (rIdx) {
          var isDone = Boolean(checks[rIdx]);
          var isOpt = rIdx >= absSt.targetRounds;
          return '<button type="button" class="ppl-round-btn' + (isDone ? ' is-done' : '') + (isOpt ? ' is-optional' : '') + '" data-action="toggle-abs-round" data-round="' + rIdx + '">' +
            '<span>' + (isDone ? '✓ ' : '') + 'Tour ' + (rIdx + 1) + '</span>' +
            '<span style="font-size:0.6rem;font-weight:600;">' + (isOpt ? 'Bonus' : 'Cible') + '</span>' +
          '</button>';
        }).join('') +
      '</div>' +
      '<button type="button" class="ppl-inline-toggle' + (draft.cleanForm !== false ? ' is-on' : '') + '" data-action="toggle-abs-clean">' +
        (draft.cleanForm !== false ? '✅ Exécution propre' : '⚠️ Exécution dégradée') +
      '</button>' +
    '</div>';

    // Movement cards with video
    for (var i = 0; i < session.exercises.length; i++) {
      var exo = session.exercises[i];
      var adjReps = exo.baseReps + (absSt.bonusReps || 0);
      html += '<article class="ppl-exo-card">' +
        '<div class="ppl-exo-head">' +
          '<div class="ppl-exo-title-wrap">' +
            '<span class="ppl-exo-index">' + (i + 1) + '</span>' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="ppl-exo-name">' + esc(exo.name) + '</div>' +
              '<div class="ppl-exo-sub">' + esc(exo.muscles) + '</div>' +
            '</div>' +
          '</div>' +
          '<span class="ppl-badge is-target">' + adjReps + (exo.isUnilateral ? ' / côté' : ' reps') + '</span>' +
        '</div>' +
        renderVideoBlock(exo, null) +
        '<div class="ppl-cue-line">' + esc(exo.cue) + '</div>' +
      '</article>';
    }

    return html;
  }

  function renderPpl() {
    var root = document.getElementById('pplView');
    if (!root) return;

    var session = DATA.SESSION_MAP[ui.activeTab] || DATA.SESSIONS[0];
    var draft = ensureWorkingDraft(session.id);

    // Update sub-tabs
    var tabs = root.querySelectorAll('.ppl-subtab');
    for (var t = 0; t < tabs.length; t++) {
      tabs[t].classList.toggle('active', tabs[t].getAttribute('data-ppl-tab') === session.id);
    }

    var scrollEl = document.getElementById('pplScroll');
    var scrollPos = scrollEl ? scrollEl.scrollTop : 0;

    var html = renderDraftBanner() + renderPlanCard();

    if (session.trackingMode === 'circuit_rounds') {
      html += renderAbsView(session, draft);
    } else {
      var totalSets = 0;
      var doneSets = 0;
      for (var i = 0; i < session.exercises.length; i++) {
        var ed = draft.exercises[session.exercises[i].id];
        if (!ed) continue;
        totalSets += ed.sets.length;
        doneSets += ed.sets.filter(function (s) { return s.completed; }).length;
      }
      var pct = totalSets > 0 ? Math.min(100, (doneSets / totalSets) * 100) : 0;

      html += '<div class="ppl-session-head">' +
        '<div class="ppl-session-title-row">' +
          '<div class="ppl-session-title">' + esc(session.title) + '</div>' +
          '<div class="ppl-session-prog-label">' + doneSets + ' / ' + totalSets + ' séries</div>' +
        '</div>' +
        '<div class="ppl-mini-track"><div class="ppl-mini-bar" style="width:' + pct + '%"></div></div>' +
      '</div>';

      for (var e = 0; e < session.exercises.length; e++) {
        html += renderExerciseCard(session.exercises[e], e, draft);
      }
    }

    if (scrollEl) {
      // Préserver les balises <video> ouvertes pour éviter tout rechargement/clignotement lors des interactions
      var liveVideos = {};
      var oldVids = scrollEl.querySelectorAll('video[data-exo-video]');
      for (var ov = 0; ov < oldVids.length; ov++) {
        var oldEl = oldVids[ov];
        var oldId = oldEl.getAttribute('data-exo-video');
        liveVideos[oldId] = {
          el: oldEl,
          src: oldEl.getAttribute('src') || '',
          paused: oldEl.paused
        };
      }

      scrollEl.innerHTML = html;
      scrollEl.scrollTop = scrollPos;

      // Ré-attacher les vidéos vivantes si la source n'a pas changé + appliquer la vitesse
      var vids = scrollEl.querySelectorAll('video[data-exo-video]');
      for (var vi = 0; vi < vids.length; vi++) {
        var freshVid = vids[vi];
        var vidExoId = freshVid.getAttribute('data-exo-video');
        var kept = liveVideos[vidExoId];
        var targetVid = freshVid;
        if (kept && kept.src === (freshVid.getAttribute('src') || '')) {
          freshVid.parentNode.replaceChild(kept.el, freshVid);
          targetVid = kept.el;
          var ppBtn = targetVid.parentNode.querySelector('[data-action="vid-play"]');
          if (ppBtn) ppBtn.textContent = kept.paused ? '▶' : '⏸';
          if (!kept.paused) {
            targetVid.play().catch(function () {});
          }
        }
        targetVid.playbackRate = ui.videoRates[vidExoId] || 1;
      }
    }

    var finishBtn = document.getElementById('pplFinishBtn');
    if (finishBtn) {
      finishBtn.textContent = session.trackingMode === 'circuit_rounds'
        ? '✓ Terminer le circuit Abdos'
        : ('✓ Terminer la séance ' + session.label);
    }
    updateRestBarUI();
  }

  /* ---------- Modals ---------- */
  function openRecapModal() {
    var modal = document.getElementById('pplRecapModal');
    var body = document.getElementById('pplRecapBody');
    if (!modal || !body) return;

    var html = '<div class="recap-summary">' +
      '<div class="recap-session">' + esc(ui.lastRecapTitle) + '</div>' +
      '<div class="recap-duration">' + esc(fmtDuration(ui.lastRecapDurationSec)) + '</div>' +
    '</div>';

    for (var i = 0; i < ui.lastRecapItems.length; i++) {
      var item = ui.lastRecapItems[i];
      var isUp = item.eval && item.eval.shouldUpgrade && item.eval.advice;
      var advice = item.eval && item.eval.advice;
      var applied = false;
      if (item.isAbs) {
        applied = !store.absCircuitState.pendingAdvice;
      } else if (store.exerciseProgressState[item.id]) {
        applied = !store.exerciseProgressState[item.id].pendingAdvice;
      }

      html += '<div class="ppl-recap-card' + (isUp ? ' is-upgrade' : '') + '">' +
        '<div class="ppl-recap-head">' +
          '<span class="ppl-recap-name">' + esc(item.name) + '</span>' +
          (isUp ? '<span class="ppl-badge is-up">↑ Prêt à progresser</span>' : '') +
        '</div>' +
        '<div class="ppl-recap-summary">' + esc(item.summary) + '</div>' +
        '<div class="ppl-cue-line">' + esc(item.eval ? item.eval.message : '') + '</div>';

      if (advice && !applied) {
        html += '<div class="ppl-advice-actions">' +
          '<button type="button" class="ppl-advice-btn" data-recap-apply="' + esc(item.id) + '" data-recap-abs="' + (item.isAbs ? '1' : '0') + '">Appliquer : ' + esc(advice.title) + '</button>' +
          '<button type="button" class="ppl-advice-dismiss" data-recap-later="' + esc(item.id) + '">Plus tard</button>' +
        '</div>';
      } else if (advice && applied) {
        html += '<div class="ppl-last-note" style="color:#34D399;font-weight:700;">✓ Palier appliqué pour la prochaine séance</div>';
      }
      html += '</div>';
    }

    body.innerHTML = html;
    modal.classList.add('open');
  }

  function renderSettingsModal() {
    var body = document.getElementById('pplSettingsBody');
    if (!body) return;
    var s = store.userSettings;
    body.innerHTML =
      '<div class="setting-row">' +
        '<div class="setting-label"><strong>Plafond haltères (kg/main)</strong><span>Déclenche tempo / repos au plafond</span></div>' +
        '<div class="stepper">' +
          '<button type="button" class="step-btn" data-ppl-set="max-minus">−</button>' +
          '<span class="step-val">' + roundKg(s.maxDumbbellKg) + ' kg</span>' +
          '<button type="button" class="step-btn" data-ppl-set="max-plus">+</button>' +
        '</div>' +
      '</div>' +
      '<div class="setting-row">' +
        '<div class="setting-label"><strong>Pas de charge (kg)</strong><span>Incrément des boutons − / +</span></div>' +
        '<div class="ppl-step-pills">' +
          [0.5, 1, 2].map(function (st) {
            return '<button type="button" class="ppl-step-pill' + (s.dumbbellStepKg === st ? ' active' : '') + '" data-ppl-step="' + st + '">' + st + '</button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="setting-row">' +
        '<div class="setting-label"><strong>Chrono repos automatique</strong><span>Démarre à la validation d’une série</span></div>' +
        '<button type="button" class="toggle-switch' + (s.autoStartRestTimer ? ' is-on' : '') + '" data-ppl-set="auto-rest" aria-checked="' + (s.autoStartRestTimer ? 'true' : 'false') + '"></button>' +
      '</div>' +
      '<div class="quick-presets-label">Sauvegarde locale PPL (JSON)</div>' +
      '<div class="backup-section">' +
        '<div class="backup-actions">' +
          '<button type="button" class="backup-btn" data-ppl-set="export-json">Exporter .json</button>' +
          '<button type="button" class="backup-btn" data-ppl-set="import-file">Importer fichier</button>' +
        '</div>' +
        '<input type="file" id="pplImportFileInput" accept=".json,application/json" style="display:none;">' +
        '<textarea id="pplImportTextarea" class="restore-textarea" placeholder="Ou colle ici une sauvegarde JSON PPL (schemaVersion: 1)..."></textarea>' +
        '<button type="button" class="restore-apply-btn" data-ppl-set="import-text">Valider l’import JSON</button>' +
        (ui.settingsMsg ? '<div class="backup-msg is-visible' + (ui.settingsMsgError ? ' is-error' : '') + '">' + esc(ui.settingsMsg) + '</div>' : '') +
      '</div>' +
      '<div class="quick-presets-label">Zone sensible</div>' +
      '<button type="button" class="ppl-danger-btn' + (ui.resetArmed ? ' is-armed' : '') + '" data-ppl-set="reset-history">' +
        (ui.resetArmed ? 'Confirmer : tout réinitialiser (tap 2/2)' : 'Réinitialiser l’historique PPL') +
      '</button>';
  }

  function renderHistoryModal() {
    var body = document.getElementById('pplHistoryBody');
    if (!body) return;
    if (!store.workoutHistory.length) {
      body.innerHTML = '<div class="history-empty">Aucune séance PPL enregistrée pour le moment.</div>';
      return;
    }
    var html = '<div class="history-list">';
    var limit = Math.min(store.workoutHistory.length, 40);
    for (var i = 0; i < limit; i++) {
      var h = store.workoutHistory[i];
      var sess = DATA.SESSION_MAP[h.sessionId];
      var title = sess ? sess.title : h.sessionId;
      var exLine = (h.exercises || []).map(function (e) {
        return '<div>• <strong>' + esc(e.name || e.exerciseId) + '</strong> : ' + esc(e.summary || '') + '</div>';
      }).join('');
      html += '<div class="ppl-recap-card">' +
        '<div class="ppl-recap-head">' +
          '<span class="ppl-recap-name">' + esc(title) + '</span>' +
          '<span class="ppl-last-note">' + esc(fmtDuration(h.durationSec)) + '</span>' +
        '</div>' +
        '<div class="ppl-last-note">' + esc(fmtDate(h.dateISO)) + '</div>' +
        '<div class="ppl-cue-line" style="display:flex;flex-direction:column;gap:2px;">' + exLine + '</div>' +
      '</div>';
    }
    html += '</div>';
    body.innerHTML = html;
  }

  function openVideoFullscreen(file, title) {
    var backdrop = document.getElementById('pplVideoModal');
    var vid = document.getElementById('pplVideoModalPlayer');
    var titleEl = document.getElementById('pplVideoModalTitle');
    if (!backdrop || !vid) return;
    ui.modalVideoFile = file;
    ui.modalVideoTitle = title || '';
    ui.modalVideoRate = 1;
    if (titleEl) titleEl.textContent = ui.modalVideoTitle;
    vid.src = './' + file;
    vid.playbackRate = 1;
    vid.currentTime = 0;
    backdrop.classList.add('open');
    vid.play().catch(function () {});
  }

  function closeVideoFullscreen() {
    var backdrop = document.getElementById('pplVideoModal');
    var vid = document.getElementById('pplVideoModalPlayer');
    if (vid) {
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
    }
    if (backdrop) backdrop.classList.remove('open');
  }

  /* ---------- Event Delegation ---------- */
  function bindEvents() {
    var root = document.getElementById('pplView');
    if (!root) return;

    root.addEventListener('click', function (e) {
      var tab = e.target.closest('[data-ppl-tab]');
      if (tab) {
        ui.activeTab = tab.getAttribute('data-ppl-tab');
        renderPpl();
        return;
      }

      var actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;
      var action = actionBtn.getAttribute('data-action');
      var exoId = actionBtn.getAttribute('data-exo');
      var exo = exoId ? DATA.EXERCISE_MAP[exoId] : null;
      var draft = ensureWorkingDraft(ui.activeTab);

      if (action === 'toggle-plan') {
        ui.planOpen = !ui.planOpen;
        renderPpl();
      } else if (action === 'resume-draft' && store.activeDraft) {
        ui.activeTab = store.activeDraft.sessionId;
        draftSessionMap[ui.activeTab] = store.activeDraft;
        renderPpl();
      } else if (action === 'discard-draft') {
        if (store.activeDraft) {
          delete draftSessionMap[store.activeDraft.sessionId];
          store.activeDraft = null;
          saveStore();
          renderPpl();
        }
      } else if (action === 'toggle-video' && exo) {
        ui.openVideoIds[exo.id] = !ui.openVideoIds[exo.id];
        renderPpl();
      } else if (action === 'vid-play' && exo) {
        var vidEl = root.querySelector('video[data-exo-video="' + exo.id + '"]');
        if (vidEl) {
          if (vidEl.paused) {
            vidEl.play().catch(function () {});
            actionBtn.textContent = '⏸';
          } else {
            vidEl.pause();
            actionBtn.textContent = '▶';
          }
        }
      } else if (action === 'vid-speed' && exo) {
        var r = parseFloat(actionBtn.getAttribute('data-rate')) || 1;
        ui.videoRates[exo.id] = r;
        var vEl = root.querySelector('video[data-exo-video="' + exo.id + '"]');
        if (vEl) vEl.playbackRate = r;
        var speedBtns = actionBtn.parentNode.querySelectorAll('[data-action="vid-speed"]');
        for (var sb = 0; sb < speedBtns.length; sb++) {
          speedBtns[sb].classList.toggle('active', parseFloat(speedBtns[sb].getAttribute('data-rate')) === r);
        }
      } else if (action === 'vid-fullscreen') {
        openVideoFullscreen(actionBtn.getAttribute('data-file'), actionBtn.getAttribute('data-title'));
      } else if (action === 'select-variant' && exo) {
        var varId = actionBtn.getAttribute('data-variant');
        var st = getExState(exo);
        if (varId === st.activeVariantId) return;
        var targetVar = ENGINE.getVariantById(exo, varId);
        if (targetVar && !targetVar.isGuideOnly && draft && draft.exercises && draft.exercises[exo.id]) {
          var hasDoneSets = draft.exercises[exo.id].sets.some(function (s) { return s.completed; });
          if (hasDoneSets && !window.confirm('Changer de variante va réinitialiser les séries déjà cochées de cet exercice. Continuer ?')) {
            return;
          }
        }
        st.activeVariantId = varId;
        if (targetVar && !targetVar.isGuideOnly) {
          if (typeof targetVar.setsTarget === 'number') st.currentTargetSets = targetVar.setsTarget;
          if (typeof targetVar.repMin === 'number') st.currentTargetRepMin = targetVar.repMin;
          if (typeof targetVar.repMax === 'number') st.currentTargetRepMax = targetVar.repMax;
          if (typeof targetVar.defaultLoadKg === 'number') st.currentTargetLoadKg = targetVar.defaultLoadKg;
          if (typeof targetVar.defaultRestSec === 'number') st.currentRestSec = targetVar.defaultRestSec;
          if (targetVar.isHarder) st.tempoStage = 0;
          if (draft && draft.exercises && draft.exercises[exo.id]) {
            draft.exercises[exo.id].sets = buildDefaultSetsForExercise(exo);
            persistDraft(ui.activeTab);
          }
        }
        saveStore();
        renderPpl();
      } else if (action === 'apply-advice' && exo) {
        var exSt = getExState(exo);
        if (exSt.pendingAdvice) {
          store.exerciseProgressState[exo.id] = ENGINE.applyAdvicePatch(exSt, exSt.pendingAdvice);
          if (draft && draft.exercises && draft.exercises[exo.id]) {
            draft.exercises[exo.id].sets = buildDefaultSetsForExercise(exo);
          }
          saveStore();
          renderPpl();
        }
      } else if (action === 'dismiss-advice' && exo) {
        getExState(exo).pendingAdvice = null;
        saveStore();
        renderPpl();
      } else if (action === 'apply-abs-advice') {
        if (store.absCircuitState.pendingAdvice) {
          store.absCircuitState = ENGINE.applyAdvicePatch(store.absCircuitState, store.absCircuitState.pendingAdvice);
          saveStore();
          renderPpl();
        }
      } else if (action === 'dismiss-abs-advice') {
        store.absCircuitState.pendingAdvice = null;
        saveStore();
        renderPpl();
      } else if (action === 'toggle-clean' && exo && draft.exercises[exo.id]) {
        draft.exercises[exo.id].cleanForm = !draft.exercises[exo.id].cleanForm;
        persistDraft(ui.activeTab);
        renderPpl();
      } else if (action === 'toggle-unilat' && exo) {
        ui.unilatSplitIds[exo.id] = !ui.unilatSplitIds[exo.id];
        renderPpl();
      } else if (action === 'adj-set' && exo && draft.exercises[exo.id]) {
        var sIdx = parseInt(actionBtn.getAttribute('data-set'), 10);
        var field = actionBtn.getAttribute('data-field');
        var delta = parseFloat(actionBtn.getAttribute('data-delta'));
        var setObj = draft.exercises[exo.id].sets[sIdx];
        if (!setObj) return;
        var nextVal = Math.max(0, roundKg((Number(setObj[field]) || 0) + delta));
        setObj[field] = nextVal;
        if (field === 'reps' && !ui.unilatSplitIds[exo.id]) {
          setObj.repsLeft = nextVal;
          setObj.repsRight = nextVal;
        }
        if (field === 'repsLeft' || field === 'repsRight') {
          setObj.reps = Math.min(setObj.repsLeft, setObj.repsRight);
        }
        persistDraft(ui.activeTab);
        // Mise à jour ciblée du champ sans re-rendre toute la page (zéro reload vidéo)
        var ctrlWrap = actionBtn.closest('.ppl-num-ctrl');
        if (ctrlWrap) {
          var fieldInp = ctrlWrap.querySelector('input[data-input-set]');
          if (fieldInp) fieldInp.value = String(nextVal);
          if (field === 'loadKg') {
            var unitSpan = ctrlWrap.querySelector('.ppl-num-unit');
            var effCfg = getEffCfg(exo);
            if (unitSpan && !ui.unilatSplitIds[exo.id]) {
              var unitText = effCfg.loadMode === 'bodyweight'
                ? (nextVal === 0 ? 'PDC' : 'PDC +')
                : (effCfg.loadMode === 'dumbbell_total_2h' ? 'kg 2M' : 'kg');
              unitSpan.textContent = unitText;
            }
          }
        }
      } else if (action === 'toggle-set' && exo && draft.exercises[exo.id]) {
        var idx = parseInt(actionBtn.getAttribute('data-set'), 10);
        var row = draft.exercises[exo.id].sets[idx];
        if (!row) return;
        row.completed = !row.completed;
        persistDraft(ui.activeTab);
        if (row.completed && store.userSettings.autoStartRestTimer) {
          startRestTimer(getExState(exo).currentRestSec, 'Repos · ' + exo.name);
        }
        renderPpl();
      } else if (action === 'toggle-exo-hist' && exo) {
        ui.openHistoryIds[exo.id] = !ui.openHistoryIds[exo.id];
        renderPpl();
      } else if (action === 'toggle-abs-round') {
        var rIdx = parseInt(actionBtn.getAttribute('data-round'), 10);
        draft.roundChecks[rIdx] = !draft.roundChecks[rIdx];
        draft.completedRounds = draft.roundChecks.filter(Boolean).length;
        persistDraft('abs');
        if (draft.roundChecks[rIdx] && store.userSettings.autoStartRestTimer) {
          startRestTimer(store.absCircuitState.currentRoundRestSec, 'Repos entre tours · Abdos');
        }
        renderPpl();
      } else if (action === 'toggle-abs-clean') {
        draft.cleanForm = draft.cleanForm === false;
        persistDraft('abs');
        renderPpl();
      } else if (action === 'finish-session') {
        finishActiveSession();
      } else if (action === 'rest-pause') {
        toggleRestPause();
      } else if (action === 'rest-plus15') {
        addRestSeconds(15);
      } else if (action === 'rest-skip') {
        stopRestTimer();
      } else if (action === 'open-settings') {
        ui.settingsMsg = '';
        ui.resetArmed = false;
        renderSettingsModal();
        document.getElementById('pplSettingsModal').classList.add('open');
      } else if (action === 'open-history') {
        renderHistoryModal();
        document.getElementById('pplHistoryModal').classList.add('open');
      }
    });

    root.addEventListener('change', function (e) {
      var inp = e.target;
      if (!inp || !inp.getAttribute || !inp.getAttribute('data-input-set')) return;
      var exoId = inp.getAttribute('data-exo');
      var sIdx = parseInt(inp.getAttribute('data-set'), 10);
      var field = inp.getAttribute('data-field');
      var draft = ensureWorkingDraft(ui.activeTab);
      if (!draft || !draft.exercises || !draft.exercises[exoId]) return;
      var setObj = draft.exercises[exoId].sets[sIdx];
      if (!setObj) return;
      var val = Math.max(0, roundKg(parseFloat(String(inp.value).replace(',', '.')) || 0));
      setObj[field] = val;
      if (field === 'reps' && !ui.unilatSplitIds[exoId]) {
        setObj.repsLeft = val;
        setObj.repsRight = val;
      }
      if (field === 'repsLeft' || field === 'repsRight') {
        setObj.reps = Math.min(setObj.repsLeft, setObj.repsRight);
      }
      persistDraft(ui.activeTab);
      if (field === 'loadKg') {
        var exoObj = DATA.EXERCISE_MAP[exoId];
        var unitEl = inp.parentNode ? inp.parentNode.querySelector('.ppl-num-unit') : null;
        if (exoObj && unitEl && !ui.unilatSplitIds[exoId]) {
          var cfgNow = getEffCfg(exoObj);
          unitEl.textContent = cfgNow.loadMode === 'bodyweight'
            ? (val === 0 ? 'PDC' : 'PDC +')
            : (cfgNow.loadMode === 'dumbbell_total_2h' ? 'kg 2M' : 'kg');
        }
      }
    });

    // Recap modal actions
    var recapBody = document.getElementById('pplRecapBody');
    if (recapBody) {
      recapBody.addEventListener('click', function (e) {
        var applyBtn = e.target.closest('[data-recap-apply]');
        if (applyBtn) {
          var id = applyBtn.getAttribute('data-recap-apply');
          var isAbs = applyBtn.getAttribute('data-recap-abs') === '1';
          if (isAbs && store.absCircuitState.pendingAdvice) {
            store.absCircuitState = ENGINE.applyAdvicePatch(store.absCircuitState, store.absCircuitState.pendingAdvice);
          } else if (store.exerciseProgressState[id] && store.exerciseProgressState[id].pendingAdvice) {
            store.exerciseProgressState[id] = ENGINE.applyAdvicePatch(store.exerciseProgressState[id], store.exerciseProgressState[id].pendingAdvice);
          }
          saveStore();
          openRecapModal();
          renderPpl();
          return;
        }
        var laterBtn = e.target.closest('[data-recap-later]');
        if (laterBtn) {
          laterBtn.closest('.ppl-advice-actions').style.display = 'none';
        }
      });
    }

    // Settings modal actions
    var settingsBody = document.getElementById('pplSettingsBody');
    if (settingsBody) {
      settingsBody.addEventListener('click', function (e) {
        var stepBtn = e.target.closest('[data-ppl-step]');
        if (stepBtn) {
          store.userSettings.dumbbellStepKg = parseFloat(stepBtn.getAttribute('data-ppl-step'));
          saveStore();
          renderSettingsModal();
          renderPpl();
          return;
        }
        var btn = e.target.closest('[data-ppl-set]');
        if (!btn) return;
        var cmd = btn.getAttribute('data-ppl-set');
        ui.settingsMsg = '';
        ui.settingsMsgError = false;

        if (cmd === 'max-minus') {
          store.userSettings.maxDumbbellKg = Math.max(2, roundKg(store.userSettings.maxDumbbellKg - 1));
          saveStore();
          renderSettingsModal();
        } else if (cmd === 'max-plus') {
          store.userSettings.maxDumbbellKg = Math.min(60, roundKg(store.userSettings.maxDumbbellKg + 1));
          saveStore();
          renderSettingsModal();
        } else if (cmd === 'auto-rest') {
          store.userSettings.autoStartRestTimer = !store.userSettings.autoStartRestTimer;
          saveStore();
          renderSettingsModal();
        } else if (cmd === 'export-json') {
          var jsonStr = JSON.stringify(store, null, 2);
          try {
            var blob = new Blob([jsonStr], { type: 'application/json' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = 'ppl-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            ui.settingsMsg = 'Export JSON téléchargé ✓';
          } catch (err) {
            ui.settingsMsg = 'Impossible de télécharger, copie le texte manuellement.';
            ui.settingsMsgError = true;
          }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(jsonStr).catch(function () {});
          }
          renderSettingsModal();
        } else if (cmd === 'import-file') {
          var fileInput = document.getElementById('pplImportFileInput');
          if (fileInput) fileInput.click();
        } else if (cmd === 'import-text') {
          var ta = document.getElementById('pplImportTextarea');
          var res = ENGINE.validateBackupPayload(ta ? ta.value : '');
          if (!res.ok) {
            ui.settingsMsg = 'Import refusé : ' + res.error;
            ui.settingsMsgError = true;
          } else {
            store = mergeMissingExercises(res.data);
            draftSessionMap = {};
            saveStore();
            ui.settingsMsg = 'Sauvegarde PPL importée ✓';
            renderPpl();
          }
          renderSettingsModal();
        } else if (cmd === 'reset-history') {
          if (!ui.resetArmed) {
            ui.resetArmed = true;
            if (ui.resetArmTimer) clearTimeout(ui.resetArmTimer);
            ui.resetArmTimer = setTimeout(function () {
              ui.resetArmed = false;
              renderSettingsModal();
            }, 5000);
            renderSettingsModal();
          } else {
            if (ui.resetArmTimer) clearTimeout(ui.resetArmTimer);
            ui.resetArmed = false;
            store = ENGINE.createInitialStore(DATA);
            draftSessionMap = {};
            saveStore();
            ui.settingsMsg = 'Historique et progression réinitialisés.';
            renderSettingsModal();
            renderPpl();
          }
        }
      });

      settingsBody.addEventListener('change', function (e) {
        if (e.target && e.target.id === 'pplImportFileInput' && e.target.files && e.target.files[0]) {
          var reader = new FileReader();
          reader.onload = function () {
            var res = ENGINE.validateBackupPayload(String(reader.result || ''));
            if (!res.ok) {
              ui.settingsMsg = 'Import refusé : ' + res.error;
              ui.settingsMsgError = true;
            } else {
              store = mergeMissingExercises(res.data);
              draftSessionMap = {};
              saveStore();
              ui.settingsMsg = 'Fichier JSON importé ✓';
              renderPpl();
            }
            renderSettingsModal();
          };
          reader.readAsText(e.target.files[0]);
        }
      });
    }

    // Fullscreen video modal controls
    var vModal = document.getElementById('pplVideoModal');
    if (vModal) {
      vModal.addEventListener('click', function (e) {
        if (e.target === vModal || e.target.closest('[data-vid-close]')) {
          closeVideoFullscreen();
          return;
        }
        var spBtn = e.target.closest('[data-modal-rate]');
        if (spBtn) {
          var rate = parseFloat(spBtn.getAttribute('data-modal-rate')) || 1;
          var vid = document.getElementById('pplVideoModalPlayer');
          if (vid) vid.playbackRate = rate;
          var all = vModal.querySelectorAll('[data-modal-rate]');
          for (var i = 0; i < all.length; i++) all[i].classList.toggle('active', all[i] === spBtn);
          return;
        }
        var ppBtn = e.target.closest('[data-modal-play]');
        if (ppBtn) {
          var v = document.getElementById('pplVideoModalPlayer');
          if (v) {
            if (v.paused) { v.play().catch(function () {}); ppBtn.textContent = '⏸ Pause'; }
            else { v.pause(); ppBtn.textContent = '▶ Lecture'; }
          }
        }
      });
    }

    // Top-level navigation hook (S1 / S2 / S3 / PPL)
    var pplTab = document.getElementById('pplMainTab');
    var allTabs = document.querySelectorAll('.session-tab');
    for (var i = 0; i < allTabs.length; i++) {
      (function (tab) {
        tab.addEventListener('click', function () {
          var val = tab.getAttribute('data-session');
          if (val === 'ppl') {
            document.body.classList.add('mode-ppl');
            for (var j = 0; j < allTabs.length; j++) {
              allTabs[j].classList.toggle('active', allTabs[j] === pplTab);
            }
            renderPpl();
          } else {
            document.body.classList.remove('mode-ppl');
            if (pplTab) pplTab.classList.remove('active');
            closeVideoFullscreen();
          }
        });
      })(allTabs[i]);
    }
  }

  function init() {
    bindEvents();
    renderPpl();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
