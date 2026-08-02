import type { AppSettings, JobLayer, QuoteBreakdown } from '../types'
import { recurrenceShort } from './recurrence'

/** Frozen quote payload for share / e-sign (Anchor-inspired). */
export interface QuoteSnapshot {
  v: 1
  brand: {
    companyName: string
    phone: string
    email: string
    website: string
    address: string
    logo: string
  }
  customer: string
  jobAddress: string
  total: number
  annualTotal: number | null
  recurring: boolean
  lineItems: Array<[string, number, string]>
  scope: Array<[string, string]>
  notes: string
  createdAt: number
  validDays: number
}

export function buildSnapshot(opts: {
  settings: AppSettings
  clientName: string
  jobAddress: string
  notes: string
  layers: JobLayer[]
  breakdown: QuoteBreakdown
  recurringEnabled: boolean
  validDays?: number
}): QuoteSnapshot {
  const { profile } = opts.settings
  const lineItems: QuoteSnapshot['lineItems'] = opts.breakdown.lineItems.map((li) => [
    `${li.layerName} · ${li.name}`,
    li.amount,
    opts.recurringEnabled ? recurrenceShort(li.recurrence) : 'Once',
  ])

  if (opts.breakdown.driveFee > 0) {
    lineItems.push(['Drive (round trip)', opts.breakdown.driveFee, 'Per visit'])
  }
  if (opts.breakdown.rushFee > 0) {
    lineItems.push(['Rush', opts.breakdown.rushFee, 'Once'])
  }
  if (opts.breakdown.discount > 0) {
    const pct = opts.breakdown.discountPercent
    const label = pct > 0 ? `Discount (${pct}%)` : 'Discount'
    lineItems.push([label, -opts.breakdown.discount, 'Once'])
  }

  const scope: QuoteSnapshot['scope'] = [
    ['Job address', opts.jobAddress || 'TBD'],
    [
      'Areas',
      opts.layers
        .map(
          (l) =>
            `${l.name} (${Math.round(l.area.sqft).toLocaleString()} sqft)`,
        )
        .join('; ') || 'None',
    ],
  ]
  if (opts.recurringEnabled && opts.breakdown.hasRecurring) {
    scope.push(['Est. annual', `$${Math.round(opts.breakdown.annualTotal).toLocaleString()}`])
  }

  return {
    v: 1,
    brand: {
      companyName: profile.companyName || 'Drone services',
      phone: profile.phone || '',
      email: profile.email || '',
      website: profile.website || '',
      address: profile.address || '',
      // Keep logos small for URL payload mode; Supabase mode can keep full logo
      logo: profile.logoDataUrl && profile.logoDataUrl.length < 12_000 ? profile.logoDataUrl : '',
    },
    customer: opts.clientName || '',
    jobAddress: opts.jobAddress || '',
    total: opts.breakdown.total,
    annualTotal: opts.breakdown.hasRecurring ? opts.breakdown.annualTotal : null,
    recurring: opts.recurringEnabled && opts.breakdown.hasRecurring,
    lineItems,
    scope,
    notes: opts.notes || '',
    createdAt: Date.now(),
    validDays: opts.validDays ?? 30,
  }
}
