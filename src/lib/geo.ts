import { area, centroid } from '@turf/turf'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import type { AreaInfo } from '../types'

const SQ_METERS_TO_SQFT = 10.76391041671
const SQFT_PER_ACRE = 43560

export function emptyArea(): AreaInfo {
  return { sqft: 0, acres: 0, centroid: null, geometry: null }
}

export function areaFromFeature(
  feature: Feature<Polygon | MultiPolygon> | null | undefined,
): AreaInfo {
  if (!feature?.geometry) return emptyArea()

  const sqMeters = area(feature)
  const sqft = sqMeters * SQ_METERS_TO_SQFT
  const acres = sqft / SQFT_PER_ACRE
  const c = centroid(feature)
  const [lng, lat] = c.geometry.coordinates

  return {
    sqft,
    acres,
    centroid: [lng, lat],
    geometry: feature.geometry,
  }
}

export function formatSqft(sqft: number): string {
  if (sqft <= 0) return '0'
  return Math.round(sqft).toLocaleString('en-US')
}

export function formatAcres(acres: number): string {
  if (acres <= 0) return '0'
  if (acres < 0.01) return acres.toFixed(4)
  if (acres < 1) return acres.toFixed(3)
  return acres.toFixed(2)
}

/** Rough flight-time hint for mapping-style coverage (minutes). */
export function estimateFlightMinutes(acres: number, hasMappingService: boolean): number | null {
  if (!hasMappingService || acres <= 0) return null
  // ~8–12 acres/hour at common mapping altitudes; use 10 acres/hour + 10 min setup
  const flight = (acres / 10) * 60
  return Math.max(15, Math.round(flight + 10))
}
