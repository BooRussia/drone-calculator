export type RecurrencePreset =
  | 'once'
  | 'every_3_days'
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'every_2_months'
  | 'quarterly'
  | 'semiannual'
  | 'annual'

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
  /** Default % off the full job (services + drive + rush). Overridable per quote. */
  discountPercent: number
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
  /** Per-service cadence when the job is marked recurring. */
  serviceRecurrence: Record<string, RecurrencePreset>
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
  recurrence: RecurrencePreset
  visitsPerYear: number
  annualAmount: number
}

export interface QuoteBreakdown {
  lineItems: LineItem[]
  servicesSubtotal: number
  driveFee: number
  rushFee: number
  /** Full job price before discount (services + drive + rush). */
  preDiscountTotal: number
  /** Percentage applied to the full job (0–100). */
  discountPercent: number
  /** Dollar amount of the discount. */
  discount: number
  total: number
  flightMinutesHint: number | null
  /** First-visit style total (same as total). */
  firstVisitTotal: number
  /** Estimated yearly services revenue from cadences. */
  annualServices: number
  /** Estimated yearly drive using densest ongoing cadence (bundled trips). */
  annualDrive: number
  annualTotal: number
  hasRecurring: boolean
}

/** Aggregatable totals for future revenue / profit dashboards. */
export interface QuoteTotals {
  revenue: number
  servicesSubtotal: number
  driveFee: number
  rushFee: number
  discount: number
  /** Annualized estimate when recurring services exist. */
  annualRevenue: number | null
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
  /** Job-level % off the full priced total. */
  discountPercent: number
  recurringEnabled: boolean
  defaultRecurrence: RecurrencePreset
  notes: string
  /** Company info as printed on this quote. */
  companySnapshot: CompanyProfile
}
