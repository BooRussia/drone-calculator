export type ServiceUnit = 'sqft' | 'acre' | 'flat' | 'hour'
export type ServiceGroup = 'residential' | 'mapping' | 'addons'

export interface PriceTier {
  /** Area threshold in the service's unit (sqft or acre). */
  above: number
  /** Multiplier applied to base rate when area is at/above threshold. */
  rateMultiplier: number
}

export interface ServiceDef {
  id: string
  name: string
  group: ServiceGroup
  unit: ServiceUnit
  rate: number
  minimum: number
  processingFee: number
  tiers: PriceTier[]
  /** For hour-based services: assumed hours when quoting from area alone. */
  defaultHours?: number
  enabled: boolean
  description?: string
}

export type DriveModel = 'per_mile' | 'per_hour'

export interface AppSettings {
  homeAddress: string
  homeLng: number | null
  homeLat: number | null
  driveModel: DriveModel
  driveRate: number
  freeRadiusMiles: number
  rushPercent: number
  discountDollars: number
  services: ServiceDef[]
}

export interface AreaInfo {
  sqft: number
  acres: number
  centroid: [number, number] | null
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon | null
}

export interface DriveInfo {
  oneWayMiles: number
  oneWayMinutes: number
  roundTripMiles: number
  roundTripMinutes: number
  fee: number
  loading: boolean
  error: string | null
}

export interface LineItem {
  serviceId: string
  name: string
  amount: number
  detail: string
}

export interface QuoteBreakdown {
  lineItems: LineItem[]
  servicesSubtotal: number
  driveFee: number
  rushFee: number
  discount: number
  total: number
  flightMinutesHint: number | null
}

export interface SavedQuote {
  id: string
  createdAt: string
  clientName: string
  jobAddress: string
  selectedServiceIds: string[]
  area: AreaInfo
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon | null
  drive: Omit<DriveInfo, 'loading' | 'error'>
  breakdown: QuoteBreakdown
  rushEnabled: boolean
  notes: string
}
