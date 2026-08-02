import { useEffect, useRef, useState } from 'react'
import { GROUP_LABELS } from '../lib/defaults'
import { formatAcres, formatSqft } from '../lib/geo'
import { formatMoney } from '../lib/pricing'
import { RECURRENCE_OPTIONS, recurrenceShort } from '../lib/recurrence'
import type {
  AppSettings,
  DriveInfo,
  JobLayer,
  QuoteBreakdown,
  RecurrencePreset,
  ServiceGroup,
} from '../types'
import type { DrawTool } from './MapView'

interface SidebarProps {
  settings: AppSettings
  clientName: string
  jobAddress: string
  notes: string
  layers: JobLayer[]
  activeLayerId: string | null
  rushEnabled: boolean
  discountPercent: number
  recurringEnabled: boolean
  defaultRecurrence: RecurrencePreset
  drive: DriveInfo
  breakdown: QuoteBreakdown
  drawTool: DrawTool
  mobileOpen: boolean
  onClientName: (v: string) => void
  onJobAddress: (v: string) => void
  onNotes: (v: string) => void
  onToggleService: (id: string) => void
  onServiceRecurrence: (serviceId: string, recurrence: RecurrencePreset) => void
  onRecurring: (on: boolean) => void
  onDefaultRecurrence: (v: RecurrencePreset) => void
  onApplyDefaultRecurrence: () => void
  onRush: (v: boolean) => void
  onDiscountPercent: (v: number) => void
  onDrawTool: (t: DrawTool) => void
  onSelectLayer: (id: string) => void
  onRenameLayer: (id: string, name: string) => void
  onDeleteLayer: (id: string) => void
  onClearAll: () => void
  onOpenSettings: () => void
  onSaveQuote: () => void
  onShare: () => void
  onPrint: () => void
  onShowQuotes: () => void
  onCloseMobile: () => void
}

const GROUPS: ServiceGroup[] = ['residential', 'mapping', 'addons']

