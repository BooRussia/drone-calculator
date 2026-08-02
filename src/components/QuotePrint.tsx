import { formatAcres, formatSqft } from '../lib/geo'
import { formatMoney } from '../lib/pricing'
import { recurrenceLabel } from '../lib/recurrence'
import type {
  CompanyProfile,
  DriveInfo,
  JobLayer,
  QuoteBreakdown,
} from '../types'

interface QuotePrintProps {
  clientName: string
  jobAddress: string
  notes: string
  layers: JobLayer[]
  drive: DriveInfo
  breakdown: QuoteBreakdown
  rushEnabled: boolean
  recurringEnabled: boolean
  homeAddress: string
  profile: CompanyProfile
}

export function QuotePrint({
  clientName,
  jobAddress,
  notes,
  layers,
  drive,
  breakdown,
  rushEnabled,
  recurringEnabled,
  homeAddress,
  profile,
}: QuotePrintProps) {
  return (
    <div id="quote-print" className="hidden print:block">
      <div className="mx-auto max-w-2xl p-8 text-black">
        <header className="mb-6 flex items-start justify-between gap-4 border-b border-black/20 pb-4">
          <div className="flex items-start gap-3">
            {profile.logoDataUrl && (
              <img
                src={profile.logoDataUrl}
                alt=""
                className="h-16 w-16 object-contain"
              />
            )}
            <div>
              <p className="text-xl font-bold">
                {profile.companyName || 'Drone services quote'}
              </p>
              <div className="mt-1 space-y-0.5 text-xs text-black/60">
                {profile.address && <p>{profile.address}</p>}
                {profile.phone && <p>{profile.phone}</p>}
                {profile.email && <p>{profile.email}</p>}
                {profile.website && <p>{profile.website}</p>}
              </div>
            </div>
          </div>
          <div className="text-right text-xs text-black/50">
            <p className="font-bold uppercase tracking-wide text-black/40">
              {recurringEnabled ? 'Recurring quote' : 'Quote'}
            </p>
            <p>{new Date().toLocaleString()}</p>
          </div>
        </header>

        <section className="mb-4">
          <p className="text-xs font-bold uppercase tracking-wide text-black/45">Prepared for</p>
          <h1 className="text-2xl font-bold">{clientName || 'Client'}</h1>
          <p className="text-sm">{jobAddress || 'Address TBD'}</p>
        </section>

        <section className="mb-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-black/45">
            Areas
          </p>
          <ul className="space-y-1 text-sm">
            {layers.map((layer) => (
              <li key={layer.id} className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ background: layer.color }}
                />
                <span className="font-bold">{layer.name}</span>
                <span className="text-black/55">
                  {formatSqft(layer.area.sqft)} sqft · {formatAcres(layer.area.acres)} acres
                </span>
              </li>
            ))}
            {layers.length === 0 && <li className="text-black/50">No areas drawn</li>}
          </ul>
        </section>

        <section className="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-black/50">Drive (round trip)</p>
            <p>
              {drive.roundTripMiles.toFixed(1)} mi · {Math.round(drive.roundTripMinutes)} min
            </p>
          </div>
          {homeAddress && (
            <div>
              <p className="text-black/50">From</p>
              <p>{homeAddress}</p>
            </div>
          )}
        </section>

        <table className="mb-4 w-full text-sm">
          <thead>
            <tr className="border-b border-black/20 text-left">
              <th className="py-2 font-bold">Area</th>
              <th className="py-2 font-bold">Service</th>
              <th className="py-2 font-bold">Schedule</th>
              <th className="py-2 font-bold">Detail</th>
              <th className="py-2 text-right font-bold">Per visit</th>
            </tr>
          </thead>
          <tbody>
            {breakdown.lineItems.map((li) => (
              <tr key={li.id} className="border-b border-black/10">
                <td className="py-2 align-top">{li.layerName}</td>
                <td className="py-2 align-top font-bold">{li.name}</td>
                <td className="py-2 align-top text-black/70">
                  {recurrenceLabel(li.recurrence)}
                  {li.recurrence !== 'once' && (
                    <span className="block text-xs text-black/45">
                      ~{li.visitsPerYear}/yr · {formatMoney(li.annualAmount)}/yr
                    </span>
                  )}
                </td>
                <td className="py-2 align-top text-black/60">{li.detail}</td>
                <td className="py-2 align-top text-right tabular-nums">
                  {formatMoney(li.amount)}
                </td>
              </tr>
            ))}
            <tr className="border-b border-black/10">
              <td className="py-2" colSpan={3}>
                Drive
              </td>
              <td className="py-2 text-black/60">
                {drive.roundTripMiles.toFixed(1)} mi round trip
              </td>
              <td className="py-2 text-right tabular-nums">
                {formatMoney(breakdown.driveFee)}
              </td>
            </tr>
            {rushEnabled && breakdown.rushFee > 0 && (
              <tr className="border-b border-black/10">
                <td className="py-2" colSpan={3}>
                  Rush
                </td>
                <td className="py-2 text-black/60">Priority surcharge</td>
                <td className="py-2 text-right tabular-nums">
                  {formatMoney(breakdown.rushFee)}
                </td>
              </tr>
            )}
            {breakdown.discount > 0 && (
              <>
                <tr className="border-b border-black/10">
                  <td className="py-2 font-bold" colSpan={4}>
                    Price before discount
                  </td>
                  <td className="py-2 text-right font-bold tabular-nums">
                    {formatMoney(breakdown.preDiscountTotal)}
                  </td>
                </tr>
                <tr className="border-b border-black/10">
                  <td className="py-2" colSpan={3}>
                    Discount
                  </td>
                  <td className="py-2 text-black/60">
                    {breakdown.discountPercent}% off
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    −{formatMoney(breakdown.discount)}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>

        <div className="flex items-baseline justify-between border-t border-black pt-3">
          <span className="text-lg font-bold">
            {breakdown.hasRecurring ? 'First visit total' : 'Total'}
          </span>
          <span className="text-3xl font-bold tabular-nums">
            {formatMoney(breakdown.total)}
          </span>
        </div>
        {breakdown.discount > 0 && (
          <p className="mt-1 text-right text-sm text-black/55">
            Saved {formatMoney(breakdown.discount)} ({breakdown.discountPercent}% off{' '}
            {formatMoney(breakdown.preDiscountTotal)})
          </p>
        )}

        {breakdown.hasRecurring && (
          <div className="mt-4 rounded border border-black/15 p-3 text-sm">
            <p className="font-bold">Estimated annual</p>
            <div className="mt-1 flex justify-between">
              <span className="text-black/60">Services</span>
              <span className="tabular-nums">{formatMoney(breakdown.annualServices)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-black/60">Drive (bundled estimate)</span>
              <span className="tabular-nums">{formatMoney(breakdown.annualDrive)}</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-black/10 pt-1 font-bold">
              <span>Annual total</span>
              <span className="tabular-nums">{formatMoney(breakdown.annualTotal)}</span>
            </div>
          </div>
        )}

        {notes && (
          <section className="mt-6 text-sm">
            <p className="font-bold">Notes</p>
            <p className="whitespace-pre-wrap text-black/70">{notes}</p>
          </section>
        )}

        <p className="mt-8 text-xs text-black/40">
          Estimate only. Final price may change with airspace, weather, access, or scope.
          Recurring annual totals assume listed cadences and bundled drive trips at the densest schedule.
        </p>
      </div>
    </div>
  )
}
