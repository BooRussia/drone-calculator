import { formatMoney } from '../lib/pricing'
import type { SavedQuote } from '../types'

interface QuotesDrawerProps {
  open: boolean
  quotes: SavedQuote[]
  onClose: () => void
  onLoad: (q: SavedQuote) => void
  onDelete: (id: string) => void
}

export function QuotesDrawer({ open, quotes, onClose, onLoad, onDelete }: QuotesDrawerProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/60 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-line bg-panel shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-4 py-4">
          <h2 className="font-display text-xl">Saved quotes</h2>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">
          {quotes.length === 0 ? (
            <p className="text-sm text-cream/55">No saved quotes yet.</p>
          ) : (
            <ul className="space-y-2">
              {[...quotes]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((q) => (
                  <li
                    key={q.id}
                    className="rounded-md border border-line bg-ink/35 px-3 py-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{q.clientName || 'Untitled client'}</p>
                        <p className="text-xs text-cream/55 line-clamp-2">
                          {q.jobAddress || 'No address'}
                        </p>
                        <p className="mt-1 text-xs text-cream/45">
                          {new Date(q.createdAt).toLocaleString()}
                          {' · '}
                          <span className="uppercase">{q.status ?? 'draft'}</span>
                          {q.layers?.length
                            ? ` · ${q.layers.length} area${q.layers.length === 1 ? '' : 's'}`
                            : ''}
                          {q.recurringEnabled ? ' · recurring' : ''}
                        </p>
                      </div>
                      <p className="text-amber tabular-nums font-medium">
                        {formatMoney(q.breakdown.total)}
                      </p>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        className="btn-secondary flex-1 py-1.5 text-sm"
                        onClick={() => onLoad(q)}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        className="btn-ghost text-sm text-warn"
                        onClick={() => onDelete(q.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