export function Sidebar({
  settings,
  clientName,
  jobAddress,
  notes,
  layers,
  activeLayerId,
  rushEnabled,
  discountPercent,
  recurringEnabled,
  defaultRecurrence,
  drive,
  breakdown,
  drawTool,
  mobileOpen,
  onClientName,
  onJobAddress,
  onNotes,
  onToggleService,
  onServiceRecurrence,
  onRecurring,
  onDefaultRecurrence,
  onApplyDefaultRecurrence,
  onRush,
  onDiscountPercent,
  onDrawTool,
  onSelectLayer,
  onRenameLayer,
  onDeleteLayer,
  onClearAll,
  onOpenSettings,
  onSaveQuote,
  onShare,
  onPrint,
  onShowQuotes,
  onCloseMobile,
}: SidebarProps) {
  const active = layers.find((l) => l.id === activeLayerId) ?? null
  const selectedIds = active?.selectedServiceIds ?? []
  const [editingNameId, setEditingNameId] = useState<string | null>(null)
  const renameRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (editingNameId && renameRef.current) {
      renameRef.current.focus()
      renameRef.current.select()
    }
  }, [editingNameId])

  // Stop editing if the layer goes away
  useEffect(() => {
    if (editingNameId && !layers.some((l) => l.id === editingNameId)) {
      setEditingNameId(null)
    }
  }, [layers, editingNameId])

  return (
    <aside
      className={`fixed inset-y-0 right-0 z-30 flex w-full max-w-md flex-col border-l border-line bg-panel text-cream shadow-2xl transition-transform duration-200 md:static md:z-0 md:max-w-[380px] md:translate-x-0 md:shadow-none ${
        mobileOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'
      }`}
    >
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-4 py-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber">
            Drone Quote
          </p>
          <h1 className="text-xl font-bold leading-tight text-cream">Job pricer</h1>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="btn-ghost" onClick={onShowQuotes}>
            Quotes
          </button>
          <button type="button" className="btn-ghost" onClick={onOpenSettings}>
            Settings
          </button>
          <button
            type="button"
            className="btn-ghost md:hidden"
            onClick={onCloseMobile}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
        <section className="space-y-2">
          <label className="field-label">Client</label>
          <input
            className="field"
            value={clientName}
            onChange={(e) => onClientName(e.target.value)}
            placeholder="Client name"
          />
          <label className="field-label">Job address</label>
          <input
            className="field"
            value={jobAddress}
            onChange={(e) => onJobAddress(e.target.value)}
            placeholder="Filled from map search"
          />
        </section>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="field-label mb-0">Areas (layers)</label>
            <button type="button" className="text-xs font-bold text-amber hover:underline" onClick={onClearAll}>
              Clear all
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['rectangle', 'Box', 'R'],
                ['polygon', 'Polygon', 'P'],
                ['hand', 'Hand', 'H'],
              ] as const
            ).map(([id, label, key]) => (
              <button
                key={id}
                type="button"
                className={`tool-btn ${drawTool === id ? 'tool-btn-active' : ''}`}
                onClick={() => onDrawTool(id)}
                title={`${label} (${key})`}
              >
                <span className="block">{label}</span>
                <span className="mt-0.5 block text-[10px] font-bold text-cream/45">{key}</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-cream/55">
            Hand pans and click a shape to select it. Double-click a name (or Rename) to edit.
            Keys: R box · P polygon · H hand.
          </p>

          {layers.length === 0 ? (
            <p className="rounded-md border border-dashed border-line px-3 py-3 text-xs text-cream/50">
              No areas yet — use Box or Polygon on the map.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {layers.map((layer) => {
                const isActive = layer.id === activeLayerId
                const isEditing = editingNameId === layer.id
                return (
                  <li key={layer.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (!isEditing) onSelectLayer(layer.id)
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && !isEditing) {
                          e.preventDefault()
                          onSelectLayer(layer.id)
                        }
                      }}
                      onDoubleClick={() => setEditingNameId(layer.id)}
                      className={`w-full cursor-pointer rounded-md border px-2.5 py-2 text-left transition ${
                        isActive
                          ? 'border-amber bg-amber/10'
                          : 'border-line bg-ink/30 hover:border-amber/40'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm"
                          style={{ background: layer.color }}
                        />
                        {isEditing ? (
                          <input
                            ref={renameRef}
                            className="field min-w-0 flex-1 py-1 text-sm font-bold"
                            value={layer.name}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => onRenameLayer(layer.id, e.target.value)}
                            onBlur={() => setEditingNameId(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Escape') {
                                e.preventDefault()
                                setEditingNameId(null)
                              }
                            }}
                          />
                        ) : (
                          <span className="min-w-0 flex-1 truncate text-sm font-bold">
                            {layer.name}
                          </span>
                        )}
                        <button
                          type="button"
                          className="shrink-0 text-xs font-bold text-cream/55 hover:text-amber"
                          title="Rename"
                          onClick={(e) => {
                            e.stopPropagation()
                            setEditingNameId(layer.id)
                          }}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          className="shrink-0 text-xs text-warn hover:underline"
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeleteLayer(layer.id)
                          }}
                        >
                          Del
                        </button>
                      </div>
                      <div className="mt-1 pl-5 text-xs tabular-nums text-cream/55">
                        {formatSqft(layer.area.sqft)} sqft · {formatAcres(layer.area.acres)} ac
                        {layer.selectedServiceIds.length > 0 &&
                          ` · ${layer.selectedServiceIds.length} service${layer.selectedServiceIds.length === 1 ? '' : 's'}`}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="space-y-2 rounded-md border border-line bg-ink/40 px-3 py-3">
          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="text-sm font-bold">Recurring job</span>
            <input
              type="checkbox"
              className="accent-amber scale-110"
              checked={recurringEnabled}
              onChange={(e) => onRecurring(e.target.checked)}
            />
          </label>
          {recurringEnabled && (
            <div className="space-y-2 border-t border-line pt-2">
              <p className="text-xs text-cream/55">
                Set how often each service repeats — e.g. photos every 2 months, mapping every 6.
              </p>
              <label className="field-label">Default for new services</label>
              <select
                className="field"
                value={defaultRecurrence}
                onChange={(e) => onDefaultRecurrence(e.target.value as RecurrencePreset)}
              >
                {RECURRENCE_OPTIONS.filter((o) => o.id !== 'once').map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-secondary w-full py-1.5 text-xs"
                onClick={onApplyDefaultRecurrence}
              >
                Apply default to all selected services
              </button>
            </div>
          )}
        </section>

        {active ? (
          <section className="space-y-2">
            <h2 className="field-label">
              Services for{' '}
              <span className="text-cream" style={{ color: active.color }}>
                {active.name}
              </span>
            </h2>
            {GROUPS.map((group) => {
              const services = settings.services.filter((s) => s.enabled && s.group === group)
              if (!services.length) return null
              return (
                <div key={group} className="space-y-1.5">
                  <h3 className="text-xs font-bold text-cream/45">{GROUP_LABELS[group]}</h3>
                  <ul className="space-y-1.5">
                    {services.map((s) => {
                      const checked = selectedIds.includes(s.id)
                      const line = breakdown.lineItems.find(
                        (li) => li.layerId === active.id && li.serviceId === s.id,
                      )
                      const cadence =
                        active.serviceRecurrence[s.id] ??
                        (recurringEnabled ? defaultRecurrence : 'once')
                      return (
                        <li key={s.id}>
                          <div className="rounded-md border border-line bg-ink/30 px-2.5 py-2 hover:border-amber/40">
                            <label className="flex cursor-pointer items-start gap-2.5">
                              <input
                                type="checkbox"
                                className="mt-1 accent-amber"
                                checked={checked}
                                onChange={() => onToggleService(s.id)}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-start justify-between gap-2">
                                  <span className="text-sm font-bold">{s.name}</span>
                                  {checked && line && (
                                    <span className="shrink-0 text-sm font-bold tabular-nums text-amber">
                                      {formatMoney(line.amount)}
                                      <span className="text-cream/45">/visit</span>
                                    </span>
                                  )}
                                </span>
                                {s.description && (
                                  <span className="block text-xs text-cream/50">
                                    {s.description}
                                  </span>
                                )}
                                {checked && line && (
                                  <span className="mt-0.5 block text-[11px] text-cream/45">
                                    {line.detail}
                                  </span>
                                )}
                              </span>
                            </label>
                            {checked && recurringEnabled && (
                              <div className="mt-2 pl-6">
                                <label className="field-label mb-1">Repeat</label>
                                <select
                                  className="field py-1.5 text-xs"
                                  value={cadence}
                                  onChange={(e) =>
                                    onServiceRecurrence(
                                      s.id,
                                      e.target.value as RecurrencePreset,
                                    )
                                  }
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {RECURRENCE_OPTIONS.map((o) => (
                                    <option key={o.id} value={o.id}>
                                      {o.label}
                                    </option>
                                  ))}
                                </select>
                                {line && line.recurrence !== 'once' && (
                                  <p className="mt-1 text-[11px] text-cream/50">
                                    ~{line.visitsPerYear}/yr ·{' '}
                                    {formatMoney(line.annualAmount)}/yr
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </section>
        ) : (
          <p className="text-xs text-cream/50">Select or draw an area to attach services.</p>
        )}

        <section className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
            <input
              type="checkbox"
              className="accent-amber"
              checked={rushEnabled}
              onChange={(e) => onRush(e.target.checked)}
            />
            Rush (+{settings.rushPercent}% on services)
          </label>
          <div>
            <label className="field-label" htmlFor="job-discount-percent">
              Discount (% off full job)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="job-discount-percent"
                className="field"
                type="number"
                min={0}
                max={100}
                step={1}
                value={discountPercent}
                onChange={(e) =>
                  onDiscountPercent(
                    Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  )
                }
              />
              <span className="shrink-0 text-sm text-cream/55">%</span>
            </div>
            <p className="mt-1 text-[11px] text-cream/45">
              Applied after services, drive, and rush are totaled.
            </p>
          </div>
          <label className="field-label">Notes</label>
          <textarea
            className="field min-h-[64px] resize-y"
            value={notes}
            onChange={(e) => onNotes(e.target.value)}
            placeholder="Access notes, deliverables, etc."
          />
        </section>

        {/* Detailed breakdown stays scrollable; sticky total is in the footer */}
        <section className="space-y-1.5 rounded-md border border-line bg-ink/50 px-3 py-3 text-sm">
          {breakdown.lineItems.length > 0 && (
            <ul className="mb-2 space-y-1 border-b border-line pb-2">
              {breakdown.lineItems.map((li) => (
                <li key={li.id} className="flex justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate text-cream/70">
                    <span className="font-bold text-cream/90">{li.layerName}</span>
                    {' · '}
                    {li.name}
                    {recurringEnabled && (
                      <span className="text-cream/45"> · {recurrenceShort(li.recurrence)}</span>
                    )}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatMoney(li.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          <Row label="Services (per visit)" value={formatMoney(breakdown.servicesSubtotal)} />
          <Row
            label={
              drive.loading
                ? 'Drive…'
                : `Drive (${drive.roundTripMiles.toFixed(1)} mi RT)`
            }
            value={formatMoney(breakdown.driveFee)}
          />
          {drive.error && <p className="text-xs text-warn">{drive.error}</p>}
          {breakdown.rushFee > 0 && (
            <Row label="Rush" value={formatMoney(breakdown.rushFee)} />
          )}
          {breakdown.discount > 0 && (
            <>
              <Row label="Price before discount" value={formatMoney(breakdown.preDiscountTotal)} />
              <Row
                label={`Discount (${breakdown.discountPercent}%)`}
                value={`−${formatMoney(breakdown.discount)}`}
              />
            </>
          )}
          {breakdown.hasRecurring && (
            <div className="mt-2 space-y-1 border-t border-line pt-2">
              <Row label="Est. services / yr" value={formatMoney(breakdown.annualServices)} />
              <Row label="Est. drive / yr" value={formatMoney(breakdown.annualDrive)} />
              <Row label="Est. annual" value={formatMoney(breakdown.annualTotal)} />
              <p className="text-[11px] text-cream/45">
                Drive/yr uses densest schedule (assumes trips can bundle).
              </p>
            </div>
          )}
          {breakdown.flightMinutesHint != null && (
            <p className="pt-1 text-xs text-cream/50">
              Rough mapping flight: ~{breakdown.flightMinutesHint} min
            </p>
          )}
        </section>
      </div>

      <footer className="shrink-0 border-t border-line bg-panel">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-cream/50">
              {breakdown.hasRecurring ? 'First visit' : 'Job total'}
            </p>
            {breakdown.discount > 0 && (
              <p className="text-[11px] text-cream/45 line-through tabular-nums">
                {formatMoney(breakdown.preDiscountTotal)}
              </p>
            )}
            {breakdown.hasRecurring && (
              <p className="text-[11px] font-bold text-cream/55">
                ~{formatMoney(breakdown.annualTotal)}/yr
              </p>
            )}
            {drive.error && (
              <p className="max-w-[140px] truncate text-[10px] text-warn">{drive.error}</p>
            )}
          </div>
          <p className="text-3xl font-bold tabular-nums text-amber">
            {formatMoney(breakdown.total)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-line px-4 py-3">
          <button type="button" className="btn-secondary" onClick={onSaveQuote}>
            Save quote
          </button>
          <button type="button" className="btn-primary" onClick={onShare}>
            Share / e-sign
          </button>
          <button
            type="button"
            className="btn-ghost col-span-2 border border-line"
            onClick={onPrint}
          >
            Print / PDF
          </button>
        </div>
      </footer>
    </aside>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 tabular-nums">
      <span className="text-cream/60">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  )
}
