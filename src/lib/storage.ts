import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from './defaults'
import { emptyArea } from './geo'
import { emptyTotals } from './jobs'
import { toQuoteTotals } from './pricing'
import type {
  AppSettings,
  CompanyProfile,
  JobLayer,
  QuoteStatus,
  SavedQuote,
  ServiceDef,
} from '../types'

const SETTINGS_KEY = 'drone-pricer:settings'
const QUOTES_KEY = 'drone-pricer:quotes'

function roundLegacy(n: number): number {
  return Math.round(n * 100) / 100
}

function mergeServices(saved: ServiceDef[] | undefined): ServiceDef[] {
  const byId = new Map((saved ?? []).map((s) => [s.id, s]))
  const merged = DEFAULT_SETTINGS.services.map((def) => {
    const existing = byId.get(def.id)
    if (!existing) return def
    return { ...def, ...existing, id: def.id }
  })
  for (const s of saved ?? []) {
    if (!merged.some((m) => m.id === s.id)) merged.push(s)
  }
  return merged
}

function mergeProfile(saved: Partial<CompanyProfile> | undefined): CompanyProfile {
  return { ...DEFAULT_PROFILE, ...saved }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return structuredClone(DEFAULT_SETTINGS)
    const parsed = JSON.parse(raw) as Partial<AppSettings> & {
      discountDollars?: number
    }
    const { discountDollars: _legacyDollars, ...rest } = parsed
    return {
      ...DEFAULT_SETTINGS,
      ...rest,
      discountPercent:
        typeof parsed.discountPercent === 'number'
          ? parsed.discountPercent
          : DEFAULT_SETTINGS.discountPercent,
      services: mergeServices(parsed.services),
      profile: mergeProfile(parsed.profile),
    }
  } catch {
    return structuredClone(DEFAULT_SETTINGS)
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

/** Migrate legacy single-area quotes into the layered / dashboard-ready shape. */
function normalizeQuote(raw: unknown): SavedQuote | null {
  if (!raw || typeof raw !== 'object') return null
  const q = raw as Record<string, unknown>

  let layers: JobLayer[] = []
  if (Array.isArray(q.layers) && q.layers.length) {
    layers = (q.layers as JobLayer[]).map((l) => ({
      ...l,
      serviceRecurrence: l.serviceRecurrence ?? {},
    }))
  } else {
    // Legacy: selectedServiceIds + area/geometry
    const area = (q.area as JobLayer['area']) ?? emptyArea()
    const geometry =
      (q.geometry as JobLayer['area']['geometry']) ?? area.geometry ?? null
    layers = [
      {
        id: crypto.randomUUID(),
        name: 'Area 1 — Property',
        color: '#f0a202',
        mapFeatureId: null,
        area: { ...area, geometry },
        selectedServiceIds: (q.selectedServiceIds as string[]) ?? [],
        serviceRecurrence: {},
      },
    ]
  }

  const breakdown = q.breakdown as SavedQuote['breakdown']
  if (!breakdown) return null

  const createdAt = (q.createdAt as string) ?? new Date().toISOString()
  const status = (q.status as QuoteStatus) ?? 'draft'
  const totals = (q.totals as SavedQuote['totals']) ?? toQuoteTotals(breakdown)

  return {
    id: (q.id as string) ?? crypto.randomUUID(),
    createdAt,
    updatedAt: (q.updatedAt as string) ?? createdAt,
    status,
    clientName: (q.clientName as string) ?? '',
    jobAddress: (q.jobAddress as string) ?? '',
    layers,
    drive: q.drive as SavedQuote['drive'],
    breakdown: {
      ...breakdown,
      preDiscountTotal:
        breakdown.preDiscountTotal ??
        roundLegacy(
          (breakdown.servicesSubtotal ?? 0) +
            (breakdown.driveFee ?? 0) +
            (breakdown.rushFee ?? 0),
        ),
      discountPercent: breakdown.discountPercent ?? 0,
      firstVisitTotal: breakdown.firstVisitTotal ?? breakdown.total,
      annualServices: breakdown.annualServices ?? breakdown.servicesSubtotal,
      annualDrive: breakdown.annualDrive ?? breakdown.driveFee,
      annualTotal: breakdown.annualTotal ?? breakdown.total,
      hasRecurring: breakdown.hasRecurring ?? false,
      lineItems: (breakdown.lineItems ?? []).map((li) => ({
        ...li,
        recurrence: li.recurrence ?? 'once',
        visitsPerYear: li.visitsPerYear ?? 1,
        annualAmount: li.annualAmount ?? li.amount,
      })),
    },
    totals: {
      ...(totals ?? emptyTotals()),
      annualRevenue: totals?.annualRevenue ?? null,
    },
    rushEnabled: Boolean(q.rushEnabled),
    discountPercent:
      typeof q.discountPercent === 'number'
        ? q.discountPercent
        : typeof breakdown.discountPercent === 'number'
          ? breakdown.discountPercent
          : 0,
    recurringEnabled: Boolean(q.recurringEnabled),
    defaultRecurrence: (q.defaultRecurrence as SavedQuote['defaultRecurrence']) ?? 'monthly',
    notes: (q.notes as string) ?? '',
    companySnapshot: mergeProfile(q.companySnapshot as CompanyProfile | undefined),
  }
}

export function loadQuotes(): SavedQuote[] {
  try {
    const raw = localStorage.getItem(QUOTES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown[]
    return parsed.map(normalizeQuote).filter((q): q is SavedQuote => q != null)
  } catch {
    return []
  }
}

export function saveQuotes(quotes: SavedQuote[]): void {
  localStorage.setItem(QUOTES_KEY, JSON.stringify(quotes))
}

export function exportSettingsJson(settings: AppSettings): string {
  return JSON.stringify(settings, null, 2)
}

export function importSettingsJson(json: string): AppSettings {
  const parsed = JSON.parse(json) as Partial<AppSettings>
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid settings JSON')
  }
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    services: mergeServices(parsed.services),
    profile: mergeProfile(parsed.profile),
  }
}
