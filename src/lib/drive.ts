import { computeDriveFee } from './pricing'
import type { AppSettings, DriveInfo } from '../types'

const METERS_PER_MILE = 1609.344

export async function fetchDriveInfo(
  token: string,
  settings: AppSettings,
  dest: [number, number],
): Promise<DriveInfo> {
  if (settings.homeLng == null || settings.homeLat == null) {
    return {
      oneWayMiles: 0,
      oneWayMinutes: 0,
      roundTripMiles: 0,
      roundTripMinutes: 0,
      fee: 0,
      loading: false,
      error: 'Set a home base in Settings to calculate drive time.',
    }
  }

  const from = `${settings.homeLng},${settings.homeLat}`
  const to = `${dest[0]},${dest[1]}`
  const url =
    `https://api.mapbox.com/directions/v5/mapbox/driving/${from};${to}` +
    `?overview=false&access_token=${token}`

  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Directions failed (${res.status})`)
  }
  const data = (await res.json()) as {
    routes?: Array<{ distance: number; duration: number }>
  }
  const route = data.routes?.[0]
  if (!route) {
    throw new Error('No driving route found')
  }

  const oneWayMiles = route.distance / METERS_PER_MILE
  const oneWayMinutes = route.duration / 60
  const fee = computeDriveFee(settings, oneWayMiles, oneWayMinutes)

  return {
    oneWayMiles,
    oneWayMinutes,
    roundTripMiles: oneWayMiles * 2,
    roundTripMinutes: oneWayMinutes * 2,
    fee,
    loading: false,
    error: null,
  }
}

export async function geocodeAddress(
  token: string,
  query: string,
): Promise<{ address: string; lng: number; lat: number } | null> {
  const url =
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json` +
    `?limit=1&access_token=${token}`
  const res = await fetch(url)
  if (!res.ok) return null
  const data = (await res.json()) as {
    features?: Array<{ place_name: string; center: [number, number] }>
  }
  const f = data.features?.[0]
  if (!f) return null
  return { address: f.place_name, lng: f.center[0], lat: f.center[1] }
}
