import { useState } from 'react'
import { buildSnapshot } from '../lib/snapshot'
import { createSigningLink, shareBackendReady } from '../lib/shareStore'
import type { AppSettings, JobLayer, QuoteBreakdown } from '../types'

interface ShareSheetProps {
  open: boolean
  onClose: () => void
  settings: AppSettings
  clientName: string
  jobAddress: string
  notes: string
  layers: JobLayer[]
  breakdown: QuoteBreakdown
  recurringEnabled: boolean
  onPrint: () => void
}

export function ShareSheet({
  open,
  onClose,
  settings,
  clientName,
  jobAddress,
  notes,
  layers,
  breakdown,
  recurringEnabled,
  onPrint,
}: ShareSheetProps) {
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  if (!open) return null

  const createLink = async () => {
    setBusy(true)
    setError('')
    setCopied(false)
    try {
      if (!clientName.trim() && !jobAddress.trim() && breakdown.lineItems.length === 0) {
        setError('Add a client, address, or services before sharing.')
        return
      }
      const snapshot = buildSnapshot({
        settings,
        clientName,
        jobAddress,
        notes,
        layers,
        breakdown,
        recurringEnabled,
      })
      const result = await createSigningLink(snapshot, 'itemized')
      setUrl(result.url)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create link')
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    const link = url || (await createAndGet())
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Could not copy — select the link and copy manually.')
    }
  }

  const createAndGet = async () => {
    setBusy(true)
    try {
      const snapshot = buildSnapshot({
        settings,
        clientName,
        jobAddress,
        notes,
        layers,
        breakdown,
        recurringEnabled,
      })
      const result = await createSigningLink(snapshot, 'itemized')
      setUrl(result.url)
      return result.url
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create link')
      return ''
    } finally {
      setBusy(false)
    }
  }

  const shareEmail = async () => {
    const link = url || (await createAndGet())
    if (!link) return
    const company = settings.profile.companyName || 'our drone team'
    const subject = encodeURIComponent(
      `Quote for approval — ${clientName || jobAddress || 'drone job'}`,
    )
    const body = encodeURIComponent(
      [
        `Hi${clientName ? ` ${clientName}` : ''},`,
        '',
        `Please review and sign this drone services quote from ${company}:`,
        link,
        '',
        breakdown.discount > 0
          ? `Price: $${Math.round(breakdown.preDiscountTotal).toLocaleString()} − ${breakdown.discountPercent}% discount = $${Math.round(breakdown.total).toLocaleString()}`
          : `Total: $${Math.round(breakdown.total).toLocaleString()}`,
        '',
        'You can approve it right from your phone — no account needed.',
      ].join('\n'),
    )
    window.location.href = `mailto:${''}?subject=${subject}&body=${body}`
  }

  const shareText = async () => {
    const link = url || (await createAndGet())
    if (!link) return
    const body = encodeURIComponent(
      `Please review & sign this drone quote ($${Math.round(breakdown.total).toLocaleString()}): ${link}`,
    )
    window.location.href = `sms:?&body=${body}`
  }

  const nativeShare = async () => {
    const link = url || (await createAndGet())
    if (!link) return
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Drone services quote',
          text: `Please review and sign this quote ($${Math.round(breakdown.total).toLocaleString()})`,
          url: link,
        })
        return
      } catch {
        // user cancelled or unsupported — fall through
      }
    }
    await copy()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-3 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-xl border border-line bg-panel shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <h2 className="text-lg font-bold">Share quote</h2>
            <p className="text-xs text-cream/55">
              Client opens a link, reviews, and e-signs to approve
            </p>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="space-y-3 p-4">
          {!shareBackendReady() && (
            <p className="rounded-md border border-amber/30 bg-amber/10 px-3 py-2 text-xs text-cream/80">
              Cloud e-sign storage isn’t configured yet — links still work (quote packed into
              the URL). Add Supabase for short permanent links and signed status tracking.
            </p>
          )}

          <button
            type="button"
            className="btn-primary w-full"
            disabled={busy}
            onClick={() => void createLink()}
          >
            {busy ? 'Creating…' : url ? 'Refresh signing link' : 'Create signing link'}
          </button>

          {url && (
            <div className="rounded-md border border-line bg-ink/40 p-2">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-cream/45">
                Signing link
              </p>
              <p className="break-all text-xs text-amber">{url}</p>
            </div>
          )}

          {error && <p className="text-xs text-warn">{error}</p>}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={() => void copy()}
            >
              {copied ? 'Copied!' : 'Copy link'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={() => void shareEmail()}
            >
              Email
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={() => void shareText()}
            >
              Text message
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={() => void nativeShare()}
            >
              Share…
            </button>
          </div>

          <button
            type="button"
            className="btn-ghost w-full border border-line"
            onClick={() => {
              onClose()
              onPrint()
            }}
          >
            Print / PDF
          </button>
        </div>
      </div>
    </div>
  )
}
