import LZString from 'lz-string'
import type { QuoteSnapshot } from './snapshot'

export function encodeSnapshotPayload(snapshot: QuoteSnapshot): string {
  // Drop heavy logo for URL safety (SMS/email truncate long links)
  const lean: QuoteSnapshot = {
    ...snapshot,
    brand: { ...snapshot.brand, logo: '' },
  }
  return LZString.compressToEncodedURIComponent(JSON.stringify(lean))
}

export function decodeSnapshotPayload(token: string): QuoteSnapshot | null {
  try {
    const raw = LZString.decompressFromEncodedURIComponent(token)
    if (!raw) return null
    const parsed = JSON.parse(raw) as QuoteSnapshot
    if (!parsed || parsed.v !== 1) return null
    return parsed
  } catch {
    return null
  }
}

export function appBaseUrl(): string {
  const { origin, pathname } = window.location
  const path = pathname.replace(/index\.html?$/i, '')
  return `${origin}${path}`.replace(/\/$/, '') + '/'
}

export function buildSignUrl(tokenOrPayload: string, mode: 'id' | 'payload'): string {
  const base = appBaseUrl()
  if (mode === 'id') return `${base}#/sign/${tokenOrPayload}`
  return `${base}#/sign/p/${tokenOrPayload}`
}
