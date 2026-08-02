import { useCallback, useEffect, useMemo, useState } from 'react'
import { MapView, type DrawTool } from './components/MapView'
import { QuotePrint } from './components/QuotePrint'
import { QuotesDrawer } from './components/QuotesDrawer'
import { SettingsPanel } from './components/SettingsPanel'
import { Sidebar } from './components/Sidebar'
import { emptyArea } from './lib/geo'
import { fetchDriveInfo } from './lib/drive'
import { computeBreakdown, emptyDrive } from './lib/pricing'
import { loadQuotes, loadSettings, saveQuotes, saveSettings } from './lib/storage'
import type { AppSettings, AreaInfo, DriveInfo, SavedQuote } from './types'

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [quotes, setQuotes] = useState<SavedQuote[]>(() => loadQuotes())
  const [clientName, setClientName] = useState('')
  const [jobAddress, setJobAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [rushEnabled, setRushEnabled] = useState(false)
  const [area, setArea] = useState<AreaInfo>(emptyArea)
  const [drive, setDrive] = useState<DriveInfo>(emptyDrive)
  const [drawTool, setDrawTool] = useState<DrawTool>('rectangle')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [quotesOpen, setQuotesOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [geometryToLoad, setGeometryToLoad] = useState<
    GeoJSON.Polygon | GeoJSON.MultiPolygon | null
  >(null)
  const [clearNonce, setClearNonce] = useState(0)

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    saveQuotes(quotes)
  }, [quotes])

  // Drive time when area centroid or home/settings change
  useEffect(() => {
    if (!TOKEN || !area.centroid) {
      setDrive(emptyDrive())
      return
    }
    if (settings.homeLng == null || settings.homeLat == null) {
      setDrive({
        ...emptyDrive(),
        error: 'Set a home base in Settings to calculate drive time.',
      })
      return
    }

    let cancelled = false
    setDrive((d) => ({ ...d, loading: true, error: null }))

    const timer = window.setTimeout(() => {
      void fetchDriveInfo(TOKEN, settings, area.centroid!)
        .then((info) => {
          if (!cancelled) setDrive(info)
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setDrive({
              ...emptyDrive(),
              error: err instanceof Error ? err.message : 'Drive lookup failed',
            })
          }
        })
    }, 400)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [
    TOKEN,
    area.centroid?.[0],
    area.centroid?.[1],
    settings.homeLng,
    settings.homeLat,
    settings.driveModel,
    settings.driveRate,
    settings.freeRadiusMiles,
  ])

  const breakdown = useMemo(
    () => computeBreakdown(settings, selectedIds, area, drive.fee, rushEnabled),
    [settings, selectedIds, area, drive.fee, rushEnabled],
  )

  const toggleService = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }, [])

  const clearShape = () => {
    setArea(emptyArea())
    setGeometryToLoad(null)
    setClearNonce((n) => n + 1)
  }

  const saveQuote = () => {
    const q: SavedQuote = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      clientName,
      jobAddress,
      selectedServiceIds: selectedIds,
      area,
      geometry: area.geometry,
      drive: {
        oneWayMiles: drive.oneWayMiles,
        oneWayMinutes: drive.oneWayMinutes,
        roundTripMiles: drive.roundTripMiles,
        roundTripMinutes: drive.roundTripMinutes,
        fee: drive.fee,
      },
      breakdown,
      rushEnabled,
      notes,
    }
    setQuotes((prev) => [q, ...prev])
  }

  const loadQuote = (q: SavedQuote) => {
    setClientName(q.clientName)
    setJobAddress(q.jobAddress)
    setSelectedIds(q.selectedServiceIds)
    setRushEnabled(q.rushEnabled)
    setNotes(q.notes)
    setArea(q.area)
    if (q.geometry) setGeometryToLoad(q.geometry)
    setQuotesOpen(false)
    setMobileOpen(true)
  }

  if (!TOKEN) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink px-6 text-cream">
        <div className="max-w-md space-y-3 rounded-lg border border-line bg-panel p-6">
          <h1 className="font-display text-2xl">Mapbox token needed</h1>
          <p className="text-sm text-cream/70">
            Create a file named <code className="text-amber">.env</code> in the project root:
          </p>
          <pre className="overflow-x-auto rounded-md bg-ink p-3 text-xs text-amber">
            VITE_MAPBOX_TOKEN=pk.your_token_here
          </pre>
          <p className="text-sm text-cream/70">
            Get a free token at{' '}
            <a
              className="text-amber underline"
              href="https://account.mapbox.com/"
              target="_blank"
              rel="noreferrer"
            >
              account.mapbox.com
            </a>
            , then restart <code className="text-amber">npm run dev</code>.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden bg-ink text-cream">
      <main className="relative min-w-0 flex-1">
        <MapView
          key={clearNonce}
          token={TOKEN}
          drawTool={drawTool}
          onAreaChange={setArea}
          onAddressChange={setJobAddress}
          geometryToLoad={geometryToLoad}
          areaLabel={area}
        />
        <button
          type="button"
          className="absolute bottom-4 right-4 z-20 rounded-md bg-amber px-4 py-2.5 text-sm font-semibold text-ink shadow-lg md:hidden"
          onClick={() => setMobileOpen(true)}
        >
          Quote · {breakdown.total > 0 ? `$${Math.round(breakdown.total)}` : 'Open'}
        </button>
      </main>

      <Sidebar
        settings={settings}
        clientName={clientName}
        jobAddress={jobAddress}
        notes={notes}
        selectedIds={selectedIds}
        rushEnabled={rushEnabled}
        area={area}
        drive={drive}
        breakdown={breakdown}
        drawTool={drawTool}
        mobileOpen={mobileOpen}
        onClientName={setClientName}
        onJobAddress={setJobAddress}
        onNotes={setNotes}
        onToggleService={toggleService}
        onRush={setRushEnabled}
        onDrawTool={setDrawTool}
        onClearShape={clearShape}
        onOpenSettings={() => setSettingsOpen(true)}
        onSaveQuote={saveQuote}
        onPrint={() => window.print()}
        onShowQuotes={() => setQuotesOpen(true)}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <SettingsPanel
        open={settingsOpen}
        token={TOKEN}
        settings={settings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <QuotesDrawer
        open={quotesOpen}
        quotes={quotes}
        onClose={() => setQuotesOpen(false)}
        onLoad={loadQuote}
        onDelete={(id) => setQuotes((prev) => prev.filter((q) => q.id !== id))}
      />

      <QuotePrint
        clientName={clientName}
        jobAddress={jobAddress}
        notes={notes}
        area={area}
        drive={drive}
        breakdown={breakdown}
        rushEnabled={rushEnabled}
        homeAddress={settings.homeAddress}
      />
    </div>
  )
}
