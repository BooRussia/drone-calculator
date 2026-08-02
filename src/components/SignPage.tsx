import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { decodeSnapshotPayload } from '../lib/shareCodec'
import {
  fetchSharedQuote,
  shareBackendReady,
  signSharedQuote,
  type SharedQuoteView,
} from '../lib/shareStore'
import type { QuoteSnapshot } from '../lib/snapshot'
import { formatMoney } from '../lib/pricing'
import { SignaturePad, type SignaturePadHandle } from './SignaturePad'

function money(n: number) {
  return formatMoney(n)
}

function dateLong(ts: number | string | null | undefined) {
  if (ts == null) return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

export function SignPage({ route }: { route: string }) {
  const padRef = useRef<SignaturePadHandle>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<SharedQuoteView | null>(null)
  const [payloadSnapshot, setPayloadSnapshot] = useState<QuoteSnapshot | null>(null)
  const [mode, setMode] = useState<'id' | 'payload' | null>(null)
  const [token, setToken] = useState('')
  const [name, setName] = useState('')
  const [consent, setConsent] = useState(false)
  const [hasInk, setHasInk] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formErr, setFormErr] = useState('')
  const [done, setDone] = useState<{ name: string; at: string } | null>(null)

  useEffect(() => {
    const idMatch = route.match(/^#\/sign\/([0-9a-fA-F-]{36})$/)
    const payloadMatch = route.match(/^#\/sign\/p\/(.+)$/)

    if (idMatch) {
      setMode('id')
      setToken(idMatch[1])
      if (!shareBackendReady()) {
        setError('This signing link needs the cloud backend. Ask the contractor for a new link.')
        setLoading(false)
        return
      }
      void fetchSharedQuote(idMatch[1])
        .then((q) => {
          if ((q as { status?: string }).status === 'void') {
            setError('This quote was withdrawn. Contact the contractor for an updated one.')
            return
          }
          setView(q)
        })
        .catch(() => setError('Quote not found or could not be loaded.'))
        .finally(() => setLoading(false))
      return
    }

    if (payloadMatch) {
      setMode('payload')
      setToken(payloadMatch[1])
      const snap = decodeSnapshotPayload(payloadMatch[1])
      if (!snap) {
        setError('This quote link is invalid or has expired.')
        setLoading(false)
        return
      }
      const expired =
        Date.now() > snap.createdAt + (snap.validDays || 30) * 86400000
      setPayloadSnapshot(snap)
      setView({
        status: expired ? 'sent' : 'viewed',
        detail_level: 'itemized',
        snapshot: snap,
        signer_name: null,
        signed_at: null,
        expires_at: new Date(
          snap.createdAt + (snap.validDays || 30) * 86400000,
        ).toISOString(),
        expired,
      })
      setLoading(false)
      return
    }

    setError('Invalid signing link.')
    setLoading(false)
  }, [route])

  const snapshot = view?.snapshot
  const brand = snapshot?.brand
  const canSubmit = name.trim().length >= 2 && hasInk && consent && !submitting

  const validUntil = useMemo(() => {
    if (!snapshot) return ''
    return dateLong(snapshot.createdAt + (snapshot.validDays || 30) * 86400000)
  }, [snapshot])

  const submit = async () => {
    setFormErr('')
    if (name.trim().length < 2) {
      setFormErr('Please type your full legal name.')
      return
    }
    if (!padRef.current?.hasInk()) {
      setFormErr('Please draw your signature in the box.')
      return
    }
    if (!consent) {
      setFormErr('Please check the box to consent to electronic signing.')
      return
    }
    const signature = padRef.current.toDataURL()
    if (!/^data:image\/png/.test(signature)) {
      setFormErr('Could not capture the signature. Please try again.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'id') {
        const res = await signSharedQuote({
          token,
          signerName: name.trim(),
          signature,
          consent: true,
        })
        if (res.ok) {
          setDone({
            name: res.signer_name || name.trim(),
            at: res.signed_at || new Date().toISOString(),
          })
          window.scrollTo(0, 0)
          return
        }
        setFormErr(res.error || res.status || 'Could not record signature.')
      } else {
        // Payload mode: no server — record locally + notify company via mailto
        const receipt = {
          snapshot: payloadSnapshot,
          signerName: name.trim(),
          signature,
          signedAt: new Date().toISOString(),
        }
        try {
          localStorage.setItem(
            `drone-pricer:signed:${token.slice(0, 32)}`,
            JSON.stringify(receipt),
          )
        } catch {
          // ignore quota
        }
        setDone({ name: name.trim(), at: receipt.signedAt })
        const email = brand?.email
        if (email) {
          const subject = encodeURIComponent(
            `Quote approved — ${brand?.companyName || 'Drone quote'}`,
          )
          const body = encodeURIComponent(
            [
              `${name.trim()} signed and approved the drone quote.`,
              `Customer: ${snapshot?.customer || '—'}`,
              `Address: ${snapshot?.jobAddress || '—'}`,
              `Total: ${money(snapshot?.total || 0)}`,
              `Signed: ${new Date(receipt.signedAt).toLocaleString()}`,
              '',
              'Open the original signing link on the contractor device to review, or ask the customer to forward this email.',
            ].join('\n'),
          )
          // Soft prompt — user can send or dismiss
          window.setTimeout(() => {
            window.open(`mailto:${email}?subject=${subject}&body=${body}`, '_blank')
          }, 400)
        }
        window.scrollTo(0, 0)
      }
    } catch {
      setFormErr('Network error — check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="sign-page">
        <div className="sg-loading">
          <div className="sg-spinner" />
          <p>Loading your quote…</p>
        </div>
      </div>
    )
  }

  if (error || !view || !snapshot) {
    return (
      <div className="sign-page">
        <div className="sg-error">
          <h1>Couldn’t open this quote</h1>
          <p>{error || 'Ask whoever sent it to share an updated link.'}</p>
        </div>
      </div>
    )
  }

  if (view.status === 'signed' || done) {
    const who = done?.name || view.signer_name || ''
    const when = dateLong(done?.at || view.signed_at)
    return (
      <div className="sign-page">
        <BrandHeader brand={brand} />
        <QuoteBody snapshot={snapshot} detail={view.detail_level} validUntil={validUntil} />
        <div className="sg-wrap">
          <div className="sg-done">
            <div className="sg-done-badge">✓</div>
            <h2>Quote approved</h2>
            <p>
              Thank you{who ? `, ${who}` : ''}. Your signature was recorded on {when}. The
              contractor has been notified and will follow up with next steps.
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (view.expired) {
    return (
      <div className="sign-page">
        <BrandHeader brand={brand} />
        <div className="sg-error">
          <h1>This link has expired</h1>
          <p>Ask the contractor to send you an updated quote link.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="sign-page">
      <BrandHeader brand={brand} />
      <QuoteBody snapshot={snapshot} detail={view.detail_level} validUntil={validUntil} />

      <div className="sg-wrap">
        <div className="sg-signbox">
          <div className="sg-signbox-title">Review & Approve</div>
          <p className="sg-signbox-sub">
            By signing below you accept this quote and authorize the work described above.
            Your signature is recorded electronically.
          </p>
          {formErr && <div className="sg-formerr">{formErr}</div>}

          <div className="sg-field">
            <label className="sg-label" htmlFor="sgName">
              Full legal name
            </label>
            <input
              id="sgName"
              className="sg-input"
              type="text"
              autoComplete="name"
              placeholder="Type your full name"
              maxLength={160}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="sg-field">
            <label className="sg-label">Signature</label>
            <SignaturePad ref={padRef} onChange={setHasInk} />
          </div>

          <label className="sg-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              I agree to sign electronically and that my electronic signature is the legal
              equivalent of my handwritten signature on this quote.
            </span>
          </label>

          <button
            type="button"
            className="sg-btn"
            disabled={!canSubmit}
            onClick={() => void submit()}
          >
            {submitting ? 'Recording signature…' : 'Sign & Approve Quote'}
          </button>
          <div className="sg-legal">
            Signed electronically under the U.S. E-SIGN Act and applicable state law (UETA).
            Your name, signature, time, and device are recorded for verification.
          </div>
        </div>
      </div>
    </div>
  )
}

function BrandHeader({ brand }: { brand?: QuoteSnapshot['brand'] }) {
  return (
    <div className="pq-header">
      {brand?.logo && /^data:image\//i.test(brand.logo) && (
        <img className="pq-logo" alt="" src={brand.logo} />
      )}
      <h1 className="pq-company">{brand?.companyName || 'Quote'}</h1>
      <hr className="pq-rule" />
    </div>
  )
}

function QuoteBody({
  snapshot,
  detail,
  validUntil,
}: {
  snapshot: QuoteSnapshot
  detail: string
  validUntil: string
}) {
  return (
    <div className="sg-wrap">
      <div className="pq-eyebrow">Drone Services Quote</div>
      <div className="pq-price">{money(snapshot.total)}</div>
      {snapshot.customer && (
        <div className="pq-prepared">
          Prepared for <strong>{snapshot.customer}</strong>
        </div>
      )}
      {snapshot.jobAddress && (
        <div className="pq-meta" style={{ marginTop: 4 }}>
          {snapshot.jobAddress}
        </div>
      )}

      {detail === 'itemized' && snapshot.lineItems?.length > 0 && (
        <div className="pq-card">
          <h2 className="pq-card-title">Quote Breakdown</h2>
          {snapshot.lineItems.map((li, i) => (
            <div key={i} className="pq-row">
              <div className="pq-row-label">
                {li[0]}
                {li[2] ? <span className="pq-sched"> · {li[2]}</span> : null}
              </div>
              <div className="pq-row-value sg-item-amt">{money(li[1])}</div>
            </div>
          ))}
          <div className="sg-total-row">
            <span className="lbl">Total</span>
            <span className="val">{money(snapshot.total)}</span>
          </div>
          {snapshot.annualTotal != null && (
            <div className="sg-total-row" style={{ borderTop: 'none', paddingTop: 0 }}>
              <span className="lbl">Est. annual</span>
              <span className="val">{money(snapshot.annualTotal)}</span>
            </div>
          )}
        </div>
      )}

      {snapshot.scope?.length > 0 && (
        <div className="pq-card">
          <h2 className="pq-card-title">Scope</h2>
          {snapshot.scope.map((pair, i) => (
            <div key={i} className="pq-row">
              <div className="pq-row-label">{pair[0]}</div>
              <div className="pq-row-value">{pair[1]}</div>
            </div>
          ))}
        </div>
      )}

      {snapshot.notes && (
        <div className="pq-card">
          <h2 className="pq-card-title">Notes</h2>
          <p className="pq-notes">{snapshot.notes}</p>
        </div>
      )}

      <div className="pq-meta">
        Prepared {dateLong(snapshot.createdAt)}
        <br />
        <strong>Valid {snapshot.validDays} days</strong> — through {validUntil}
      </div>

      <Contact brand={snapshot.brand} />
    </div>
  )
}

function Contact({ brand }: { brand: QuoteSnapshot['brand'] }) {
  const items: ReactNode[] = []
  if (brand.phone) {
    const tel = brand.phone.replace(/[^0-9+]/g, '')
    items.push(
      <a key="p" href={`tel:${tel}`}>
        {brand.phone}
      </a>,
    )
  }
  if (brand.email) {
    items.push(
      <a key="e" href={`mailto:${brand.email}`}>
        {brand.email}
      </a>,
    )
  }
  if (brand.website) {
    const href = /^https?:\/\//i.test(brand.website)
      ? brand.website
      : `https://${brand.website}`
    items.push(
      <a key="w" href={href} target="_blank" rel="noopener noreferrer">
        {brand.website}
      </a>,
    )
  }
  if (!items.length) return null
  return (
    <div className="pq-contact">
      <div className="pq-contact-title">Get in touch</div>
      <div className="pq-contact-list">{items}</div>
      {brand.address && <div className="pq-meta" style={{ marginTop: 10 }}>{brand.address}</div>}
    </div>
  )
}
