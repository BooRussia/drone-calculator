import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import MapboxDraw from '@mapbox/mapbox-gl-draw'
import MapboxGeocoder from '@mapbox/mapbox-gl-geocoder'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { DrawRectangle } from '../lib/drawRectangle'
import { areaFromFeature, formatAcres, formatSqft } from '../lib/geo'
import type { AreaInfo, JobLayer } from '../types'

import 'mapbox-gl/dist/mapbox-gl.css'
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css'
import '@mapbox/mapbox-gl-geocoder/dist/mapbox-gl-geocoder.css'

export type DrawTool = 'polygon' | 'rectangle' | 'select'

export interface MapFeatureSync {
  mapFeatureId: string
  area: AreaInfo
  color: string
}

interface MapViewProps {
  token: string
  drawTool: DrawTool
  layers: JobLayer[]
  activeLayerId: string | null
  onAddressChange: (address: string) => void
  /** Fired when draw features change — parent reconciles into layers. */
  onFeaturesSync: (features: MapFeatureSync[]) => void
  onSelectFeature: (mapFeatureId: string) => void
  /** When set, replace all draw features from saved layers. */
  reloadToken: number
}

export function MapView({
  token,
  drawTool,
  layers,
  activeLayerId,
  onAddressChange,
  onFeaturesSync,
  onSelectFeature,
  reloadToken,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const drawRef = useRef<MapboxDraw | null>(null)
  const layersRef = useRef(layers)
  const suppressSync = useRef(false)

  const onAddressChangeRef = useRef(onAddressChange)
  const onFeaturesSyncRef = useRef(onFeaturesSync)
  const onSelectFeatureRef = useRef(onSelectFeature)

  useEffect(() => {
    layersRef.current = layers
    onAddressChangeRef.current = onAddressChange
    onFeaturesSyncRef.current = onFeaturesSync
    onSelectFeatureRef.current = onSelectFeature
  })

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    mapboxgl.accessToken = token

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/satellite-streets-v12',
      center: [-98.5795, 39.8283],
      zoom: 4,
    })

    const draw = new MapboxDraw({
      displayControlsDefault: false,
      defaultMode: 'simple_select',
      modes: {
        ...MapboxDraw.modes,
        draw_rectangle: DrawRectangle,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
      styles: drawStyles(),
      userProperties: true,
    })

    const geocoder = new MapboxGeocoder({
      accessToken: token,
      mapboxgl: mapboxgl as never,
      marker: false,
      placeholder: 'Search job address…',
    })

    map.addControl(geocoder, 'top-left')
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-left')
    map.addControl(draw, 'top-left')

    geocoder.on('result', (e: { result: { place_name?: string } }) => {
      onAddressChangeRef.current(e.result.place_name ?? '')
    })

    const sync = () => {
      if (suppressSync.current) return
      const data = draw.getAll()
      const features: MapFeatureSync[] = []
      for (const f of data.features) {
        if (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon') continue
        const id = String(f.id)
        const props = (f.properties ?? {}) as Record<string, unknown>
        const color =
          (props.color as string) ||
          layersRef.current.find((l) => l.mapFeatureId === id)?.color ||
          '#f0a202'
        features.push({
          mapFeatureId: id,
          area: areaFromFeature(f as Feature<Polygon | MultiPolygon>),
          color,
        })
      }
      onFeaturesSyncRef.current(features)
    }

    map.on('draw.create', (e: { features: Feature[] }) => {
      // Stamp color from next unused layer color hint via first new feature
      for (const f of e.features) {
        const id = String(f.id)
        const existing = layersRef.current.find((l) => l.mapFeatureId === id)
        const color = existing?.color ?? pickColor(layersRef.current.length)
        draw.setFeatureProperty(id, 'color', color)
      }
      sync()
    })
    map.on('draw.update', sync)
    map.on('draw.delete', sync)
    map.on('draw.selectionchange', (e: { features: Feature[] }) => {
      const f = e.features[0]
      if (f?.id != null) onSelectFeatureRef.current(String(f.id))
    })

    mapRef.current = map
    drawRef.current = draw

    return () => {
      map.remove()
      mapRef.current = null
      drawRef.current = null
    }
  }, [token])

  useEffect(() => {
    const draw = drawRef.current
    if (!draw) return
    if (drawTool === 'polygon') draw.changeMode('draw_polygon')
    else if (drawTool === 'rectangle') draw.changeMode('draw_rectangle')
    else draw.changeMode('simple_select')
  }, [drawTool])

  // Reload geometries from layers (open quote / clear)
  useEffect(() => {
    const draw = drawRef.current
    const map = mapRef.current
    if (!draw || !map) return

    suppressSync.current = true
    draw.deleteAll()
    let lastCentroid: [number, number] | null = null
    for (const layer of layersRef.current) {
      if (!layer.area.geometry) continue
      const ids = draw.add({
        type: 'Feature',
        properties: { color: layer.color },
        geometry: layer.area.geometry,
      })
      const fid = String(ids[0])
      draw.setFeatureProperty(fid, 'color', layer.color)
      if (layer.mapFeatureId !== fid) {
        // Parent will reconcile mapFeatureId on next sync
      }
      if (layer.area.centroid) lastCentroid = layer.area.centroid
    }
    // Push sync so mapFeatureIds bind
    const data = draw.getAll()
    const features: MapFeatureSync[] = []
    for (const f of data.features) {
      if (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon') continue
      features.push({
        mapFeatureId: String(f.id),
        area: areaFromFeature(f as Feature<Polygon | MultiPolygon>),
        color:
          ((f.properties as Record<string, unknown>)?.color as string) || '#f0a202',
      })
    }
    suppressSync.current = false
    onFeaturesSyncRef.current(features)

    if (lastCentroid) {
      map.flyTo({ center: lastCentroid, zoom: Math.max(map.getZoom(), 16) })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadToken])

  const active = layers.find((l) => l.id === activeLayerId)
  const activeFeatureId = active?.mapFeatureId ?? null

  // Highlight selection when active layer changes from sidebar
  useEffect(() => {
    const draw = drawRef.current
    if (!draw || !activeFeatureId) return
    const mode = draw.getMode?.() as string | undefined
    if (mode === 'draw_polygon' || mode === 'draw_rectangle') return
    try {
      draw.changeMode('simple_select', { featureIds: [activeFeatureId] })
    } catch {
      // ignore if feature missing mid-draw
    }
  }, [activeLayerId, activeFeatureId])

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {active && active.area.sqft > 0 && (
        <div className="pointer-events-none absolute bottom-4 left-4 rounded-md bg-ink/85 px-3 py-2 text-sm text-cream shadow-lg backdrop-blur">
          <div className="mb-0.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ background: active.color }}
            />
            {active.name}
          </div>
          <div className="font-bold tabular-nums">
            {formatSqft(active.area.sqft)} sqft
          </div>
          <div className="text-cream/70 tabular-nums">
            {formatAcres(active.area.acres)} acres
          </div>
        </div>
      )}
      {layers.length > 0 && (
        <div className="pointer-events-none absolute bottom-4 right-4 rounded-md bg-ink/85 px-3 py-2 text-xs text-cream/80 shadow-lg backdrop-blur md:right-4">
          {layers.length} area{layers.length === 1 ? '' : 's'} on map
        </div>
      )}
    </div>
  )
}

