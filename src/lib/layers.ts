import { emptyArea } from './geo'
import type { JobLayer } from '../types'

export const LAYER_COLORS = [
  '#f0a202',
  '#3d9eed',
  '#5ec269',
  '#e85d75',
  '#a78bfa',
  '#22d3ee',
  '#fb923c',
  '#f472b6',
]

export function nextLayerColor(existing: JobLayer[]): string {
  const used = new Set(existing.map((l) => l.color))
  return LAYER_COLORS.find((c) => !used.has(c)) ?? LAYER_COLORS[existing.length % LAYER_COLORS.length]
}

export function defaultLayerName(index: number): string {
  if (index === 0) return 'Area 1 — Property'
  if (index === 1) return 'Area 2 — Roof'
  return `Area ${index + 1}`
}

export function createLayer(partial?: Partial<JobLayer> & { existingCount?: number }): JobLayer {
  const index = partial?.existingCount ?? 0
  return {
    id: crypto.randomUUID(),
    name: partial?.name ?? defaultLayerName(index),
    color: partial?.color ?? LAYER_COLORS[index % LAYER_COLORS.length],
    mapFeatureId: partial?.mapFeatureId ?? null,
    area: partial?.area ?? emptyArea(),
    selectedServiceIds: partial?.selectedServiceIds ?? [],
    serviceRecurrence: partial?.serviceRecurrence ?? {},
  }
}

export function primaryCentroid(layers: JobLayer[]): [number, number] | null {
  for (const layer of layers) {
    if (layer.area.centroid) return layer.area.centroid
  }
  return null
}
