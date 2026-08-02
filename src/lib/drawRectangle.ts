/**
 * Two-click rectangle mode for Mapbox GL Draw.
 * Adapted from the common community rectangle mode pattern.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DrawContext = any

const doubleClickZoom = {
  enable(ctx: DrawContext) {
    setTimeout(() => {
      if (
        !ctx.map ||
        !ctx.map.doubleClickZoom ||
        !ctx._ctx ||
        !ctx._ctx.store ||
        !ctx._ctx.store.getInitialConfigValue
      )
        return
      if (!ctx._ctx.store.getInitialConfigValue('doubleClickZoom')) return
      ctx.map.doubleClickZoom.enable()
    }, 0)
  },
  disable(ctx: DrawContext) {
    setTimeout(() => {
      if (!ctx.map || !ctx.map.doubleClickZoom) return
      ctx.map.doubleClickZoom.disable()
    }, 0)
  },
}

export const DrawRectangle = {
  onSetup(this: DrawContext) {
    const rectangle = this.newFeature({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'Polygon',
        coordinates: [[]],
      },
    })
    this.addFeature(rectangle)
    this.clearSelectedFeatures()
    doubleClickZoom.disable(this)
    this.updateUIClasses({ mouse: 'add' })
    this.changeMode ? undefined : undefined
    return { rectangle }
  },

  onClick(this: DrawContext, state: DrawContext, e: DrawContext) {
    if (
      state.startPoint &&
      (state.startPoint[0] !== e.lngLat.lng || state.startPoint[1] !== e.lngLat.lat)
    ) {
      this.updateUIClasses({ mouse: 'pointer' })
      state.endPoint = [e.lngLat.lng, e.lngLat.lat]
      this.changeMode('simple_select', { featureIds: [state.rectangle.id] })
      return
    }
    state.startPoint = [e.lngLat.lng, e.lngLat.lat]
  },

  onMouseMove(this: DrawContext, state: DrawContext, e: DrawContext) {
    if (!state.startPoint) return
    this.updateUIClasses({ mouse: 'add' })
    state.rectangle.updateCoordinate('0.0', state.startPoint[0], state.startPoint[1])
    state.rectangle.updateCoordinate('0.1', e.lngLat.lng, state.startPoint[1])
    state.rectangle.updateCoordinate('0.2', e.lngLat.lng, e.lngLat.lat)
    state.rectangle.updateCoordinate('0.3', state.startPoint[0], e.lngLat.lat)
    state.rectangle.updateCoordinate('0.4', state.startPoint[0], state.startPoint[1])
  },

  onKeyUp(this: DrawContext, _state: DrawContext, e: KeyboardEvent) {
    if (e.keyCode === 27 || e.key === 'Escape') {
      this.changeMode('simple_select')
    }
  },

  onStop(this: DrawContext, state: DrawContext) {
    doubleClickZoom.enable(this)
    this.updateUIClasses({ mouse: 'none' })
    this.activateUIButton()

    if (!this.getFeature(state.rectangle.id)) return

    if (state.endPoint) {
      this.map.fire('draw.create', {
        features: [state.rectangle.toGeoJSON()],
      })
    } else {
      this.deleteFeature([state.rectangle.id], { silent: true })
      this.changeMode('simple_select', {}, { silent: true })
    }
  },

  toDisplayFeatures(
    this: DrawContext,
    state: DrawContext,
    geojson: DrawContext,
    display: (g: DrawContext) => void,
  ) {
    const isActive = geojson.properties.id === state.rectangle.id
    geojson.properties.active = isActive ? 'true' : 'false'
    if (!isActive) return display(geojson)
    if (!state.startPoint) return
    return display(geojson)
  },

  onTrash(this: DrawContext, state: DrawContext) {
    this.deleteFeature([state.rectangle.id], { silent: true })
    this.changeMode('simple_select')
  },
}
