import { GROUP_LABELS } from '../lib/defaults'
import { formatAcres, formatSqft } from '../lib/geo'
import { formatMoney } from '../lib/pricing'
import type {
  AppSettings,
  AreaInfo,
  DriveInfo,
  QuoteBreakdown,
  ServiceGroup,
} from '../types'
import type { DrawTool } from './MapView'

interface SidebarProps {
  settings: AppSettings
  clientName: string
  jobAddress: string
  notes: string
  selectedIds: string[]
  rushEnabled: boolean
  area: AreaInfo
  drive: DriveInfo
  breakdown: QuoteBreakdown
  drawTool: DrawTool
  mobileOpen: boolean
  onClientName: (v: string) => void
  onJobAddress: (v: string) => void
  onNotes: (v: string) => void
  onToggleService: (id: string) => void
  onRush: (v: boolean) => void
  onDrawTool: (t: DrawTool) => void
  onClearShape: () => void
  onOpenSettings: () => void
  onSaveQuote: () => void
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
  selectedIds,
  rushEnabled,
  area,
  drive,
  breakdown,
  drawTool,
  mobileOpen,
  onClientName,
  onJobAddress,
  onNotes,
  onToggleService,
  onRush,
  onDrawTool,
  onClearShape,
  onOpenSettings,
  onSaveQuote,
  onPrint,
  onShowQuotes,
  onCloseMobile,
}: SidebarProps) {
  return (
    <aside
      className={`fixed inset-y-0 right-0 z-30 flex w-full max-w-md flex-col border-l border-line bg-panel text-cream shadow-2xl transition-transform duration-200 md:static md:z-0 md:max-w-[380px] md:translate-x-0 md:shadow-none ${
        mobileOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'
      }`}
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-amber">
            Drone Quote
          </p>
          <h1 className="font-display text-xl leading-tight text-cream">
            Job pricer
          </h1>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="btn-ghost" onClick={onShowQuotes} title="Saved quotes">
            Quotes
          </button>
          <button type="button" className="btn-ghost" onClick={onOpenSettings} title="Settings">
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

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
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
            <label className="field-label mb-0">Draw area</label>
            <button type="button" className="text-xs text-amber hover:underline" onClick={onClearShape}>
              Clear
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['rectangle', 'Box'],
                ['polygon', 'Polygon'],
                ['select', 'Edit'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`tool-btn ${drawTool === id ? 'tool-btn-active' : ''}`}
                onClick={() => onDrawTool(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-cream/55">
            Box: two clicks. Polygon: click corners, double-click to close.
          </p>
          <div className="rounded-md border border-line bg-ink/40 px-3 py-2 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-cream/60">Area</span>
              <span>{formatSqft(area.sqft)} sqft</span>
            </div>
            <div className="flex justify-between">
              <span className="text-cream/60">Acres</span>
              <span>{formatAcres(area.acres)}</span>
            </div>
          </div>
        </section>

        {GROUPS.map((group) => {
          const services = settings.services.filter((s) => s.enabled && s.group === group)
          if (!services.length) return null
          return (
            <section key={group} className="space-y-2">
              <h2 className="field-label">{GROUP_LABELS[group]}</h2>
              <ul className="space-y-1.5">
                {services.map((s) => {
                  const checked = selectedIds.includes(s.id)
                  const line = breakdown.lineItems.find((li) => li.serviceId === s.id)
                  return (
                    <li key={s.id}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-line bg-ink/30 px-2.5 py-2 hover:border-amber/40">
                        <input
                          type="checkbox"
                          className="mt-1 accent-amber"
                          checked={checked}
                          onChange={() => onToggleService(s.id)}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="text-sm font-medium">{s.name}</span>
                            {checked && line && (
                              <span className="shrink-0 text-sm tabular-nums text-amber">
                                {formatMoney(line.amount)}
                              </span>
                            )}
                          </span>
                          {s.description && (
                            <span className="block text-xs text-cream/50">{s.description}</span>
                          )}
                          {checked && line && (
                            <span className="mt-0.5 block text-[11px] text-cream/45">
                              {line.detail}
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}

        <section className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-amber"
              checked={rushEnabled}
              onChange={(e) => onRush(e.target.checked)}
            />
            Rush (+{settings.rushPercent}% on services)
          </label>
          <label className="field-label">Notes</label>
          <textarea
            className="field min-h-[64px] resize-y"
            value={notes}
            onChange={(e) => onNotes(e.target.value)}
            placeholder="Access notes, deliverables, etc."
          />
        </section>

        <section className="space-y-1.5 rounded-md border border-line bg-ink/50 px-3 py-3 text-sm">
          <Row label="Services" value={formatMoney(breakdown.servicesSubtotal)} />
          <Row
            label={
              drive.loading
                ? 'Drive…'
                : `Drive (${drive.roundTripMiles.toFixed(1)} mi RT)`
            }
            value={formatMoney(breakdown.driveFee)}
          />
          {drive.error && (
            <p className="text-xs text-warn">{drive.error}</p>
          )}
          {breakdown.rushFee > 0 && (
            <Row label="Rush" value={formatMoney(breakdown.rushFee)} />
          )}
          {breakdown.discount > 0 && (
            <Row label="Discount" value={`−${formatMoney(breakdown.discount)}`} />
          )}
          <div className="mt-2 flex items-baseline justify-between border-t border-line pt-2">
            <span className="font-medium">Job total</span>
            <span className="font-display text-2xl text-amber tabular-nums">
              {formatMoney(breakdown.total)}
            </span>
          </div>
          {breakdown.flightMinutesHint != null && (
            <p className="text-xs text-cream/50">
              Rough mapping flight time: ~{breakdown.flightMinutesHint} min (hint only)
            </p>
          )}
          {!settings.homeAddress && (
            <p className="text-xs text-cream/50">
              Tip: set home base in Settings for drive pricing.
            </p>
          )}
        </section>
      </div>

      <footer className="grid grid-cols-2 gap-2 border-t border-line p-4">
        <button type="button" className="btn-secondary" onClick={onSaveQuote}>
          Save quote
        </button>
        <button type="button" className="btn-primary" onClick={onPrint}>
          Print / PDF
        </button>
      </footer>
    </aside>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 tabular-nums">
      <span className="text-cream/60">{label}</span>
      <span>{value}</span>
    </div>
  )
}
