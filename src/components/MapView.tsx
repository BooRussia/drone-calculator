import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import MapboxDraw from '@mapbox/mapbox-gl-draw'
import MapboxGeocoder from '@mapbox/mapbox-gl-geocoder'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { DrawRectangle } from '../lib/drawRectangle'
import { DrawStatic } from '../lib/drawStatic'
import { areaFromFeature, formatAcres, formatSqft } from '../lib/geo'
import type { AreaInfo, JobLayer } from '../types'

import 'mapbox-gl/dist/mapbox-gl.css'
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css'
import '@mapbox/mapbox-gl-geocoder/dist/mapbox-gl-geocoder.css'

export type DrawTool = 'polygon' | 'rectangle' | 'hand'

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
  onFeaturesSync: (features: MapFeatureSync[]) => void
  onSelectFeature: (mapFeatureId: string) => void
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
  const drawToolRef = useRef(drawTool)
  const suppressSync = useRef(false)
  const geocoderInputRef = useRef<HTMLInputElement | null>(null)

  const onAddressChangeRef = useRef(onAddressChange)
  const onFeaturesSyncRef = useRef(onFeaturesSync)
  const onSelectFeatureRef = useRef(onSelectFeature)

  useEffect(() => {
    layersRef.current = layers
    drawToolRef.current = drawTool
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
      defaultMode: 'static',
      modes: {
        ...MapboxDraw.modes,
        draw_rectangle: DrawRectangle,
        static: DrawStatic,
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

    const blurSearch = () => {
      const input =
        geocoderInputRef.current ||
        (containerRef.current?.querySelector(
          '.mapboxgl-ctrl-geocoder input',
        ) as HTMLInputElement | null)
      geocoderInputRef.current = input
      input?.blur()
      // Clear suggestion list focus so Enter / click fully releases the field
      const active = document.activeElement as HTMLElement | null
      if (active?.closest?.('.mapboxgl-ctrl-geocoder')) active.blur()
    }

    map.once('load', () => {
      const input = containerRef.current?.querySelector(
        '.mapboxgl-ctrl-geocoder input',
      ) as HTMLInputElement | null
      geocoderInputRef.current = input

      // Enter on a suggestion also needs to release focus for P/R/H afterward
      input?.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          window.setTimeout(blurSearch, 50)
        }
      })
    })

    geocoder.on('result', (e: { result: { place_name?: string } }) => {
      onAddressChangeRef.current(e.result.place_name ?? '')
      // After picking an address, deselect the search box so tool keys work
      window.setTimeout(blurSearch, 0)
      window.setTimeout(blurSearch, 100)
    })

    map.on('mousedown', blurSearch)
    map.on('dragstart', blurSearch)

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

    const reenterDrawMode = () => {
      const tool = drawToolRef.current
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          if (!drawRef.current) return
          if (tool === 'polygon') drawRef.current.changeMode('draw_polygon')
          else if (tool === 'rectangle') drawRef.current.changeMode('draw_rectangle')
        }, 0)
      })
    }

    map.on('draw.create', (e: { features: Feature[] }) => {
      for (const f of e.features) {
        const id = String(f.id)
        const existing = layersRef.current.find((l) => l.mapFeatureId === id)
        const color = existing?.color ?? pickColor(layersRef.current.length)
        draw.setFeatureProperty(id, 'color', color)
        draw.setFeatureProperty(id, 'selected', 'false')
      }
      sync()
      if (drawToolRef.current === 'polygon' || drawToolRef.current === 'rectangle') {
        reenterDrawMode()
      }
    })
    map.on('draw.update', sync)
    map.on('draw.delete', sync)
    map.on('draw.selectionchange', (e: { features: Feature[] }) => {
      if (drawToolRef.current === 'hand') return
      if (drawToolRef.current === 'polygon' || drawToolRef.current === 'rectangle') return
      const f = e.features[0]
      if (f?.id != null) onSelectFeatureRef.current(String(f.id))
    })

    // Hand tool: click a shape to select its layer in the sidebar
    map.on('click', (e) => {
      if (drawToolRef.current !== 'hand') return
      blurSearch()
      const ids = draw.getFeatureIdsAt(e.point)
      if (!ids.length) return
      const id = String(ids[0])
      onSelectFeatureRef.current(id)
    })

    mapRef.current = map
    drawRef.current = draw

    return () => {
      map.remove()
      mapRef.current = null
      drawRef.current = null
      geocoderInputRef.current = null
    }
  }, [token])

  useEffect(() => {
    const draw = drawRef.current
    const map = mapRef.current
    if (!draw || !map) return
    map.dragPan.enable()
    if (drawTool === 'polygon') {
      map.getCanvas().style.cursor = 'crosshair'
      draw.changeMode('draw_polygon')
    } else if (drawTool === 'rectangle') {
      map.getCanvas().style.cursor = 'crosshair'
      draw.changeMode('draw_rectangle')
    } else {
      map.getCanvas().style.cursor = 'grab'
      draw.changeMode('static')
    }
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
      if (layer.area.centroid) lastCentroid = layer.area.centroid
    }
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

    // Restore current tool mode after reload
    const tool = drawToolRef.current
    if (tool === 'polygon') draw.changeMode('draw_polygon')
    else if (tool === 'rectangle') draw.changeMode('draw_rectangle')
    else draw.changeMode('static')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadToken])

  const active = layers.find((l) => l.id === activeLayerId)
  const activeFeatureId = active?.mapFeatureId ?? null

  // Highlight the active layer on the map (works in hand/static mode)
  useEffect(() => {
    const draw = drawRef.current
    if (!draw) return
    const all = draw.getAll()
    for (const f of all.features) {
      if (f.id == null) continue
      const id = String(f.id)
      try {
        draw.setFeatureProperty(id, 'selected', id === activeFeatureId ? 'true' : 'false')
        const layer = layersRef.current.find((l) => l.mapFeatureId === id)
        if (layer) draw.setFeatureProperty(id, 'color', layer.color)
      } catch {
        // feature may be mid-draw
      }
    }
    // Force redraw in static mode
    if (drawToolRef.current === 'hand') {
      try {
        draw.changeMode('static')
      } catch {
        // ignore
      }
    }
  }, [activeLayerId, activeFeatureId, layers])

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
        <div className="pointer-events-none absolute bottom-4 right-4 hidden rounded-md bg-ink/85 px-3 py-2 text-xs text-cream/80 shadow-lg backdrop-blur md:block">
          {layers.length} area{layers.length === 1 ? '' : 's'} on map
          {drawTool === 'hand' ? ' · click a shape to select' : ''}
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
  // IMPORTANT: do NOT filter out mode=static — that was hiding all areas on Hand.
  return [
    {
      id: 'gl-draw-polygon-fill',
      type: 'fill',
      filter: ['all', ['==', '$type', 'Polygon']],
      paint: {
        'fill-color': ['coalesce', ['get', 'user_color'], '#f0a202'],
        'fill-opacity': [
          'case',
          ['==', ['get', 'user_selected'], 'true'],
          0.4,
          0.25,
        ],
      },
    },
    {
      id: 'gl-draw-polygon-stroke',
      type: 'line',
      filter: ['all', ['==', '$type', 'Polygon']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'user_color'], '#f0a202'],
        'line-width': [
          'case',
          ['==', ['get', 'user_selected'], 'true'],
          3.5,
          2.5,
        ],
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
      filter: ['all', ['==', '$type', 'LineString']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#f0a202',
        'line-width': 2,
      },
    },
  ]
}
