import type { QuoteStatus, QuoteTotals, SavedQuote } from '../types'

/**
 * Helpers shaped for a future dashboard (revenue trends, pipeline, profits).
 * Pure reads over saved quotes — no UI yet.
 */

export function quotesByStatus(quotes: SavedQuote[], status: QuoteStatus): SavedQuote[] {
  return quotes.filter((q) => q.status === status)
}

export function sumRevenue(quotes: SavedQuote[], statuses?: QuoteStatus[]): number {
  const list = statuses ? quotes.filter((q) => statuses.includes(q.status)) : quotes
  return list.reduce((sum, q) => sum + (q.totals?.revenue ?? q.breakdown.total), 0)
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7) // YYYY-MM
}

export function revenueByMonth(quotes: SavedQuote[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const q of quotes) {
    if (q.status === 'lost' || q.status === 'draft') continue
    const key = monthKey(q.createdAt)
    out[key] = (out[key] ?? 0) + (q.totals?.revenue ?? q.breakdown.total)
  }
  return out
}

export function pipelineSummary(quotes: SavedQuote[]): Record<QuoteStatus, number> {
  const base: Record<QuoteStatus, number> = {
    draft: 0,
    sent: 0,
    won: 0,
    lost: 0,
    completed: 0,
  }
  for (const q of quotes) {
    base[q.status] = (base[q.status] ?? 0) + 1
  }
  return base
}

export function emptyTotals(): QuoteTotals {
  return {
    revenue: 0,
    servicesSubtotal: 0,
    driveFee: 0,
    rushFee: 0,
    discount: 0,
    annualRevenue: null,
    costEstimate: null,
    profitEstimate: null,
  }
}
