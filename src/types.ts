export type ServiceUnit = 'sqft' | 'acre' | 'flat' | 'hour'
export type ServiceGroup = 'residential' | 'mapping' | 'addons'

/** Pipeline statuses — ready for a future dashboard. */
export type QuoteStatus = 'draft' | 'sent' | 'won' | 'lost' | 'completed'

export interface PriceTier {
  above: number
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
  defaultHours?: number
  enabled: boolean
  description?: string
}

export type DriveModel = 'per_mile' | 'per_hour'

export interface CompanyProfile {
  companyName: string
  phone: string
  email: string
  website: string
  address: string
  /** Base64 data URL from uploaded logo. */
  logoDataUrl: string | null
}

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
  profile: CompanyProfile
}

export interface AreaInfo {
  sqft: number
  acres: number
  centroid: [number, number] | null
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon | null
}

export interface JobLayer {
  id: string
  name: string
  color: string
  /** Mapbox Draw feature id when drawn on the map. */
  mapFeatureId: string | null
  area: AreaInfo
  selectedServiceIds: string[]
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
  id: string
  layerId: string
  layerName: string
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

/** Aggregatable totals for future revenue / profit dashboards. */
export interface QuoteTotals {
  revenue: number
  servicesSubtotal: number
  driveFee: number
  rushFee: number
  discount: number
  /** Reserved for future cost tracking. */
  costEstimate: number | null
  /** Reserved for future margin tracking. */
  profitEstimate: number | null
}

export interface SavedQuote {
  id: string
  createdAt: string
  updatedAt: string
  status: QuoteStatus
  clientName: string
  jobAddress: string
  layers: JobLayer[]
  drive: Omit<DriveInfo, 'loading' | 'error'>
  breakdown: QuoteBreakdown
  totals: QuoteTotals
  rushEnabled: boolean
  notes: string
  /** Company info as printed on this quote. */
  companySnapshot: CompanyProfile
}
