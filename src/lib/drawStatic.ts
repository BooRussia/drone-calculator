/**
 * View-only Draw mode: shapes stay visible, map pan/zoom works, no drag-edit.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DrawContext = any

export const DrawStatic = {
  onSetup(this: DrawContext) {
    this.setActionableState()
    this.map.getCanvas().style.cursor = 'grab'
    return {}
  },

  toDisplayFeatures(
    _state: DrawContext,
    geojson: DrawContext,
    display: (g: DrawContext) => void,
  ) {
    display(geojson)
  },

  onStop(this: DrawContext) {
    this.map.getCanvas().style.cursor = ''
  },
}
