import type { RecurrencePreset } from '../types'

export interface RecurrenceOption {
  id: RecurrencePreset
  label: string
  shortLabel: string
  /** Approximate visits in a 365-day year. */
  visitsPerYear: number
}

/** Cadence options for recurring drone work. */
export const RECURRENCE_OPTIONS: RecurrenceOption[] = [
  { id: 'once', label: 'One-time only', shortLabel: 'Once', visitsPerYear: 1 },
  { id: 'every_3_days', label: 'Every 3 days', shortLabel: 'Every 3 days', visitsPerYear: 122 },
  { id: 'weekly', label: 'Weekly', shortLabel: 'Weekly', visitsPerYear: 52 },
  { id: 'biweekly', label: 'Every 2 weeks', shortLabel: 'Every 2 weeks', visitsPerYear: 26 },
  { id: 'monthly', label: 'Monthly', shortLabel: 'Monthly', visitsPerYear: 12 },
  { id: 'every_2_months', label: 'Every 2 months', shortLabel: 'Every 2 mo', visitsPerYear: 6 },
  { id: 'quarterly', label: 'Every 3 months', shortLabel: 'Quarterly', visitsPerYear: 4 },
  { id: 'semiannual', label: 'Every 6 months', shortLabel: 'Every 6 mo', visitsPerYear: 2 },
  { id: 'annual', label: 'Once a year', shortLabel: 'Yearly', visitsPerYear: 1 },
]

const BY_ID = Object.fromEntries(RECURRENCE_OPTIONS.map((o) => [o.id, o])) as Record<
  RecurrencePreset,
  RecurrenceOption
>

export function isRecurrencePreset(v: unknown): v is RecurrencePreset {
  return typeof v === 'string' && v in BY_ID
}

export function recurrenceLabel(preset: RecurrencePreset): string {
  return BY_ID[preset]?.label ?? 'One-time only'
}

export function recurrenceShort(preset: RecurrencePreset): string {
  return BY_ID[preset]?.shortLabel ?? 'Once'
}

export function visitsPerYear(preset: RecurrencePreset): number {
  return BY_ID[preset]?.visitsPerYear ?? 1
}

export function isOngoing(preset: RecurrencePreset): boolean {
  return preset !== 'once'
}
