import { useState } from 'react'

const EMPTY_ZONE = {
  name: '',
  city: '',
  state: '',
  latitude: '',
  longitude: '',
  radius_km: '8',
  is_active: true,
}

export default function ServicesTab({
  services = [],
  serviceAreas = [],
  onEditService,
  onSaveServiceArea,
  onDeleteServiceArea,
}) {
  const [editingZone, setEditingZone] = useState(null)
  const [zoneForm, setZoneForm] = useState(EMPTY_ZONE)
  const [savingZone, setSavingZone] = useState(false)
  const [zoneError, setZoneError] = useState('')

  const openNewZone = () => {
    setZoneError('')
    setEditingZone({ id: null })
    setZoneForm(EMPTY_ZONE)
  }

  const openEditZone = (area) => {
    setZoneError('')
    setEditingZone(area)
    setZoneForm({
      name: area.name ?? '',
      city: area.city ?? '',
      state: area.state ?? '',
      latitude: area.latitude ?? area.lat ?? '',
      longitude: area.longitude ?? area.lng ?? '',
      radius_km: area.radius_km ?? area.radius ?? '8',
      is_active: area.is_active === false || area.is_active === 0 ? false : true,
    })
  }

  const closeZoneModal = () => {
    if (savingZone) return
    setEditingZone(null)
    setZoneError('')
  }

  const handleZoneSubmit = async (e) => {
    e.preventDefault()
    if (!zoneForm.name.trim()) {
      setZoneError('Zone name is required.')
      return
    }
    if (!onSaveServiceArea) return

    setSavingZone(true)
    setZoneError('')
    try {
      const payload = {
        name: zoneForm.name.trim(),
        city: zoneForm.city.trim() || null,
        state: zoneForm.state.trim() || null,
        latitude: zoneForm.latitude === '' ? null : Number(zoneForm.latitude),
        longitude: zoneForm.longitude === '' ? null : Number(zoneForm.longitude),
        radius_km: zoneForm.radius_km === '' ? null : Number(zoneForm.radius_km),
        is_active: Boolean(zoneForm.is_active),
      }
      await onSaveServiceArea(payload, editingZone?.id || null)
      setEditingZone(null)
    } catch (err) {
      setZoneError(err?.message || 'Failed to save coverage zone.')
    } finally {
      setSavingZone(false)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
          Catalog &amp; Open Coverage
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Services &amp; Optional Coverage Hubs
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Manage service pricing and optional regional hubs. Bookings and GPS proximity work everywhere by default — no manual zone is required for Keffi or other locations.
        </p>
      </div>

      {/* Services */}
      <div>
        <h2 className="mb-3 text-sm font-bold text-slate-700">Services</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:border-emerald-100 hover:shadow-md"
            >
              <div>
                <h3 className="font-bold text-slate-900">{s.name}</h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {s.description}
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-lg font-extrabold text-emerald-700">
                    ₦{Number(s.base_price ?? 0).toLocaleString()}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    ⏱️ {s.duration_minutes ?? 60} mins
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onEditService(s)}
                className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-600 hover:text-white"
              >
                ✏️ Edit Pricing
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Coverage Zones */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-700">Coverage Zones</h2>
          {onSaveServiceArea && (
            <button
              type="button"
              onClick={openNewZone}
              className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              + Add Coverage Zone
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {serviceAreas.map((a) => {
            const hasCoords =
              Number.isFinite(Number(a.latitude ?? a.lat)) &&
              Number.isFinite(Number(a.longitude ?? a.lng))

            return (
              <div
                key={a.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-slate-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-sm">
                      📍
                    </span>
                    <div>
                      <span className="font-bold text-slate-900">{a.name}</span>
                      {(a.city || a.state) && (
                        <p className="text-xs text-slate-500">
                          {a.city}
                          {a.city && a.state ? ', ' : ''}
                          {a.state}
                        </p>
                      )}
                    </div>
                  </div>

                  {a.is_active === false || a.is_active === 0 ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                      Inactive
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{hasCoords ? 'Map pinned' : 'Text zone only'}</span>
                  {a.radius_km ? <span>{a.radius_km} km radius</span> : null}
                </div>

                {(onSaveServiceArea || onDeleteServiceArea) && (
                  <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5">
                    {onSaveServiceArea && (
                      <button
                        type="button"
                        onClick={() => openEditZone(a)}
                        className="flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        Edit
                      </button>
                    )}
                    {onDeleteServiceArea && (
                      <button
                        type="button"
                        onClick={() => onDeleteServiceArea(a)}
                        className="rounded-lg border border-rose-100 bg-rose-50/60 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Add / Edit Zone Modal */}
      {editingZone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleZoneSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              {editingZone.id ? 'Edit Coverage Zone' : 'Add Coverage Zone'}
            </h3>

            {zoneError && (
              <div className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                {zoneError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Zone Name *
                </label>
                <input
                  type="text"
                  required
                  value={zoneForm.name}
                  onChange={(e) => setZoneForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Wuse II, Maitama, Ikeja"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">City</label>
                  <input
                    type="text"
                    value={zoneForm.city}
                    onChange={(e) => setZoneForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder="Abuja"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">State</label>
                  <input
                    type="text"
                    value={zoneForm.state}
                    onChange={(e) => setZoneForm((f) => ({ ...f, state: e.target.value }))}
                    placeholder="FCT"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={zoneForm.latitude}
                    onChange={(e) =>
                      setZoneForm((f) => ({ ...f, latitude: e.target.value }))
                    }
                    placeholder="9.0579"
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={zoneForm.longitude}
                    onChange={(e) =>
                      setZoneForm((f) => ({ ...f, longitude: e.target.value }))
                    }
                    placeholder="7.4951"
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Radius (km)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={zoneForm.radius_km}
                    onChange={(e) =>
                      setZoneForm((f) => ({ ...f, radius_km: e.target.value }))
                    }
                    placeholder="8"
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-slate-900"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={zoneForm.is_active}
                  onChange={(e) =>
                    setZoneForm((f) => ({ ...f, is_active: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                Active coverage zone
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeZoneModal}
                disabled={savingZone}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingZone}
                className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {savingZone ? 'Saving…' : 'Save Zone'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}