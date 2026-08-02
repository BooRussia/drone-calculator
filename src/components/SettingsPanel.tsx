import { useRef, useState } from 'react'
import { DEFAULT_SERVICES } from '../lib/defaults'
import { geocodeAddress } from '../lib/drive'
import { exportSettingsJson, importSettingsJson } from '../lib/storage'
import type { AppSettings, CompanyProfile, DriveModel, ServiceDef, ServiceUnit } from '../types'

interface SettingsPanelProps {
  open: boolean
  token: string
  settings: AppSettings
  onChange: (s: AppSettings) => void
  onClose: () => void
}

export function SettingsPanel({
  open,
  token,
  settings,
  onChange,
  onClose,
}: SettingsPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const logoRef = useRef<HTMLInputElement>(null)
  const [geoStatus, setGeoStatus] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  if (!open) return null

  const update = (patch: Partial<AppSettings>) => onChange({ ...settings, ...patch })

  const updateProfile = (patch: Partial<CompanyProfile>) => {
    onChange({ ...settings, profile: { ...settings.profile, ...patch } })
  }

  const onLogoFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    if (file.size > 1_500_000) {
      setImportError('Logo must be under 1.5 MB')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      updateProfile({ logoDataUrl: String(reader.result) })
    }
    reader.readAsDataURL(file)
  }

  const updateService = (id: string, patch: Partial<ServiceDef>) => {
    onChange({
      ...settings,
      services: settings.services.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    })
  }

  const resolveHome = async () => {
    if (!settings.homeAddress.trim()) {
      setGeoStatus('Enter a home address first.')
      return
    }
    setGeoStatus('Looking up…')
    try {
      const result = await geocodeAddress(token, settings.homeAddress)
      if (!result) {
        setGeoStatus('Address not found.')
        return
      }
      onChange({
        ...settings,
        homeAddress: result.address,
        homeLng: result.lng,
        homeLat: result.lat,
      })
      setGeoStatus('Home base saved.')
    } catch {
      setGeoStatus('Geocode failed. Check your Mapbox token.')
    }
  }

  const exportJson = () => {
    const blob = new Blob([exportSettingsJson(settings)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'drone-pricer-rates.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const onImportFile = async (file: File) => {
    setImportError(null)
    try {
      const text = await file.text()
      const next = importSettingsJson(text)
      onChange(next)
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Import failed')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/60 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-line bg-panel shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-4 py-4">
          <div>
            <h2 className="text-xl font-bold">Settings</h2>
            <p className="text-xs text-cream/55">Profile, home base, drive rates, rate card</p>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
          <section className="space-y-2">
            <h3 className="field-label">Company profile</h3>
            <p className="text-xs text-cream/50">
              Shows on the printable quote PDF. Ready for a future dashboard brand header too.
            </p>
            <div className="flex items-center gap-3">
              {settings.profile.logoDataUrl ? (
                <img
                  src={settings.profile.logoDataUrl}
                  alt="Company logo"
                  className="h-14 w-14 rounded-md border border-line object-contain bg-ink"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-md border border-dashed border-line text-[10px] text-cream/40">
                  Logo
                </div>
              )}
              <div className="flex flex-1 flex-col gap-1">
                <button
                  type="button"
                  className="btn-secondary py-1.5 text-sm"
                  onClick={() => logoRef.current?.click()}
                >
                  Upload logo
                </button>
                {settings.profile.logoDataUrl && (
                  <button
                    type="button"
                    className="text-xs text-warn hover:underline"
                    onClick={() => updateProfile({ logoDataUrl: null })}
                  >
                    Remove logo
                  </button>
                )}
              </div>
              <input
                ref={logoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onLogoFile(f)
                  e.target.value = ''
                }}
              />
            </div>
            <label className="field-label">Company name</label>
            <input
              className="field"
              value={settings.profile.companyName}
              onChange={(e) => updateProfile({ companyName: e.target.value })}
              placeholder="Your company LLC"
            />
            <label className="field-label">Phone</label>
            <input
              className="field"
              value={settings.profile.phone}
              onChange={(e) => updateProfile({ phone: e.target.value })}
              placeholder="(555) 555-5555"
            />
            <label className="field-label">Email</label>
            <input
              className="field"
              value={settings.profile.email}
              onChange={(e) => updateProfile({ email: e.target.value })}
              placeholder="quotes@yourcompany.com"
            />
            <label className="field-label">Website</label>
            <input
              className="field"
              value={settings.profile.website}
              onChange={(e) => updateProfile({ website: e.target.value })}
              placeholder="https://"
            />
            <label className="field-label">Business address</label>
            <input
              className="field"
              value={settings.profile.address}
              onChange={(e) => updateProfile({ address: e.target.value })}
              placeholder="Street, city, state"
            />
          </section>

          <section className="space-y-2">
            <h3 className="field-label">Home base</h3>
            <input
              className="field"
              value={settings.homeAddress}
              onChange={(e) =>
                update({
                  homeAddress: e.target.value,
                  homeLng: null,
                  homeLat: null,
                })
              }
              placeholder="Your shop / home address"
            />
            <button type="button" className="btn-secondary w-full" onClick={resolveHome}>
              Save & geocode home
            </button>
            {geoStatus && <p className="text-xs text-cream/60">{geoStatus}</p>}
            {settings.homeLng != null && settings.homeLat != null && (
              <p className="text-xs text-cream/45 tabular-nums">
                {settings.homeLat.toFixed(5)}, {settings.homeLng.toFixed(5)}
              </p>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="field-label">Drive pricing</h3>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['per_mile', '$ / mile'],
                  ['per_hour', '$ / hour'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`tool-btn ${settings.driveModel === id ? 'tool-btn-active' : ''}`}
                  onClick={() => update({ driveModel: id as DriveModel })}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="field-label">
              Rate ({settings.driveModel === 'per_mile' ? '$/mile RT billable' : '$/hour'})
            </label>
            <input
              className="field"
              type="number"
              min={0}
              step={0.05}
              value={settings.driveRate}
              onChange={(e) => update({ driveRate: Number(e.target.value) || 0 })}
            />
            <label className="field-label">Free radius (miles, each way)</label>
            <input
              className="field"
              type="number"
              min={0}
              step={1}
              value={settings.freeRadiusMiles}
              onChange={(e) => update({ freeRadiusMiles: Number(e.target.value) || 0 })}
            />
            <label className="field-label">Rush percent</label>
            <input
              className="field"
              type="number"
              min={0}
              step={1}
              value={settings.rushPercent}
              onChange={(e) => update({ rushPercent: Number(e.target.value) || 0 })}
            />
            <label className="field-label">Default discount (%)</label>
            <input
              className="field"
              type="number"
              min={0}
              max={100}
              step={1}
              value={settings.discountPercent}
              onChange={(e) =>
                update({
                  discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                })
              }
            />
            <p className="text-xs text-cream/45">
              Seeds new quotes. You can still change the % on each job.
            </p>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="field-label mb-0">Rate card</h3>
              <button
                type="button"
                className="text-xs text-amber hover:underline"
                onClick={() =>
                  onChange({
                    ...settings,
                    services: structuredClone(DEFAULT_SERVICES),
                  })
                }
              >
                Reset rate defaults
              </button>
            </div>
            {settings.services.map((s) => (
              <ServiceEditor key={s.id} service={s} onChange={(p) => updateService(s.id, p)} />
            ))}
          </section>

          <section className="space-y-2">
            <h3 className="field-label">Import / export</h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-secondary" onClick={exportJson}>
                Export JSON
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => fileRef.current?.click()}
              >
                Import JSON
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void onImportFile(f)
                e.target.value = ''
              }}
            />
            {importError && <p className="text-xs text-warn">{importError}</p>}
          </section>
        </div>
      </div>
    </div>
  )
}

