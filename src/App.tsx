import { useCallback, useEffect, useMemo, useState } from 'react'
import { MapView, type DrawTool, type MapFeatureSync } from './components/MapView'
import { QuotePrint } from './components/QuotePrint'
import { QuotesDrawer } from './components/QuotesDrawer'
import { SettingsPanel } from './components/SettingsPanel'
import { ShareSheet } from './components/ShareSheet'
import { Sidebar } from './components/Sidebar'
import { fetchDriveInfo } from './lib/drive'
import { createLayer, nextLayerColor, primaryCentroid } from './lib/layers'
import { computeBreakdown, emptyDrive, toQuoteTotals } from './lib/pricing'
import { loadQuotes, loadSettings, saveQuotes, saveSettings } from './lib/storage'
import type {
  AppSettings,
  DriveInfo,
  JobLayer,
  RecurrencePreset,
  SavedQuote,
} from './types'

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [quotes, setQuotes] = useState<SavedQuote[]>(() => loadQuotes())
  const [clientName, setClientName] = useState('')
  const [jobAddress, setJobAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [layers, setLayers] = useState<JobLayer[]>([])
  const [activeLayerId, setActiveLayerId] = useState<string | null>(null)
  const [rushEnabled, setRushEnabled] = useState(false)
  const [discountPercent, setDiscountPercent] = useState(
    () => loadSettings().discountPercent || 0,
  )
  const [recurringEnabled, setRecurringEnabled] = useState(false)
  const [defaultRecurrence, setDefaultRecurrence] =
    useState<RecurrencePreset>('monthly')
  const [drive, setDrive] = useState<DriveInfo>(emptyDrive)
  const [drawTool, setDrawTool] = useState<DrawTool>('rectangle')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [quotesOpen, setQuotesOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      // Never steal keys while typing in any field (including map address search)
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      ) {
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return

      const key = e.key.toLowerCase()
      if (key === 'p') {
        e.preventDefault()
        setDrawTool('polygon')
      } else if (key === 'r') {
        e.preventDefault()
        setDrawTool('rectangle')
      } else if (key === 'h') {
        e.preventDefault()
        setDrawTool('hand')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    saveQuotes(quotes)
  }, [quotes])

  const centroid = useMemo(() => primaryCentroid(layers), [layers])

  useEffect(() => {
    if (!TOKEN || !centroid) {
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
      void fetchDriveInfo(TOKEN, settings, centroid)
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
    centroid?.[0],
    centroid?.[1],
    settings.homeLng,
    settings.homeLat,
    settings.driveModel,
    settings.driveRate,
    settings.freeRadiusMiles,
  ])

  const breakdown = useMemo(
    () =>
      computeBreakdown(
        settings,
        layers,
        drive.fee,
        rushEnabled,
        recurringEnabled,
        defaultRecurrence,
        discountPercent,
      ),
    [
      settings,
      layers,
      drive.fee,
      rushEnabled,
      recurringEnabled,
      defaultRecurrence,
      discountPercent,
    ],
  )

  const reconcileFeatures = useCallback((features: MapFeatureSync[]) => {
    setLayers((prev) => {
      const next: JobLayer[] = []
      const claimed = new Set<string>()

      for (const f of features) {
        let match = prev.find(
          (l) => l.mapFeatureId === f.mapFeatureId && !claimed.has(l.id),
        )
        // After quote load / clear-rebuild, mapFeatureIds are null — rebind by order
        if (!match) {
          match = prev.find(
            (l) => !claimed.has(l.id) && l.mapFeatureId == null && l.area.geometry,
          )
        }
        if (!match) {
          match = prev.find((l) => !claimed.has(l.id) && l.mapFeatureId == null)
        }

        if (match) {
          claimed.add(match.id)
          next.push({
            ...match,
            mapFeatureId: f.mapFeatureId,
            area: f.area,
            color: match.color || f.color,
          })
        } else {
          next.push(
            createLayer({
              existingCount: next.length,
              mapFeatureId: f.mapFeatureId,
              area: f.area,
              color: f.color || nextLayerColor(next),
            }),
          )
        }
      }

      return next
    })
  }, [])

  // After layers sync, ensure active id points at a real layer; prefer newest if none
  useEffect(() => {
    if (layers.length === 0) {
      if (activeLayerId !== null) setActiveLayerId(null)
      return
    }
    if (!activeLayerId || !layers.some((l) => l.id === activeLayerId)) {
      setActiveLayerId(layers[layers.length - 1].id)
    }
  }, [layers, activeLayerId])

  const toggleService = useCallback(
    (serviceId: string) => {
      if (!activeLayerId) return
      setLayers((prev) =>
        prev.map((l) => {
          if (l.id !== activeLayerId) return l
          const has = l.selectedServiceIds.includes(serviceId)
          if (has) {
            const { [serviceId]: _, ...rest } = l.serviceRecurrence
            return {
              ...l,
              selectedServiceIds: l.selectedServiceIds.filter((id) => id !== serviceId),
              serviceRecurrence: rest,
            }
          }
          return {
            ...l,
            selectedServiceIds: [...l.selectedServiceIds, serviceId],
            serviceRecurrence: {
              ...l.serviceRecurrence,
              [serviceId]: recurringEnabled ? defaultRecurrence : 'once',
            },
          }
        }),
      )
    },
    [activeLayerId, recurringEnabled, defaultRecurrence],
  )

  const setServiceRecurrence = useCallback(
    (serviceId: string, recurrence: RecurrencePreset) => {
      if (!activeLayerId) return
      setLayers((prev) =>
        prev.map((l) =>
          l.id === activeLayerId
            ? {
                ...l,
                serviceRecurrence: { ...l.serviceRecurrence, [serviceId]: recurrence },
              }
            : l,
        ),
      )
    },
    [activeLayerId],
  )

  const applyDefaultRecurrenceToAll = useCallback(() => {
    setLayers((prev) =>
      prev.map((l) => {
        const next: Record<string, RecurrencePreset> = { ...l.serviceRecurrence }
        for (const sid of l.selectedServiceIds) {
          next[sid] = defaultRecurrence
        }
        return { ...l, serviceRecurrence: next }
      }),
    )
  }, [defaultRecurrence])

  const setRecurring = useCallback(
    (on: boolean) => {
      setRecurringEnabled(on)
      if (!on) return
      // Seed missing cadences when turning recurring on
      setLayers((prev) =>
        prev.map((l) => {
          const next = { ...l.serviceRecurrence }
          for (const sid of l.selectedServiceIds) {
            if (!next[sid] || next[sid] === 'once') next[sid] = defaultRecurrence
          }
          return { ...l, serviceRecurrence: next }
        }),
      )
    },
    [defaultRecurrence],
  )

  const selectFeature = useCallback((mapFeatureId: string) => {
    setLayers((prev) => {
      const match = prev.find((l) => l.mapFeatureId === mapFeatureId)
      if (match) setActiveLayerId(match.id)
      return prev
    })
  }, [])

  const deleteLayer = (id: string) => {
    setLayers((prev) => {
      const next = prev.filter((l) => l.id !== id)
      // Reload map from remaining geometries
      queueMicrotask(() => setReloadToken((t) => t + 1))
      return next.map((l) => ({ ...l, mapFeatureId: null }))
    })
  }

  const clearAll = () => {
    setLayers([])
    setActiveLayerId(null)
    setReloadToken((t) => t + 1)
  }

  const saveQuote = () => {
    const now = new Date().toISOString()
    const q: SavedQuote = {
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      status: 'draft',
      clientName,
      jobAddress,
      layers,
      drive: {
        oneWayMiles: drive.oneWayMiles,
        oneWayMinutes: drive.oneWayMinutes,
        roundTripMiles: drive.roundTripMiles,
        roundTripMinutes: drive.roundTripMinutes,
        fee: drive.fee,
      },
      breakdown,
      totals: toQuoteTotals(breakdown),
      rushEnabled,
      discountPercent,
      recurringEnabled,
      defaultRecurrence,
      notes,
      companySnapshot: structuredClone(settings.profile),
    }
    setQuotes((prev) => [q, ...prev])
  }

  const loadQuote = (q: SavedQuote) => {
    setClientName(q.clientName)
    setJobAddress(q.jobAddress)
    setRushEnabled(q.rushEnabled)
    setDiscountPercent(
      q.discountPercent ?? q.breakdown.discountPercent ?? settings.discountPercent ?? 0,
    )
    setRecurringEnabled(Boolean(q.recurringEnabled))
    setDefaultRecurrence(q.defaultRecurrence ?? 'monthly')
    setNotes(q.notes)
    setLayers(
      q.layers.map((l) => ({
        ...l,
        mapFeatureId: null,
        serviceRecurrence: l.serviceRecurrence ?? {},
      })),
    )
    setActiveLayerId(q.layers[0]?.id ?? null)
    setReloadToken((t) => t + 1)
    setQuotesOpen(false)
    setMobileOpen(true)
  }

  if (!TOKEN) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink px-6 text-cream">
        <div className="max-w-md space-y-3 rounded-lg border border-line bg-panel p-6">
          <h1 className="text-2xl font-bold">Mapbox token needed</h1>
          <p className="text-sm text-cream/70">
            Create a file named <code className="text-amber">.env</code> in the project root:
          </p>
          <pre className="overflow-x-auto rounded-md bg-ink p-3 text-xs text-amber">
            VITE_MAPBOX_TOKEN=pk.your_token_here
          </pre>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden bg-ink text-cream">
      <main className="relative min-w-0 flex-1">
        <MapView
          token={TOKEN}
          drawTool={drawTool}
          layers={layers}
          activeLayerId={activeLayerId}
          onAddressChange={setJobAddress}
          onFeaturesSync={reconcileFeatures}
          onSelectFeature={selectFeature}
          reloadToken={reloadToken}
        />
        <button
          type="button"
          className="absolute bottom-4 right-4 z-20 rounded-md bg-amber px-4 py-2.5 text-sm font-bold text-ink shadow-lg md:hidden"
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
        layers={layers}
        activeLayerId={activeLayerId}
        rushEnabled={rushEnabled}
        discountPercent={discountPercent}
        recurringEnabled={recurringEnabled}
        defaultRecurrence={defaultRecurrence}
        drive={drive}
        breakdown={breakdown}
        drawTool={drawTool}
        mobileOpen={mobileOpen}
        onClientName={setClientName}
        onJobAddress={setJobAddress}
        onNotes={setNotes}
        onToggleService={toggleService}
        onServiceRecurrence={setServiceRecurrence}
        onRecurring={setRecurring}
        onDefaultRecurrence={setDefaultRecurrence}
        onApplyDefaultRecurrence={applyDefaultRecurrenceToAll}
        onRush={setRushEnabled}
        onDiscountPercent={setDiscountPercent}
        onDrawTool={setDrawTool}
        onSelectLayer={setActiveLayerId}
        onRenameLayer={(id, name) =>
          setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, name } : l)))
        }
        onDeleteLayer={deleteLayer}
        onClearAll={clearAll}
        onOpenSettings={() => setSettingsOpen(true)}
        onSaveQuote={saveQuote}
        onShare={() => setShareOpen(true)}
        onPrint={() => window.print()}
        onShowQuotes={() => setQuotesOpen(true)}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        settings={settings}
        clientName={clientName}
        jobAddress={jobAddress}
        notes={notes}
        layers={layers}
        breakdown={breakdown}
        recurringEnabled={recurringEnabled}
        onPrint={() => window.print()}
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
        layers={layers}
        drive={drive}
        breakdown={breakdown}
        rushEnabled={rushEnabled}
        recurringEnabled={recurringEnabled}
        homeAddress={settings.homeAddress}
        profile={settings.profile}
      />
    </div>
  )
}
