(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PPL_WORKOUT_DATA = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SCHEMA_VERSION = 1;

  var PLANNING_INFO = {
    title: 'Planning suggéré (compatible MMA)',
    summary: 'Push mer · Legs ven · Pull sam · Abdos 2–3×/sem.',
    restGuide: 'Repos : 60–90 s polyarticulaires · 45–60 s isolation · 30–45 s entre tours abdos. Inverser Pull/Legs évite d’enchaîner deux grosses séances lombaires + grip à 24 h d’intervalle (semaines lourdes en MMA : limite Pull à 2 curls).',
    schedule: [
      { day: 'Lun', activity: 'MMA', type: 'mma' },
      { day: 'Mar', activity: 'MMA', type: 'mma' },
      { day: 'Mer', activity: 'Push', type: 'ppl', sessionId: 'push' },
      { day: 'Jeu', activity: 'MMA', type: 'mma' },
      { day: 'Ven', activity: 'Legs', type: 'ppl', sessionId: 'legs' },
      { day: 'Sam', activity: 'Pull', type: 'ppl', sessionId: 'pull' },
      { day: 'Dim', activity: 'Repos', type: 'rest' }
    ]
  };

  var SESSIONS = [
    {
      id: 'push',
      label: 'Push',
      title: 'Push · Pecs, Épaules, Triceps',
      shortSub: 'Pecs · Épaules',
      suggestedDay: 'Mercredi',
      trackingMode: 'sets',
      exercises: [
        {
          id: 'push_elevated_pushups',
          sessionId: 'push',
          name: 'Pompes pieds surélevés (bord du lit)',
          muscles: 'Haut des pectoraux',
          role: 'Remplace le développé incliné sans banc.',
          cue: 'Mains écartées légèrement plus que les épaules, gainage strict, descends jusqu’à effleurer le sol.',
          setsTarget: 3,
          repMin: 8,
          repMax: 12,
          loadMode: 'bodyweight',
          defaultLoadKg: 0,
          maxKg: null,
          isUnilateral: false,
          isCompound: true,
          defaultRestSec: 90,
          restMinFloorSec: 60,
          pauseCue: 'bottom',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: 'weighted_backpack_pushups',
          videoFile: 'videos/ppl/push_elevated_pushups_ref.mp4',
          videoBadge: 'Animation de référence (pieds surélevés sur le bord du lit)',
          variants: [
            {
              id: 'default',
              label: 'Pieds surélevés',
              videoFile: 'videos/ppl/push_elevated_pushups_ref.mp4',
              videoBadge: 'Animation de référence (pieds surélevés sur le bord du lit)',
              loadMode: 'bodyweight',
              defaultLoadKg: 0,
              maxKg: null
            },
            {
              id: 'weighted_backpack_pushups',
              label: 'Lest sac à dos',
              videoFile: 'videos/ppl/push_elevated_pushups_ref.mp4',
              videoBadge: 'Animation de référence (pieds surélevés + sac à dos lesté)',
              loadMode: 'bodyweight',
              defaultLoadKg: 2,
              maxKg: null,
              isHarder: true
            }
          ]
        },
        {
          id: 'push_classic_pushups',
          sessionId: 'push',
          name: 'Pompes classiques (amplitude complète)',
          muscles: 'Pectoraux · Triceps',
          role: 'Force et volume global de poussée.',
          cue: 'Descente contrôlée, 1 s de pause en bas ; évolution possible en lest sac à dos.',
          setsTarget: 3,
          repMin: 10,
          repMax: 15,
          loadMode: 'bodyweight',
          defaultLoadKg: 0,
          maxKg: null,
          isUnilateral: false,
          isCompound: true,
          defaultRestSec: 90,
          restMinFloorSec: 60,
          pauseCue: 'bottom',
          tempoStageDefault: 2,
          activeVariantId: 'default',
          nextHarderVariantId: 'weighted_backpack_pushups',
          videoFile: 'videos/ppl/push_classic_pushups_ref.mp4',
          videoBadge: 'Animation de référence (amplitude complète)',
          variants: [
            {
              id: 'default',
              label: 'Poids de corps',
              videoFile: 'videos/ppl/push_classic_pushups_ref.mp4',
              videoBadge: 'Animation de référence (amplitude complète)',
              loadMode: 'bodyweight',
              defaultLoadKg: 0,
              maxKg: null
            },
            {
              id: 'weighted_backpack_pushups',
              label: 'Lest sac à dos',
              videoFile: 'videos/ppl/push_classic_pushups_ref.mp4',
              videoBadge: 'Animation de référence (ajouter un sac à dos lesté)',
              loadMode: 'bodyweight',
              defaultLoadKg: 2,
              maxKg: null,
              isHarder: true
            }
          ]
        },
        {
          id: 'push_floor_flyes',
          sessionId: 'push',
          name: 'Écartés au sol (Floor Flyes)',
          muscles: 'Pectoraux · Étirement',
          role: 'Isolation des pecs sans banc.',
          cue: 'Descente 3 s obligatoire (amplitude réduite au sol vs banc : le Hex Press ou des pompes lentes complètent très bien). Coudes légèrement fléchis jusqu’à effleurer le sol sans rebond.',
          setsTarget: 3,
          repMin: 12,
          repMax: 15,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 6,
          maxKg: 10,
          isUnilateral: false,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'bottom',
          tempoStageDefault: 1,
          preserveTempoOnLoadUp: true,
          activeVariantId: 'floor_flyes',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/push_floor_flyes.mp4',
          videoBadge: 'Vidéo de référence (montrée sur banc incliné, amplitude plus courte au sol)',
          variants: [
            {
              id: 'floor_flyes',
              label: 'Floor Flyes',
              videoFile: 'videos/ppl/push_floor_flyes.mp4',
              videoBadge: 'Vidéo de référence (montrée sur banc incliné, amplitude plus courte au sol)',
              setsTarget: 3,
              repMin: 12,
              repMax: 15,
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 6,
              maxKg: 10,
              defaultRestSec: 60,
              restMinFloorSec: 45,
              cue: 'Descente 3 s maintenue même en montant la charge (au sol, les coudes s’arrêtent plus tôt que sur banc). Effleure le sol sans rebond.'
            },
            {
              id: 'hex_press',
              label: 'Hex Press (alt.)',
              videoFile: 'videos/ppl/push_hex_press_alt.mp4',
              videoBadge: 'Vidéo de référence (réf. sur banc, à faire au sol)',
              setsTarget: 3,
              repMin: 12,
              repMax: 15,
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 8,
              maxKg: 10,
              defaultRestSec: 60,
              restMinFloorSec: 45,
              cue: 'Alternative si gêne épaules : presse les haltères l’un contre l’autre au sol.'
            },
            {
              id: 'floor_press',
              label: 'Floor Press (opt.)',
              videoFile: 'videos/ppl/push_floor_press_alt.mp4',
              videoBadge: 'Vidéo de référence (Floor Press au sol)',
              setsTarget: 4,
              repMin: 15,
              repMax: 20,
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 10,
              maxKg: 10,
              defaultRestSec: 60,
              restMinFloorSec: 45,
              cue: 'Optionnel : 4×15–20 à 10 kg/main, pose brève des triceps au sol sans rebond.'
            }
          ]
        },
        {
          id: 'push_shoulder_press',
          sessionId: 'push',
          name: 'Développé épaules à genoux',
          muscles: 'Épaules · Triceps',
          role: 'Force verticale avec gainage accru.',
          cue: 'Abdos et fessiers gainés, côtes rentrées (évite la cambrure vue en fin de clip). Coudes ~30° vers l’avant (plan scapulaire), pas à plat sur les côtés.',
          setsTarget: 3,
          repMin: 10,
          repMax: 12,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 7,
          maxKg: 10,
          isUnilateral: false,
          isCompound: true,
          defaultRestSec: 75,
          restMinFloorSec: 60,
          pauseCue: 'bottom',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/push_shoulder_press.mp4',
          videoBadge: null,
          variants: [
            {
              id: 'default',
              label: 'À genoux',
              videoFile: 'videos/ppl/push_shoulder_press.mp4',
              videoBadge: null,
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 7,
              maxKg: 10
            }
          ]
        },
        {
          id: 'push_lateral_raises',
          sessionId: 'push',
          name: 'Élévations latérales debout (ou à genoux)',
          muscles: 'Deltoïde latéral',
          role: 'Largeur d’épaules en isolation.',
          cue: 'Montée sans élan, trapèzes bas, coudes juste légèrement fléchis (15–20° — ne plie pas à 90° comme dans le clip), descente contrôlée.',
          setsTarget: 3,
          repMin: 12,
          repMax: 15,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 4,
          maxKg: 10,
          isUnilateral: false,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'top',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/push_lateral_raises.mp4',
          videoBadge: 'Vidéo de référence (montrée assise, à faire debout ou à genoux)',
          variants: [
            {
              id: 'default',
              label: 'Debout / à genoux',
              videoFile: 'videos/ppl/push_lateral_raises.mp4',
              videoBadge: 'Vidéo de référence (montrée assise, à faire debout ou à genoux)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 4,
              maxKg: 10
            }
          ]
        },
        {
          id: 'push_overhead_triceps',
          sessionId: 'push',
          name: 'Extension triceps au-dessus de la tête',
          muscles: 'Triceps (longue portion)',
          role: 'Étirement complet des triceps.',
          cue: 'Coudes serrés ; passer en unilatéral à 1 bras dès que 15 reps propres à 10 kg (2 mains) sont validées.',
          setsTarget: 3,
          repMin: 12,
          repMax: 15,
          loadMode: 'dumbbell_total_2h',
          defaultLoadKg: 10,
          maxKg: 10,
          isUnilateral: false,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'bottom',
          tempoStageDefault: 0,
          activeVariantId: 'two_hands',
          nextHarderVariantId: 'unilateral_1arm',
          videoFile: 'videos/ppl/push_overhead_triceps.mp4',
          videoBadge: null,
          variants: [
            {
              id: 'two_hands',
              label: '2 mains',
              videoFile: 'videos/ppl/push_overhead_triceps.mp4',
              videoBadge: null,
              loadMode: 'dumbbell_total_2h',
              defaultLoadKg: 10,
              maxKg: 10,
              isUnilateral: false,
              defaultRestSec: 60,
              restMinFloorSec: 45,
              cue: 'Coudes serrés ; passer en unilatéral à 1 bras dès que 15 reps propres à 10 kg (2 mains) sont validées.'
            },
            {
              id: 'unilateral_1arm',
              label: '1 bras (unilat.)',
              videoFile: 'videos/ppl/push_overhead_triceps.mp4',
              videoBadge: 'Variante 1 bras (clip montré à 2 mains)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 5,
              maxKg: 10,
              isUnilateral: true,
              defaultRestSec: 60,
              restMinFloorSec: 45,
              isHarder: true,
              cue: '1 haltère (5–8 kg), coude pointé vers le plafond, contrôle complet en descente.'
            }
          ]
        }
      ]
    },
    {
      id: 'pull',
      label: 'Pull',
      title: 'Pull · Dos, Arrière d’épaule, Bras',
      shortSub: 'Dos · Bras',
      suggestedDay: 'Samedi',
      trackingMode: 'sets',
      exercises: [
        {
          id: 'pull_row_wide',
          sessionId: 'pull',
          name: 'Rowing buste penché coudes ouverts',
          muscles: 'Haut du dos · Rhomboïdes',
          role: 'Épaisseur du dos et posture.',
          cue: 'Buste quasi parallèle au sol, pause 1–2 s en haut. (Le texte incrusté du clip affiche 10–12 reps : suis l’objectif affiché ici.)',
          setsTarget: 3,
          repMin: 12,
          repMax: 15,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 8,
          maxKg: 10,
          isUnilateral: false,
          isCompound: true,
          defaultRestSec: 75,
          restMinFloorSec: 60,
          pauseCue: 'top',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/pull_row_wide.mp4',
          videoBadge: 'Note : le clip affiche « 10–12 reps » ; l’objectif du programme est 12–15.',
          variants: [
            {
              id: 'default',
              label: 'Coudes ouverts',
              videoFile: 'videos/ppl/pull_row_wide.mp4',
              videoBadge: 'Note : le clip affiche « 10–12 reps » ; l’objectif du programme est 12–15.',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 8,
              maxKg: 10
            }
          ]
        },
        {
          id: 'pull_row_close',
          sessionId: 'pull',
          name: 'Rowing buste penché unilatéral (dorsaux)',
          muscles: 'Dorsaux · Gainage',
          role: 'Amplitude unilatérale pour la largeur du dos.',
          cue: 'Descente 3 s + pause 1 s en haut, coude proche du corps.',
          setsTarget: 3,
          repMin: 12,
          repMax: 15,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 10,
          maxKg: 10,
          isUnilateral: true,
          isCompound: true,
          defaultRestSec: 75,
          restMinFloorSec: 60,
          pauseCue: 'top',
          tempoStageDefault: 2,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/pull_row_close.mp4',
          videoBadge: 'Réf. coudes serrés (2 bras dans le clip ; le texte « 10–12 per side » incrusté est trompeur — suis 12–15/côté)',
          variants: [
            {
              id: 'default',
              label: 'Unilatéral',
              videoFile: 'videos/ppl/pull_row_close.mp4',
              videoBadge: 'Réf. coudes serrés (2 bras dans le clip ; le texte « 10–12 per side » incrusté est trompeur — suis 12–15/côté)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 10,
              maxKg: 10,
              isUnilateral: true
            }
          ]
        },
        {
          id: 'pull_rear_delt_fly',
          sessionId: 'pull',
          name: 'Oiseau buste penché',
          muscles: 'Arrière d’épaule',
          role: 'Équilibre postural et stabilité d’épaule.',
          cue: 'Zéro élan du buste. (Le clip affiche « 8–10 reps » : suis bien 15–20 reps ici.)',
          setsTarget: 3,
          repMin: 15,
          repMax: 20,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 4,
          maxKg: 10,
          isUnilateral: false,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'top',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/pull_rear_delt_fly.mp4',
          videoBadge: 'Note : le clip affiche « 8–10 reps » ; l’objectif du programme est 15–20.',
          variants: [
            {
              id: 'default',
              label: 'Standard',
              videoFile: 'videos/ppl/pull_rear_delt_fly.mp4',
              videoBadge: 'Note : le clip affiche « 8–10 reps » ; l’objectif du programme est 15–20.',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 4,
              maxKg: 10
            }
          ]
        },
        {
          id: 'pull_upright_row',
          sessionId: 'pull',
          name: 'Tirage menton',
          muscles: 'Trapèzes · Deltoïdes',
          role: 'Renforcement trapèzes supérieurs et épaules.',
          cue: '⚠️ Épaules : arrête les coudes SOUS la hauteur des épaules / sternum (ne monte pas aussi haut que dans le clip). Si pincement devant l’épaule (surtout avec MMA), remplace par des shrugs haltères.',
          setsTarget: 3,
          repMin: 12,
          repMax: 15,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 8,
          maxKg: 10,
          isUnilateral: false,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'top',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/pull_upright_row.mp4',
          videoBadge: null,
          variants: [
            {
              id: 'default',
              label: 'Standard',
              videoFile: 'videos/ppl/pull_upright_row.mp4',
              videoBadge: null,
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 8,
              maxKg: 10
            }
          ]
        },
        {
          id: 'pull_bicep_curl',
          sessionId: 'pull',
          name: 'Curl biceps en supination',
          muscles: 'Biceps',
          role: 'Isolation principale des biceps.',
          cue: 'Paumes vers le haut, coudes fixes, contrôle complet.',
          setsTarget: 3,
          repMin: 10,
          repMax: 12,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 6,
          maxKg: 10,
          isUnilateral: false,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'top',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/pull_bicep_curl.mp4',
          videoBadge: null,
          variants: [
            {
              id: 'default',
              label: 'Supination',
              videoFile: 'videos/ppl/pull_bicep_curl.mp4',
              videoBadge: null,
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 6,
              maxKg: 10
            }
          ]
        },
        {
          id: 'pull_hammer_curl',
          sessionId: 'pull',
          name: 'Curl marteau',
          muscles: 'Brachial · Avant-bras',
          role: 'Épaisseur du bras et force de grip.',
          cue: 'Coudes fixes contre les côtes.',
          setsTarget: 3,
          repMin: 10,
          repMax: 12,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 7,
          maxKg: 10,
          isUnilateral: false,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'top',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/pull_hammer_curl.mp4',
          videoBadge: null,
          variants: [
            {
              id: 'default',
              label: 'Marteau',
              videoFile: 'videos/ppl/pull_hammer_curl.mp4',
              videoBadge: null,
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 7,
              maxKg: 10
            }
          ]
        },
        {
          id: 'pull_reverse_curl',
          sessionId: 'pull',
          name: 'Curl inversé (pronation)',
          muscles: 'Avant-bras · Grip',
          role: 'Renforcement avant-bras et poignets.',
          cue: 'Descente lente pour bien cibler les avant-bras ; stoppe un peu avant la verticale (ne monte pas aussi haut que dans le clip pour garder la tension). Semaine lourde MMA : optionnel si avant-bras déjà saturés.',
          setsTarget: 3,
          repMin: 10,
          repMax: 12,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 4,
          maxKg: 10,
          isUnilateral: false,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'top',
          tempoStageDefault: 0,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/pull_reverse_curl.mp4',
          videoBadge: null,
          variants: [
            {
              id: 'default',
              label: 'Pronation',
              videoFile: 'videos/ppl/pull_reverse_curl.mp4',
              videoBadge: null,
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 4,
              maxKg: 10
            }
          ]
        }
      ]
    },
    {
      id: 'legs',
      label: 'Legs',
      title: 'Legs · Jambes & Fessiers',
      shortSub: 'Jambes · Fessiers',
      suggestedDay: 'Vendredi',
      trackingMode: 'sets',
      exercises: [
        {
          id: 'legs_split_squat',
          sessionId: 'legs',
          name: 'Split Squat (ou Squat Bulgare)',
          muscles: 'Quadriceps · Fessiers',
          role: 'Unilatéral lourd avec 2 haltères.',
          cue: 'Pied arrière au sol (split squat) pour débuter, puis surélevé sur le bord du lit (bulgare) pour progresser.',
          setsTarget: 3,
          repMin: 10,
          repMax: 12,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 8,
          maxKg: 10,
          isUnilateral: true,
          isCompound: true,
          defaultRestSec: 90,
          restMinFloorSec: 60,
          pauseCue: 'bottom',
          tempoStageDefault: 0,
          activeVariantId: 'split_squat',
          nextHarderVariantId: 'bulgarian_split_squat',
          videoFile: 'videos/ppl/legs_split_squat_ref.mp4',
          videoBadge: 'Animation de référence (à exécuter avec 2 haltères en main)',
          variants: [
            {
              id: 'split_squat',
              label: 'Split Squat',
              videoFile: 'videos/ppl/legs_split_squat_ref.mp4',
              videoBadge: 'Animation de référence (à exécuter avec 2 haltères en main)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 8,
              maxKg: 10,
              isUnilateral: true,
              cue: 'Pied arrière au sol, descends contrôlé jusqu’à frôler le sol avec le genou arrière.'
            },
            {
              id: 'bulgarian_split_squat',
              label: 'Squat Bulgare',
              videoFile: 'videos/ppl/legs_bulgarian_split_squat_ref.mp4',
              videoBadge: 'Animation de référence (pied arrière surélevé sur le bord du lit)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 8,
              maxKg: 10,
              isUnilateral: true,
              isHarder: true,
              cue: 'Pied arrière surélevé sur le bord du lit, buste légèrement penché, amplitude maximale.'
            }
          ]
        },
        {
          id: 'legs_squat_dumbbells',
          sessionId: 'legs',
          name: 'Squat aux 2 haltères (sur les épaules)',
          muscles: 'Quadriceps · Fessiers',
          role: 'Charge maximale jambes (20 kg total).',
          cue: 'Descente 3 s + pause 1 s en bas. Variante possible : pieds plus ouverts (sumo) pour les adducteurs.',
          setsTarget: 3,
          repMin: 15,
          repMax: 20,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 10,
          maxKg: 10,
          isUnilateral: false,
          isCompound: true,
          defaultRestSec: 90,
          restMinFloorSec: 60,
          pauseCue: 'bottom',
          tempoStageDefault: 2,
          activeVariantId: 'classic_2db',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/legs_squat_ref_goblet.mp4',
          videoBadge: 'Vidéo de référence (Goblet Squat à 1 haltère, à adapter avec 2 haltères sur les épaules)',
          variants: [
            {
              id: 'classic_2db',
              label: '2 haltères (réf. Goblet)',
              videoFile: 'videos/ppl/legs_squat_ref_goblet.mp4',
              videoBadge: 'Vidéo de référence (Goblet Squat à 1 haltère, à adapter avec 2 haltères sur les épaules)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 10,
              maxKg: 10
            },
            {
              id: 'sumo_squat',
              label: 'Sumo (optionnel)',
              videoFile: 'videos/ppl/legs_squat_ref_sumo.mp4',
              videoBadge: 'Vidéo de référence (variante sumo, adducteurs)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 10,
              maxKg: 10,
              cue: 'Pieds plus écartés, pointes ouvertes, pousse les genoux vers l’extérieur.'
            }
          ]
        },
        {
          id: 'legs_rdl_bstance',
          sessionId: 'legs',
          name: 'RDL en B-Stance (unilatéral décalé)',
          muscles: 'Ischio-jambiers · Fessiers',
          role: 'Charnière de hanche unilatérale.',
          cue: 'Pied arrière en retrait sur la pointe pour l’équilibre, charnière de hanche stricte. Stoppe dès que les hanches ne reculent plus, dos neutre (ne copie pas le léger arrondi lombaire en bas du clip).',
          setsTarget: 3,
          repMin: 10,
          repMax: 12,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 10,
          maxKg: 10,
          isUnilateral: true,
          isCompound: true,
          defaultRestSec: 75,
          restMinFloorSec: 60,
          pauseCue: 'bottom',
          tempoStageDefault: 0,
          activeVariantId: 'bstance',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/legs_rdl_ref.mp4',
          videoBadge: 'Vidéo de référence (RDL classique 2 jambes, à faire en B-Stance)',
          variants: [
            {
              id: 'bstance',
              label: 'Réf. RDL',
              videoFile: 'videos/ppl/legs_rdl_ref.mp4',
              videoBadge: 'Vidéo de référence (RDL classique 2 jambes, à faire en B-Stance)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 10,
              maxKg: 10,
              isUnilateral: true
            },
            {
              id: 'angle_guide',
              label: 'Guide d’angle',
              videoFile: 'videos/ppl/legs_rdl_angle_guide.mp4',
              videoBadge: 'Clip pédagogique secondaire (repères d’angle hanche/genou)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 10,
              maxKg: 10,
              isUnilateral: true,
              isGuideOnly: true
            }
          ]
        },
        {
          id: 'legs_glute_bridge',
          sessionId: 'legs',
          name: 'Pont fessier unilatéral (1 jambe)',
          muscles: 'Fessiers · Ischios',
          role: 'Extension de hanche avec pause en contraction.',
          cue: 'Haltère sur la hanche, pause 2 s de contraction en haut.',
          setsTarget: 3,
          repMin: 12,
          repMax: 15,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 10,
          maxKg: 10,
          isUnilateral: true,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'top',
          tempoStageDefault: 2,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/legs_glute_bridge_ref.mp4',
          videoBadge: 'Vidéo de référence (2 jambes et 2 haltères dans le clip ; fais-le sur 1 jambe avec 1×10 kg)',
          variants: [
            {
              id: 'default',
              label: '1 jambe',
              videoFile: 'videos/ppl/legs_glute_bridge_ref.mp4',
              videoBadge: 'Vidéo de référence (2 jambes et 2 haltères dans le clip ; fais-le sur 1 jambe avec 1×10 kg)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 10,
              maxKg: 10,
              isUnilateral: true
            }
          ]
        },
        {
          id: 'legs_calf_raise',
          sessionId: 'legs',
          name: 'Extensions mollets unilatérales',
          muscles: 'Mollets',
          role: 'Amplitude complète sur 1 jambe.',
          cue: '1 main au mur pour l’équilibre, pause 1 s en haut + descente 2 s.',
          setsTarget: 3,
          repMin: 12,
          repMax: 15,
          loadMode: 'dumbbell_per_hand',
          defaultLoadKg: 10,
          maxKg: 10,
          isUnilateral: true,
          isCompound: false,
          defaultRestSec: 60,
          restMinFloorSec: 45,
          pauseCue: 'top',
          tempoStageDefault: 2,
          activeVariantId: 'default',
          nextHarderVariantId: null,
          videoFile: 'videos/ppl/legs_calf_raise_ref.mp4',
          videoBadge: 'Vidéo de référence (2 jambes et 2 haltères dans le clip ; fais-le sur 1 jambe avec 1×10 kg)',
          variants: [
            {
              id: 'default',
              label: '1 jambe',
              videoFile: 'videos/ppl/legs_calf_raise_ref.mp4',
              videoBadge: 'Vidéo de référence (2 jambes et 2 haltères dans le clip ; fais-le sur 1 jambe avec 1×10 kg)',
              loadMode: 'dumbbell_per_hand',
              defaultLoadKg: 10,
              maxKg: 10,
              isUnilateral: true
            }
          ]
        }
      ]
    },
    {
      id: 'abs',
      label: 'Abdos',
      title: 'Finisher Abdos · Mur & Sol',
      shortSub: '2–3 tours',
      suggestedDay: '2–3× / sem.',
      trackingMode: 'circuit_rounds',
      roundsMin: 2,
      roundsMax: 3,
      defaultRoundRestSec: 45,
      roundRestFloorSec: 30,
      exercises: [
        {
          id: 'abs_toe_touch',
          sessionId: 'abs',
          name: 'Crunch jambes tendues au mur (toucher chevilles)',
          muscles: 'Grand droit (haut)',
          cue: 'Décolle les omoplates en cherchant les chevilles, expire en montant.',
          baseReps: 12,
          repsLabel: '12 reps',
          isUnilateral: false,
          videoFile: 'videos/ppl/abs_toe_touch.mp4',
          videoBadge: null
        },
        {
          id: 'abs_middle_crunch',
          sessionId: 'abs',
          name: 'Crunch central jambes écartées au mur',
          muscles: 'Grand droit',
          cue: 'Bas du dos plaqué au sol, contrôle chaque montée sans tirer sur la nuque.',
          baseReps: 10,
          repsLabel: '10 reps',
          isUnilateral: false,
          videoFile: 'videos/ppl/abs_middle_crunch.mp4',
          videoBadge: null
        },
        {
          id: 'abs_obliques',
          sessionId: 'abs',
          name: 'Crunch obliques croisé',
          muscles: 'Obliques',
          cue: 'Alterne proprement côté droit et côté gauche sans à-coup.',
          baseReps: 8,
          repsLabel: '8 reps / côté',
          isUnilateral: true,
          videoFile: 'videos/ppl/abs_obliques.mp4',
          videoBadge: null
        },
        {
          id: 'abs_knee_tucks',
          sessionId: 'abs',
          name: 'Relevés de jambes / knee tucks dos au mur',
          muscles: 'Grand droit (bas)',
          cue: 'Dos bien calé contre le mur sans cambrer. Le clip alterne maintien jambes tendues et knee tucks : commence genoux fléchis si le bas du dos tire. (Pour un tronc équilibré MMA/JJB, complète occasionnellement par du dead bug ou gainage latéral.)',
          baseReps: 12,
          repsLabel: '12 reps',
          isUnilateral: false,
          videoFile: 'videos/ppl/abs_knee_tucks.mp4',
          videoBadge: null
        }
      ]
    }
  ];

  var SESSION_MAP = {};
  var EXERCISE_MAP = {};
  for (var i = 0; i < SESSIONS.length; i++) {
    var s = SESSIONS[i];
    SESSION_MAP[s.id] = s;
    for (var j = 0; j < s.exercises.length; j++) {
      EXERCISE_MAP[s.exercises[j].id] = s.exercises[j];
    }
  }

  return {
    SCHEMA_VERSION: SCHEMA_VERSION,
    PLANNING_INFO: PLANNING_INFO,
    SESSIONS: SESSIONS,
    SESSION_MAP: SESSION_MAP,
    EXERCISE_MAP: EXERCISE_MAP
  };
}));
