import { describe, expect, it } from 'vitest'

import type { WorkoutPlan } from './climbApi'
import { approachHint, backHint, durationText, overtime } from './workoutRules'

const plan = (total: number, planned: number | null): WorkoutPlan => ({
  repetitions: 2, rep_m: 850, climb_m: 850, work_seconds: 480, rest_seconds: 279, approach_m: 1646, approach_seconds: 564,
  warmup_seconds: 1200, back_m: 1646, back_seconds: 564, after_seconds: 1860, total_seconds: total, planned_seconds: planned,
  notes: [], straight: false, approach_detour: false, back_detour: false, warmup_minutes: 20, warmup_needed_minutes: null,
})

describe('workoutRules', () => {
  it('écrit les durées comme on les dit', () => {
    expect(durationText(564)).toBe('9 min')
    expect(durationText(4579)).toBe('1 h 16')
  })

  it('dit franchement un dépassement au-delà de 5 min', () => {
    expect(overtime(plan(4579, 4200))).toBe('6 min de plus que prévu, à cause des trajets.')
    expect(overtime(plan(4400, 4200))).toBeNull()
    expect(overtime(plan(4579, null))).toBeNull()
  })

  it('dit si l’aller ou le retour fait un détour', () => {
    expect(approachHint({ ...plan(4579, 4200), approach_detour: true })).toContain('petit détour')
    expect(backHint({ ...plan(4579, 4200), back_detour: true })).toContain('autre chemin')
    expect(backHint({ ...plan(4579, 4200), approach_detour: true })).toContain('chemin direct')
    expect(approachHint({ ...plan(4579, 4200), warmup_needed_minutes: 30 })).toContain('Plus long que ton échauffement')
  })
})
