import { DEFAULT_SETTINGS } from './defaults'
import type { AppSettings, SavedQuote, ServiceDef } from '../types'

const SETTINGS_KEY = 'drone-pricer:settings'
const QUOTES_KEY = 'drone-pricer:quotes'

function mergeServices(saved: ServiceDef[] | undefined): ServiceDef[] {
  const byId = new Map((saved ?? []).map((s) => [s.id, s]))
  // Keep defaults as base; overlay saved edits; append any custom extras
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

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return structuredClone(DEFAULT_SETTINGS)
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      services: mergeServices(parsed.services),
    }
  } catch {
    return structuredClone(DEFAULT_SETTINGS)
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

export function loadQuotes(): SavedQuote[] {
  try {
    const raw = localStorage.getItem(QUOTES_KEY)
    if (!raw) return []
    return JSON.parse(raw) as SavedQuote[]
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
  }
}
