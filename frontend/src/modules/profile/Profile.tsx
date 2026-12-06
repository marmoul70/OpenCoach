import {
  Activity,
  Gauge,
  HeartPulse,
  Ruler,
  Scale,
} from 'lucide-react'

import {
  useState,
} from 'react'

import {
  MetricTooltip,
} from '../../components/metrics/MetricTooltip'

import {
  updateAthleteProfile,
  useAthleteProfile,
} from '../../core/profile'

import {
  AthleteEquipmentSection,
} from './sections/AthleteEquipmentSection'

import {
  AthleteNutritionSection,
} from './sections/AthleteNutritionSection'

import {
  AthleteTrainingSection,
} from './sections/AthleteTrainingSection'

import {
  parseOptionalNumber,
} from '../../lib/number'

import {
  ProfileCard,
} from './Profile/ProfileCard'

import {
  SnapshotMetric,
  ReadMetric,
  CompactMetric,
  ModernField,
} from './Profile/parts'

import {
  HeartRateZone,
} from './Profile/HeartRateZone'

import {
  ThresholdSuggestionCard,
} from './Profile/ThresholdSuggestionCard'

import type {
  ThresholdSuggestion,
} from './Profile/ThresholdSuggestionCard'

import {
  buildHeartRateZone,
  displayValue,
  valueWithUnit,
} from './Profile/utils'


