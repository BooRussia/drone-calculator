import { formatAcres, formatSqft } from '../lib/geo'
import { formatMoney } from '../lib/pricing'
import type { AreaInfo, DriveInfo, QuoteBreakdown } from '../types'

interface QuotePrintProps {
  clientName: string
  jobAddress: string
  notes: string
  area: AreaInfo
  drive: DriveInfo
  breakdown: QuoteBreakdown
  rushEnabled: boolean
  homeAddress: string
}

export function QuotePrint({
  clientName,
  jobAddress,
  notes,
  area,
  drive,
  breakdown,
  rushEnabled,
  homeAddress,
}: QuotePrintProps) {
  return (
    <div id="quote-print" className="hidden print:block">
      <div className="mx-auto max-w-2xl p-8 text-black">
        <header className="mb-6 border-b border-black/20 pb-4">
          <p className="text-xs uppercase tracking-widest text-black/50">Drone job quote</p>
          <h1 className="text-3xl font-bold">{clientName || 'Client quote'}</h1>
          <p className="mt-1 text-sm">{jobAddress || 'Address TBD'}</p>
          <p className="text-xs text-black/50">{new Date().toLocaleString()}</p>
        </header>

        <section className="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-black/50">Area</p>
            <p>
              {formatSqft(area.sqft)} sqft · {formatAcres(area.acres)} acres
            </p>
          </div>
          <div>
            <p className="text-black/50">Drive (round trip)</p>
            <p>
              {drive.roundTripMiles.toFixed(1)} mi · {Math.round(drive.roundTripMinutes)} min
            </p>
          </div>
          {homeAddress && (
            <div className="col-span-2">
              <p className="text-black/50">From</p>
              <p>{homeAddress}</p>
            </div>
          )}
        </section>

        <table className="mb-4 w-full text-sm">
          <thead>
            <tr className="border-b border-black/20 text-left">
              <th className="py-2 font-semibold">Service</th>
              <th className="py-2 font-semibold">Detail</th>
              <th className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {breakdown.lineItems.map((li) => (
              <tr key={li.serviceId} className="border-b border-black/10">
                <td className="py-2 align-top">{li.name}</td>
                <td className="py-2 align-top text-black/60">{li.detail}</td>
                <td className="py-2 align-top text-right tabular-nums">
                  {formatMoney(li.amount)}
                </td>
              </tr>
            ))}
            <tr className="border-b border-black/10">
              <td className="py-2">Drive</td>
              <td className="py-2 text-black/60">
                {drive.roundTripMiles.toFixed(1)} mi round trip
              </td>
              <td className="py-2 text-right tabular-nums">
                {formatMoney(breakdown.driveFee)}
              </td>
            </tr>
            {rushEnabled && breakdown.rushFee > 0 && (
              <tr className="border-b border-black/10">
                <td className="py-2">Rush</td>
                <td className="py-2 text-black/60">Priority surcharge</td>
                <td className="py-2 text-right tabular-nums">
                  {formatMoney(breakdown.rushFee)}
                </td>
              </tr>
            )}
            {breakdown.discount > 0 && (
              <tr className="border-b border-black/10">
                <td className="py-2">Discount</td>
                <td className="py-2 text-black/60">—</td>
                <td className="py-2 text-right tabular-nums">
                  −{formatMoney(breakdown.discount)}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="flex items-baseline justify-between border-t border-black pt-3">
          <span className="text-lg font-semibold">Total</span>
          <span className="text-3xl font-bold tabular-nums">
            {formatMoney(breakdown.total)}
          </span>
        </div>

        {notes && (
          <section className="mt-6 text-sm">
            <p className="font-semibold">Notes</p>
            <p className="whitespace-pre-wrap text-black/70">{notes}</p>
          </section>
        )}

        <p className="mt-8 text-xs text-black/40">
          Estimate only. Final price may change with airspace, weather, access, or scope.
        </p>
      </div>
    </div>
  )
}