function pickColor(index: number): string {
  const colors = ['#f0a202', '#3d9eed', '#5ec269', '#e85d75', '#a78bfa', '#22d3ee']
  return colors[index % colors.length]
}

function drawStyles() {
  return [
    {
      id: 'gl-draw-polygon-fill',
      type: 'fill',
      filter: ['all', ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
      paint: {
        'fill-color': ['coalesce', ['get', 'user_color'], '#f0a202'],
        'fill-outline-color': ['coalesce', ['get', 'user_color'], '#f0a202'],
        'fill-opacity': 0.28,
      },
    },
    {
      id: 'gl-draw-polygon-stroke-active',
      type: 'line',
      filter: ['all', ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'user_color'], '#f0a202'],
        'line-width': 2.5,
      },
    },
    {
      id: 'gl-draw-polygon-and-line-vertex-active',
      type: 'circle',
      filter: ['all', ['==', 'meta', 'vertex'], ['==', '$type', 'Point']],
      paint: {
        'circle-radius': 5,
        'circle-color': '#ffffff',
        'circle-stroke-color': '#f0a202',
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'gl-draw-line',
      type: 'line',
      filter: ['all', ['==', '$type', 'LineString'], ['!=', 'mode', 'static']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#f0a202',
        'line-width': 2,
      },
    },
  ]
}