export function Profile() {
  const profile =
    useAthleteProfile()

  const [
    heightCm,
    setHeightCm,
  ] = useState(
    profile.body.heightCm
      ?.toString()
    ?? '',
  )

  const [
    weightKg,
    setWeightKg,
  ] = useState(
    profile.body.weightKg
      ?.toString()
    ?? '',
  )

  const [
    maxHeartRate,
    setMaxHeartRate,
  ] = useState(
    profile.physiology
      .maxHeartRate
      ?.toString()
    ?? '',
  )

  const [
    restingHeartRate,
    setRestingHeartRate,
  ] = useState(
    profile.physiology
      .restingHeartRate
      ?.toString()
    ?? '',
  )

  const [
    vma,
    setVma,
  ] = useState(
    profile.physiology.vma
      ?.toString()
    ?? '',
  )

  const [
    thresholdHeartRate1,
    setThresholdHeartRate1,
  ] = useState(
    profile.physiology
      .thresholdHeartRate1
      ?.toString()
    ?? '',
  )

  const [
    thresholdHeartRate2,
    setThresholdHeartRate2,
  ] = useState(
    profile.physiology
      .thresholdHeartRate2
      ?.toString()
    ?? '',
  )

  const [
    z1Max,
    setZ1Max,
  ] = useState(
    profile.physiology
      .heartRateZones
      .z1
      ?.maxBpm
      ?.toString()
    ?? '',
  )

  const [
    z2Max,
    setZ2Max,
  ] = useState(
    profile.physiology
      .heartRateZones
      .z2
      ?.maxBpm
      ?.toString()
    ?? '',
  )

  const [
    z3Max,
    setZ3Max,
  ] = useState(
    profile.physiology
      .heartRateZones
      .z3
      ?.maxBpm
      ?.toString()
    ?? '',
  )

  const [
    z4Max,
    setZ4Max,
  ] = useState(
    profile.physiology
      .heartRateZones
      .z4
      ?.maxBpm
      ?.toString()
    ?? '',
  )

  const [
    z5Max,
    setZ5Max,
  ] = useState(
    profile.physiology
      .heartRateZones
      .z5
      ?.maxBpm
      ?.toString()
    ?? '',
  )

  const [
    editingBody,
    setEditingBody,
  ] = useState(false)

  const [
    editingPhysiology,
    setEditingPhysiology,
  ] = useState(false)

  const [
    savedSection,
    setSavedSection,
  ] = useState<string | null>(
    null,
  )


  async function handleSaveBody() {
    await updateAthleteProfile(
      currentProfile => ({
        ...currentProfile,

        body: {
          ...currentProfile.body,

          heightCm:
            parseOptionalNumber(
              heightCm,
            ),

          weightKg:
            parseOptionalNumber(
              weightKg,
            ),
        },
      }),
    )

    setEditingBody(false)

    showSaved('body')
  }


  async function handleSavePhysiology() {
    await updateAthleteProfile(
      currentProfile => ({
        ...currentProfile,

        physiology: {
          ...currentProfile
            .physiology,

          vma:
            parseOptionalNumber(
              vma,
            ),

          maxHeartRate:
            parseOptionalNumber(
              maxHeartRate,
            ),

          restingHeartRate:
            parseOptionalNumber(
              restingHeartRate,
            ),

          thresholdHeartRate1:
            parseOptionalNumber(
              thresholdHeartRate1,
            ),

          thresholdHeartRate2:
            parseOptionalNumber(
              thresholdHeartRate2,
            ),

          heartRateZones: {
            z1:
              buildHeartRateZone(
                z1Max,
              ),

            z2:
              buildHeartRateZone(
                z2Max,
              ),

            z3:
              buildHeartRateZone(
                z3Max,
              ),

            z4:
              buildHeartRateZone(
                z4Max,
              ),

            z5:
              buildHeartRateZone(
                z5Max,
              ),
          },
        },
      }),
    )

    setEditingPhysiology(false)

    showSaved(
      'physiology',
    )
  }


  async function handleApplyThresholdSuggestion(
    suggestion: ThresholdSuggestion,
  ) {
    const zones = suggestion.proposed_zone_max_bpm
    const zone = (name: string) =>
      zones[name] === undefined
        ? undefined
        : { maxBpm: zones[name] }

    await updateAthleteProfile(
      currentProfile => ({
        ...currentProfile,
        physiology: {
          ...currentProfile.physiology,
          thresholdHeartRate2:
            suggestion.lactate_threshold_bpm,
          heartRateZones: {
            z1: zone('z1'),
            z2: zone('z2'),
            z3: zone('z3'),
            z4: zone('z4'),
            z5: zone('z5'),
          },
        },
      }),
    )

    setThresholdHeartRate2(
      String(suggestion.lactate_threshold_bpm),
    )
    setZ1Max(zones.z1?.toString() ?? '')
    setZ2Max(zones.z2?.toString() ?? '')
    setZ3Max(zones.z3?.toString() ?? '')
    setZ4Max(zones.z4?.toString() ?? '')
    setZ5Max(zones.z5?.toString() ?? '')

    showSaved(
      'physiology',
    )
  }


  function handleResetBody() {
    setHeightCm(
      profile.body.heightCm
        ?.toString()
      ?? '',
    )

    setWeightKg(
      profile.body.weightKg
        ?.toString()
      ?? '',
    )

    setEditingBody(false)
    setSavedSection(null)
  }


  function handleResetPhysiology() {
    setMaxHeartRate(
      profile.physiology
        .maxHeartRate
        ?.toString()
      ?? '',
    )

    setRestingHeartRate(
      profile.physiology
        .restingHeartRate
        ?.toString()
      ?? '',
    )

    setVma(
      profile.physiology.vma
        ?.toString()
      ?? '',
    )

    setThresholdHeartRate1(
      profile.physiology
        .thresholdHeartRate1
        ?.toString()
      ?? '',
    )

    setThresholdHeartRate2(
      profile.physiology
        .thresholdHeartRate2
        ?.toString()
      ?? '',
    )

    setZ1Max(
      profile.physiology
        .heartRateZones
        .z1
        ?.maxBpm
        ?.toString()
      ?? '',
    )

    setZ2Max(
      profile.physiology
        .heartRateZones
        .z2
        ?.maxBpm
        ?.toString()
      ?? '',
    )

    setZ3Max(
      profile.physiology
        .heartRateZones
        .z3
        ?.maxBpm
        ?.toString()
      ?? '',
    )

    setZ4Max(
      profile.physiology
        .heartRateZones
        .z4
        ?.maxBpm
        ?.toString()
      ?? '',
    )

    setZ5Max(
      profile.physiology
        .heartRateZones
        .z5
        ?.maxBpm
        ?.toString()
      ?? '',
    )

    setEditingPhysiology(false)
    setSavedSection(null)
  }


  function showSaved(
    section: string,
  ) {
    setSavedSection(section)

    window.setTimeout(
      () => {
        setSavedSection(
          current =>
            current === section
              ? null
              : current,
        )
      },
      2000,
    )
  }


  return (
    <main
      className="
        min-h-screen
        bg-[var(--oc-page)]
        dark:bg-[var(--oc-page)]
      "
    >
      <div
        className="
          mx-auto
          max-w-[1380px]
          px-3
          py-4
          sm:px-5
          lg:px-5
          lg:py-[18px]
        "
      >

        {/* PAGE HEADER */}

        <header
          className="
            mb-4
            flex
            items-end
            justify-between
            gap-4
          "
        >
          <div>
            <p
              className="
                text-[10px]
                font-bold
                uppercase
                tracking-[0.13em]
                text-emerald-600
                dark:text-emerald-400
              "
            >
              Athlète
            </p>

            <h1
              className="
                oc-page-title
              "
            >
              Profil sportif
            </h1>

            <p
              className="
                mt-1
                max-w-2xl
                text-[11.5px]
                text-slate-400
                dark:text-slate-500
              "
            >
              Les données utilisées par
              OpenCoach pour individualiser
              ton entraînement.
            </p>
          </div>
        </header>


        {/* ATHLETE SNAPSHOT */}

        <section
          className="
            overflow-hidden
            rounded-[14px]
            border
            border-black/[0.07]
            bg-white
            shadow-[0_1px_2px_rgba(15,23,42,0.025)]
            dark:border-white/[0.075]
            dark:bg-[#151b1f]
          "
        >
          <div
            className="
              border-b
              border-black/[0.06]
              px-3.5
              py-3
              dark:border-white/[0.07]
              sm:px-4
            "
          >
            <div
              className="
                flex
                items-center
                gap-2
              "
            >
              <div
                className="
                  flex
                  h-8
                  w-8
                  items-center
                  justify-center
                  rounded-[9px]
                  bg-emerald-50
                  text-emerald-600
                  dark:bg-emerald-500/[0.08]
                  dark:text-emerald-400
                "
              >
                <Activity
                  className="
                    h-4
                    w-4
                  "
                />
              </div>

              <div>
                <h2
                  className="
                    text-[12.5px]
                    font-semibold
                    text-slate-900
                    dark:text-slate-100
                  "
                >
                  Profil athlète
                </h2>

                <p
                  className="
                    mt-0.5
                    text-[9.5px]
                    text-slate-400
                    dark:text-slate-500
                  "
                >
                  Paramètres principaux
                </p>
              </div>
            </div>
          </div>


          <div
            className="
              grid
              grid-cols-2
              divide-x
              divide-y
              divide-black/[0.055]
              dark:divide-white/[0.06]
              sm:grid-cols-4
              sm:divide-y-0
            "
          >
            <SnapshotMetric
              label="VMA"
              value={
                displayValue(
                  vma,
                  '—',
                )
              }
              unit="km/h"
            />

            <SnapshotMetric
              label="FC max"
              value={
                displayValue(
                  maxHeartRate,
                  '—',
                )
              }
              unit="bpm"
            />

            <SnapshotMetric
              label="FC repos"
              value={
                displayValue(
                  restingHeartRate,
                  '—',
                )
              }
              unit="bpm"
            />

            <SnapshotMetric
              label="Poids"
              value={
                displayValue(
                  weightKg,
                  '—',
                )
              }
              unit="kg"
            />
          </div>
        </section>


        {/* MAIN GRID */}

        <div
          className="
            mt-3
            grid
            gap-3
            lg:grid-cols-[0.72fr_1.28fr]
          "
        >

          {/* BODY */}

          <ProfileCard
            title="Physique"
            description="Mensurations corporelles"
            icon={
              <Scale
                className="h-4 w-4"
              />
            }
            editing={editingBody}
            saved={
              savedSection === 'body'
            }
            onEdit={() =>
              setEditingBody(true)
            }
            onCancel={
              handleResetBody
            }
            onSave={
              handleSaveBody
            }
          >
            {editingBody ? (
              <div
                className="
                  grid
                  gap-3
                  sm:grid-cols-2
                  lg:grid-cols-1
                  xl:grid-cols-2
                "
              >
                <ModernField
                  label="Taille"
                  value={heightCm}
                  onChange={
                    setHeightCm
                  }
                  unit="cm"
                  min="100"
                  max="250"
                  step="1"
                />

                <ModernField
                  label="Poids"
                  value={weightKg}
                  onChange={
                    setWeightKg
                  }
                  unit="kg"
                  min="30"
                  max="250"
                  step="0.1"
                />
              </div>
            ) : (
              <div
                className="
                  grid
                  grid-cols-2
                  gap-2
                "
              >
                <ReadMetric
                  icon={
                    <Ruler
                      className="
                        h-3.5
                        w-3.5
                      "
                    />
                  }
                  label="Taille"
                  value={
                    heightCm
                      ? `${heightCm} cm`
                      : 'Non renseignée'
                  }
                />

                <ReadMetric
                  icon={
                    <Scale
                      className="
                        h-3.5
                        w-3.5
                      "
                    />
                  }
                  label="Poids"
                  value={
                    weightKg
                      ? `${weightKg} kg`
                      : 'Non renseigné'
                  }
                />
              </div>
            )}
          </ProfileCard>


          {/* PHYSIOLOGY */}

          <ThresholdSuggestionCard
            onApply={
              handleApplyThresholdSuggestion
            }
          />

          <ProfileCard
            title="Physiologie"
            description="Repères de performance"
            icon={
              <HeartPulse
                className="h-4 w-4"
              />
            }
            editing={
              editingPhysiology
            }
            saved={
              savedSection
              === 'physiology'
            }
            onEdit={() =>
              setEditingPhysiology(
                true,
              )
            }
            onCancel={
              handleResetPhysiology
            }
            onSave={
              handleSavePhysiology
            }
          >
            {editingPhysiology ? (
              <div
                className="
                  grid
                  gap-3
                  sm:grid-cols-2
                  xl:grid-cols-5
                "
              >
                <ModernField
                  label={
                    <MetricTooltip
                      metric="vma"
                      label="VMA"
                    />
                  }
                  value={vma}
                  onChange={setVma}
                  unit="km/h"
                  min="5"
                  max="30"
                  step="0.1"
                />

                <ModernField
                  label={
                    <MetricTooltip
                      metric="max_hr"
                      label="FC max"
                    />
                  }
                  value={
                    maxHeartRate
                  }
                  onChange={
                    setMaxHeartRate
                  }
                  unit="bpm"
                  min="100"
                  max="230"
                  step="1"
                />

                <ModernField
                  label="FC repos"
                  value={
                    restingHeartRate
                  }
                  onChange={
                    setRestingHeartRate
                  }
                  unit="bpm"
                  min="30"
                  max="120"
                  step="1"
                />

                <ModernField
                  label={
                    <MetricTooltip
                      metric="sv1"
                      label="SV1"
                    />
                  }
                  value={
                    thresholdHeartRate1
                  }
                  onChange={
                    setThresholdHeartRate1
                  }
                  unit="bpm"
                  min="100"
                  max="220"
                  step="1"
                />

                <ModernField
                  label={
                    <MetricTooltip
                      metric="sv2"
                      label="SV2"
                    />
                  }
                  value={
                    thresholdHeartRate2
                  }
                  onChange={
                    setThresholdHeartRate2
                  }
                  unit="bpm"
                  min="100"
                  max="220"
                  step="1"
                />
              </div>
            ) : (
              <div
                className="
                  grid
                  grid-cols-2
                  gap-2
                  sm:grid-cols-5
                "
              >
                <CompactMetric
                  label="VMA"
                  value={
                    valueWithUnit(
                      vma,
                      'km/h',
                    )
                  }
                />

                <CompactMetric
                  label="FC max"
                  value={
                    valueWithUnit(
                      maxHeartRate,
                      'bpm',
                    )
                  }
                />

                <CompactMetric
                  label="FC repos"
                  value={
                    valueWithUnit(
                      restingHeartRate,
                      'bpm',
                    )
                  }
                />

                <CompactMetric
                  label="SV1"
                  value={
                    valueWithUnit(
                      thresholdHeartRate1,
                      'bpm',
                    )
                  }
                />

                <CompactMetric
                  label="SV2"
                  value={
                    valueWithUnit(
                      thresholdHeartRate2,
                      'bpm',
                    )
                  }
                />
              </div>
            )}
          </ProfileCard>
        </div>


        {/* HR ZONES */}

        <section
          className="
            mt-3
            rounded-[14px]
            border
            border-black/[0.07]
            bg-white
            p-3.5
            shadow-[0_1px_2px_rgba(15,23,42,0.025)]
            dark:border-white/[0.075]
            dark:bg-[#151b1f]
            sm:p-4
          "
        >
          <div
            className="
              flex
              items-start
              justify-between
              gap-4
            "
          >
            <div>
              <div
                className="
                  flex
                  items-center
                  gap-2
                "
              >
                <div
                  className="
                    flex
                    h-8
                    w-8
                    items-center
                    justify-center
                    rounded-[9px]
                    bg-emerald-50
                    text-emerald-600
                    dark:bg-emerald-500/[0.08]
                    dark:text-emerald-400
                  "
                >
                  <Gauge
                    className="
                      h-4
                      w-4
                    "
                  />
                </div>

                <div>
                  <h2
                    className="
                      text-[12.5px]
                      font-semibold
                      text-slate-900
                      dark:text-slate-100
                    "
                  >
                    Zones cardiaques
                  </h2>

                  <p
                    className="
                      mt-0.5
                      text-[9.5px]
                      text-slate-400
                      dark:text-slate-500
                    "
                  >
                    Limites supérieures
                    utilisées par OpenCoach
                  </p>
                </div>
              </div>
            </div>
          </div>


          <div
            className="
              mt-4
              space-y-2
            "
          >
            <HeartRateZone
              zone="Z1"
              label="Récupération"
              value={z1Max}
              editing={
                editingPhysiology
              }
              onChange={
                setZ1Max
              }
            />

            <HeartRateZone
              zone="Z2"
              label="Endurance"
              value={z2Max}
              editing={
                editingPhysiology
              }
              onChange={
                setZ2Max
              }
            />

            <HeartRateZone
              zone="Z3"
              label="Tempo"
              value={z3Max}
              editing={
                editingPhysiology
              }
              onChange={
                setZ3Max
              }
            />

            <HeartRateZone
              zone="Z4"
              label="Seuil"
              value={z4Max}
              editing={
                editingPhysiology
              }
              onChange={
                setZ4Max
              }
            />

            <HeartRateZone
              zone="Z5"
              label="Haute intensité"
              value={z5Max}
              editing={
                editingPhysiology
              }
              onChange={
                setZ5Max
              }
            />
          </div>
        </section>


        {/* EXISTING ADVANCED SECTIONS */}

        <div
          className="
            mt-3
            space-y-3
          "
        >
          <AthleteTrainingSection
            training={
              profile.training
            }
          />

          <AthleteEquipmentSection
            equipment={
              profile.equipment
            }
          />

          <AthleteNutritionSection
            nutrition={
              profile.nutrition
            }
          />
        </div>
      </div>
    </main>
  )
}
