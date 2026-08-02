import { estimateFlightMinutes } from './geo'
import type {
  AppSettings,
  AreaInfo,
  DriveInfo,
  JobLayer,
  LineItem,
  QuoteBreakdown,
  QuoteTotals,
  ServiceDef,
} from '../types'

function tierMultiplier(service: ServiceDef, areaInUnit: number): number {
  if (!service.tiers.length) return 1
  const sorted = [...service.tiers].sort((a, b) => a.above - b.above)
  let mult = 1
  for (const tier of sorted) {
    if (areaInUnit >= tier.above) mult = tier.rateMultiplier
  }
  return mult
}

function areaForService(service: ServiceDef, area: AreaInfo): number {
  switch (service.unit) {
    case 'sqft':
      return area.sqft
    case 'acre':
      return area.acres
    case 'hour':
      return service.defaultHours ?? 1
    case 'flat':
      return 1
  }
}

function unitLabel(service: ServiceDef): string {
  switch (service.unit) {
    case 'sqft':
      return 'sqft'
    case 'acre':
      return 'acre'
    case 'hour':
      return 'hr'
    case 'flat':
      return 'flat'
  }
}

export function priceService(
  service: ServiceDef,
  area: AreaInfo,
  layer: JobLayer,
): LineItem {
  const qty = areaForService(service, area)
  const mult = tierMultiplier(service, qty)
  const raw = service.unit === 'flat' ? service.rate : qty * service.rate * mult
  const withMin = Math.max(service.minimum, raw)
  const amount = withMin + service.processingFee

  let detail = ''
  if (service.unit === 'flat') {
    detail = `Flat $${service.rate.toFixed(0)}`
  } else if (service.unit === 'hour') {
    detail = `${qty} ${unitLabel(service)} × $${service.rate.toFixed(0)}`
  } else {
    const ratePart = `$${service.rate}${service.unit === 'sqft' ? '/sqft' : '/acre'}`
    detail = `${qty.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${unitLabel(service)} × ${ratePart}`
    if (mult !== 1) detail += ` × ${mult} tier`
    if (withMin > raw) detail += ` (min $${service.minimum})`
  }
  if (service.processingFee > 0) {
    detail += ` + $${service.processingFee} processing`
  }

  return {
    id: `${layer.id}:${service.id}`,
    layerId: layer.id,
    layerName: layer.name,
    serviceId: service.id,
    name: service.name,
    amount: roundMoney(amount),
    detail,
  }
}

/** Price each layer’s selected services against that layer’s own area. */
export function computeBreakdown(
  settings: AppSettings,
  layers: JobLayer[],
  driveFee: number,
  rushEnabled: boolean,
): QuoteBreakdown {
  const lineItems: LineItem[] = []
  let totalAcres = 0
  let hasMapping = false

  for (const layer of layers) {
    if (layer.area.sqft <= 0 && layer.selectedServiceIds.length === 0) continue
    totalAcres += layer.area.acres
    const selected = settings.services.filter(
      (s) => s.enabled && layer.selectedServiceIds.includes(s.id),
    )
    for (const s of selected) {
      if (s.group === 'mapping' && s.unit === 'acre') hasMapping = true
      lineItems.push(priceService(s, layer.area, layer))
    }
  }

  const servicesSubtotal = roundMoney(lineItems.reduce((sum, li) => sum + li.amount, 0))
  const rushFee = rushEnabled
    ? roundMoney(servicesSubtotal * (settings.rushPercent / 100))
    : 0
  const discount = Math.min(settings.discountDollars, servicesSubtotal + driveFee + rushFee)
  const total = roundMoney(servicesSubtotal + driveFee + rushFee - discount)
  const flightMinutesHint = estimateFlightMinutes(totalAcres, hasMapping)

  return {
    lineItems,
    servicesSubtotal,
    driveFee: roundMoney(driveFee),
    rushFee,
    discount: roundMoney(discount),
    total,
    flightMinutesHint,
  }
}

export function toQuoteTotals(breakdown: QuoteBreakdown): QuoteTotals {
  return {
    revenue: breakdown.total,
    servicesSubtotal: breakdown.servicesSubtotal,
    driveFee: breakdown.driveFee,
    rushFee: breakdown.rushFee,
    discount: breakdown.discount,
    costEstimate: null,
    profitEstimate: null,
  }
}

export function computeDriveFee(
  settings: AppSettings,
  oneWayMiles: number,
  oneWayMinutes: number,
): number {
  const freeRoundTrip = settings.freeRadiusMiles * 2
  const chargeableMiles = Math.max(0, oneWayMiles * 2 - freeRoundTrip)

  if (settings.driveModel === 'per_mile') {
    return roundMoney(chargeableMiles * settings.driveRate)
  }

  const roundTripHours = (oneWayMinutes * 2) / 60
  const freeHours = freeRoundTrip / 30
  const chargeableHours = Math.max(0, roundTripHours - freeHours)
  return roundMoney(chargeableHours * settings.driveRate)
}

export function emptyDrive(): DriveInfo {
  return {
    oneWayMiles: 0,
    oneWayMinutes: 0,
    roundTripMiles: 0,
    roundTripMinutes: 0,
    fee: 0,
    loading: false,
    error: null,
  }
}

export function formatMoney(n: number): string {
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  })
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100
}