function ServiceEditor({
  service,
  onChange,
}: {
  service: ServiceDef
  onChange: (p: Partial<ServiceDef>) => void
}) {
  return (
    <div className="rounded-md border border-line bg-ink/35 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <input
          className="field py-1.5 text-sm font-medium"
          value={service.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <label className="flex items-center gap-1.5 text-xs text-cream/70 shrink-0">
          <input
            type="checkbox"
            className="accent-amber"
            checked={service.enabled}
            onChange={(e) => onChange({ enabled: e.target.checked })}
          />
          On
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="field-label">Unit</label>
          <select
            className="field"
            value={service.unit}
            onChange={(e) => onChange({ unit: e.target.value as ServiceUnit })}
          >
            <option value="sqft">per sqft</option>
            <option value="acre">per acre</option>
            <option value="flat">flat</option>
            <option value="hour">per hour</option>
          </select>
        </div>
        <div>
          <label className="field-label">Rate</label>
          <input
            className="field"
            type="number"
            min={0}
            step="any"
            value={service.rate}
            onChange={(e) => onChange({ rate: Number(e.target.value) || 0 })}
          />
        </div>
        <div>
          <label className="field-label">Minimum</label>
          <input
            className="field"
            type="number"
            min={0}
            step="any"
            value={service.minimum}
            onChange={(e) => onChange({ minimum: Number(e.target.value) || 0 })}
          />
        </div>
        <div>
          <label className="field-label">Processing</label>
          <input
            className="field"
            type="number"
            min={0}
            step="any"
            value={service.processingFee}
            onChange={(e) => onChange({ processingFee: Number(e.target.value) || 0 })}
          />
        </div>
      </div>
    </div>
  )
}
