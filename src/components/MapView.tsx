import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import MapboxDraw from '@mapbox/mapbox-gl-draw'
import MapboxGeocoder from '@mapbox/mapbox-gl-geocoder'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { DrawRectangle } from '../lib/drawRectangle'
import { areaFromFeature, emptyArea, formatAcres, formatSqft } from '../lib/geo'
import type { AreaInfo } from '../types'

import 'mapbox-gl/dist/mapbox-gl.css'
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css'
import '@mapbox/mapbox-gl-geocoder/dist/mapbox-gl-geocoder.css'

export type DrawTool = 'polygon' | 'rectangle' | 'select'

interface MapViewProps {
  token: string
  drawTool: DrawTool
  onAreaChange: (area: AreaInfo) => void
  onAddressChange: (address: string) => void
  geometryToLoad?: GeoJSON.Polygon | GeoJSON.MultiPolygon | null
  areaLabel: AreaInfo
}

export function MapView({
  token,
  drawTool,
  onAreaChange,
  onAddressChange,
  geometryToLoad,
  areaLabel,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const drawRef = useRef<MapboxDraw | null>(null)
  const onAreaChangeRef = useRef(onAreaChange)
  const onAddressChangeRef = useRef(onAddressChange)

  useEffect(() => {
    onAreaChangeRef.current = onAreaChange
    onAddressChangeRef.current = onAddressChange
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
      // Custom rectangle mode alongside stock draw modes
      modes: {
        ...MapboxDraw.modes,
        draw_rectangle: DrawRectangle,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
      styles: drawStyles(),
    })

    const geocoder = new MapboxGeocoder({
      accessToken: token,
      // Geocoder's type expects the full module namespace; runtime only needs Map + Marker.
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

    const syncArea = () => {
      const data = draw.getAll()
      const poly = data.features.find(
        (f) => f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon',
      ) as Feature<Polygon | MultiPolygon> | undefined

      if (!poly) {
        onAreaChangeRef.current(emptyArea())
        return
      }
      onAreaChangeRef.current(areaFromFeature(poly))
    }

    map.on('draw.create', () => {
      const all = draw.getAll()
      if (all.features.length > 1) {
        const keep = all.features[all.features.length - 1]
        draw.deleteAll()
        draw.add(keep)
      }
      syncArea()
    })
    map.on('draw.update', syncArea)
    map.on('draw.delete', syncArea)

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

  useEffect(() => {
    const draw = drawRef.current
    const map = mapRef.current
    if (!draw || !map || !geometryToLoad) return
    draw.deleteAll()
    draw.add({
      type: 'Feature',
      properties: {},
      geometry: geometryToLoad,
    })
    const info = areaFromFeature({
      type: 'Feature',
      properties: {},
      geometry: geometryToLoad,
    })
    onAreaChangeRef.current(info)
    if (info.centroid) {
      map.flyTo({ center: info.centroid, zoom: Math.max(map.getZoom(), 16) })
    }
  }, [geometryToLoad])

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {areaLabel.sqft > 0 && (
        <div className="pointer-events-none absolute bottom-4 left-4 rounded-md bg-ink/85 px-3 py-2 text-sm text-cream shadow-lg backdrop-blur">
          <div className="font-semibold tabular-nums">
            {formatSqft(areaLabel.sqft)} sqft
          </div>
          <div className="text-cream/70 tabular-nums">
            {formatAcres(areaLabel.acres)} acres
          </div>
        </div>
      )}
    </div>
  )
}

function drawStyles() {
  return [
    {
      id: 'gl-draw-polygon-fill',
      type: 'fill',
      filter: ['all', ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
      paint: {
        'fill-color': '#f0a202',
        'fill-outline-color': '#f0a202',
        'fill-opacity': 0.25,
      },
    },
    {
      id: 'gl-draw-polygon-stroke-active',
      type: 'line',
      filter: ['all', ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#f0a202',
        'line-width': 2.5,
      },
    },
    {
      id: 'gl-draw-polygon-and-line-vertex-active',
      type: 'circle',
      filter: ['all', ['==', 'meta', 'vertex'], ['==', '$type', 'Point']],
      paint: {
        'circle-radius': 5,
        'circle-color': '#fff7e6',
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
