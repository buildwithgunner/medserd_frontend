import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, getToken, unwrapList } from '../../services/api.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { swal } from '../../utils/swal.js'
import AdminDispatchMap from '../../components/AdminDispatchMap.jsx'

import AdminSidebar from './AdminSidebar.jsx'
import RejectProfessionalModal from './RejectProfessionalModal.jsx'
import ViewProfessionalModal from './ViewProfessionalModal.jsx'
import EditServiceModal from './EditServiceModal.jsx'
import OverviewTab from './OverviewTab.jsx'
import ProfessionalsTab from './ProfessionalsTab.jsx'
import BookingsTab from './BookingsTab.jsx'
import PatientsTab from './PatientsTab.jsx'
import ServicesTab from './ServicesTab.jsx'
import RevenueTab from './RevenueTab.jsx'
import AdminKycReviewTab from './AdminKycReviewTab.jsx'

export default function AdminDashboard({ currentUser: propUser, onSectionChange }) {
  const { user: authUser, logout } = useAuth()
  const navigate = useNavigate()
  const user = propUser || authUser

  const [tab, setTab] = useState(() => {
    return sessionStorage.getItem('admin_active_tab') || 'overview'
  })
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [stats, setStats] = useState(null)
  const [professionals, setProfessionals] = useState([])
  const [bookings, setBookings] = useState([])
  const [patients, setPatients] = useState([])
  const [services, setServices] = useState([])
  const [serviceAreas, setServiceAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [rejectModalProf, setRejectModalProf] = useState(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [processingAction, setProcessingAction] = useState(false)
  const [profFilter, setProfFilter] = useState(() => {
    return sessionStorage.getItem('admin_prof_filter') || 'all'
  })

  const [viewProf, setViewProf] = useState(null)
  const [loadingView, setLoadingView] = useState(false)

  const [editingService, setEditingService] = useState(null)
  const [formData, setFormData] = useState({ base_price: '', duration_minutes: '' })
  const [saving, setSaving] = useState(false)

  const token = getToken()

  useEffect(() => {
    sessionStorage.setItem('admin_active_tab', tab)
  }, [tab])

  useEffect(() => {
    sessionStorage.setItem('admin_prof_filter', profFilter)
  }, [profFilter])

  const isTrue = (val) =>
    val === true || val === 1 || val === '1' || val === 'true'

  const getStatus = (p) => {
    if (
      isTrue(p.is_suspended) ||
      p.is_available === false ||
      p.is_available === 0 ||
      p.is_available === '0'
    ) {
      return 'suspended'
    }
    if (!isTrue(p.is_approved)) {
      return 'pending'
    }
    return 'approved'
  }

  const loadAdminData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [statsRes, profsRes, bookingsRes, patientsRes, servicesRes, areasRes] =
        await Promise.all([
          api.admin.stats().catch(() => ({ data: null })),
          api.admin.professionals().catch(() => ({ data: [] })),
          api.admin.bookings().catch(() => ({ data: [] })),
          api.admin.patients().catch(() => ({ data: [] })),
          api.admin.services().catch(() => ({ data: [] })),
          api.admin.serviceAreas().catch(() => ({ data: [] })),
        ])

      setStats(statsRes?.data || null)

      setProfessionals(unwrapList(profsRes))
      setBookings(unwrapList(bookingsRes))
      setPatients(unwrapList(patientsRes))
      setServices(unwrapList(servicesRes))
      setServiceAreas(unwrapList(areasRes))
    } catch (e) {
      setError(e.message || 'Unable to load admin portal data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAdminData()
  }, [loadAdminData])

  const handleApprove = async (id) => {
    const confirmed = await swal.confirm(
      'Approve this clinician?',
      'They will be able to receive home-visit requests.'
    )
    if (!confirmed) return

    setProcessingAction(true)
    try {
      await api.admin.approveProfessional(id)
      await swal.success('Approved!', 'Clinician credentials have been verified.')
      await loadAdminData()
    } catch (e) {
      await swal.error('Approval failed', e.message || 'Something went wrong.')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleReject = async (e) => {
    e.preventDefault()
    if (!rejectModalProf) return

    setProcessingAction(true)
    try {
      await api.admin.rejectProfessional(rejectModalProf.id, {
        rejection_reason: rejectionReason,
      })
      setRejectModalProf(null)
      setRejectionReason('')
      await swal.success('Rejected', 'The application has been rejected.')
      await loadAdminData()
    } catch (e) {
      await swal.error('Rejection failed', e.message || 'Something went wrong.')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleSuspend = async (id) => {
    const confirmed = await swal.confirm(
      'Suspend this professional?',
      'They will no longer appear in the public directory or receive new bookings.'
    )
    if (!confirmed) return

    setProcessingAction(true)
    try {
      await api.admin.suspendProfessional(id)
      await swal.success('Suspended', 'The professional has been suspended.')
      await loadAdminData()
    } catch (e) {
      await swal.error('Suspension failed', e.message || 'Something went wrong.')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleReactivate = async (id) => {
    const confirmed = await swal.confirm(
      'Reactivate this professional?',
      'They will become available for bookings again.'
    )
    if (!confirmed) return

    setProcessingAction(true)
    try {
      await api.admin.reactivateProfessional(id)
      await swal.success('Reactivated!', 'The professional is active again.')
      await loadAdminData()
    } catch (e) {
      await swal.error('Reactivation failed', e.message || 'Something went wrong.')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleViewProfessional = async (id) => {
    setLoadingView(true)
    setViewProf(null)
    try {
      const res = await api.admin.showProfessional(id)
      setViewProf(res?.data || res)
    } catch (e) {
      const fromList = professionals.find((x) => x.id === id)
      if (fromList) setViewProf(fromList)
      else await swal.error('Could not load profile', e.message || 'Try again.')
    } finally {
      setLoadingView(false)
    }
  }

  const handleDeleteProfessional = async (p) => {
    const confirmed = await swal.confirm(
      `Delete ${p.name}?`,
      'This removes their clinician profile from the directory. This cannot be undone.'
    )
    if (!confirmed) return

    setProcessingAction(true)
    try {
      await api.admin.deleteProfessional(p.id)
      await swal.success('Deleted', 'Clinician profile removed.')
      setViewProf(null)
      await loadAdminData()
    } catch (e) {
      await swal.error('Delete failed', e.message || 'Something went wrong.')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleOpenEdit = (service) => {
    setEditingService(service)
    setFormData({
      base_price: service.base_price ?? 15000,
      duration_minutes: service.duration_minutes ?? service.duration ?? 60,
    })
  }

  const handleSaveService = async (e) => {
    e.preventDefault()
    if (!editingService) return

    setSaving(true)
    try {
      await api.admin.updateService(editingService.id, {
        base_price: parseFloat(formData.base_price),
        duration_minutes: parseInt(formData.duration_minutes, 10),
      })

      setServices((prev) =>
        prev.map((s) =>
          s.id === editingService.id
            ? {
                ...s,
                base_price: parseFloat(formData.base_price),
                duration_minutes: parseInt(formData.duration_minutes, 10),
              }
            : s
        )
      )

      setEditingService(null)
      await swal.success('Updated!', 'Service pricing has been saved.')
    } catch (err) {
      await swal.error(
        'Update failed',
        err.message || 'Failed to update service pricing.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleSaveServiceArea = async (payload, zoneId) => {
    try {
      if (zoneId) {
        if (!api.admin.updateServiceArea) {
          throw new Error('Service area update endpoint is not wired in api.js yet.')
        }
        await api.admin.updateServiceArea(zoneId, payload)
      } else {
        if (!api.admin.createServiceArea) {
          throw new Error('Service area create endpoint is not wired in api.js yet.')
        }
        await api.admin.createServiceArea(payload)
      }
      await swal.success('Saved!', 'Coverage zone has been updated.')
      await loadAdminData()
    } catch (err) {
      await swal.error('Save failed', err?.message || 'Unable to save coverage zone.')
      throw err
    }
  }

  const handleDeleteServiceArea = async (zone) => {
    if (!api.admin.deleteServiceArea) {
      await swal.error(
        'Not available',
        'Service area delete endpoint is not wired in api.js yet.'
      )
      return
    }

    const confirmed = await swal.confirm(
      `Remove ${zone.name}?`,
      'This removes the coverage zone from active dispatch hubs.'
    )
    if (!confirmed) return

    try {
      await api.admin.deleteServiceArea(zone.id)
      await swal.success('Removed', 'Coverage zone has been deleted.')
      await loadAdminData()
    } catch (err) {
      await swal.error(
        'Delete failed',
        err?.message || 'Unable to remove coverage zone.'
      )
    }
  }

  const handleNavigateHome = () => {
    if (onSectionChange) onSectionChange('landing')
    else navigate('/')
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const pendingApprovals = professionals.filter((p) => getStatus(p) === 'pending')
  const pendingKycCount = professionals.filter(
    (p) => p.verification_status === 'pending_review'
  ).length

  const filteredProfessionals = professionals.filter((p) => {
    const status = getStatus(p)
    if (profFilter === 'pending') return status === 'pending'
    if (profFilter === 'approved') return status === 'approved'
    if (profFilter === 'suspended') return status === 'suspended'
    return true
  })

  const navItems = [
    { id: 'overview', label: '📊 Admin Overview' },
    {
      id: 'professionals',
      label: `🩺 Clinicians${
        pendingApprovals.length > 0 ? ` (${pendingApprovals.length})` : ''
      }`,
    },
    {
      id: 'kyc',
      label: '🛡️ KYC Accreditation',
      badge: pendingKycCount > 0 ? pendingKycCount : null,
    },
    { id: 'dispatch', label: '🗺️ Dispatch & Zones' },
    { id: 'bookings', label: '📋 All Home Visits' },
    { id: 'patients', label: '👥 Patients Directory' },
    { id: 'services', label: '🏥 Services & Zones' },
    { id: 'revenue', label: '💰 Revenue' },
  ]

  const secondaryButton =
    'inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60'

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 lg:flex">
      <RejectProfessionalModal
        professional={rejectModalProf}
        rejectionReason={rejectionReason}
        setRejectionReason={setRejectionReason}
        onSubmit={handleReject}
        onClose={() => {
          setRejectModalProf(null)
          setRejectionReason('')
        }}
        processingAction={processingAction}
        secondaryButton={secondaryButton}
      />

      <ViewProfessionalModal
        professional={viewProf}
        loading={loadingView}
        onClose={() => setViewProf(null)}
        onDelete={handleDeleteProfessional}
        onKycUpdated={loadAdminData}
        processingAction={processingAction}
        secondaryButton={secondaryButton}
      />

      <EditServiceModal
        service={editingService}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleSaveService}
        onClose={() => setEditingService(null)}
        saving={saving}
      />

      <AdminSidebar
        user={user}
        tab={tab}
        setTab={setTab}
        navItems={navItems}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onNavigateHome={handleNavigateHome}
        onLogout={handleLogout}
      />

      <main className="min-w-0 flex-1 bg-gradient-to-br from-slate-50 via-white to-slate-50 p-4 sm:p-6 lg:ml-64 lg:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {loading && (
            <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-slate-500">
              <div className="h-11 w-11 animate-spin rounded-full border-[3px] border-emerald-100 border-t-emerald-600" />
              <p className="text-sm font-semibold text-slate-600">
                Loading platform administration…
              </p>
            </div>
          )}

          {error && !loading && (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-red-100 bg-red-50/80 p-5 text-sm text-red-700 shadow-sm">
              <span>⚠️ {error}</span>
              <button className={secondaryButton} onClick={loadAdminData}>
                Retry
              </button>
            </div>
          )}

          {!loading && !error && (
            <>
              {tab === 'overview' && (
                <OverviewTab
                  stats={stats}
                  patients={patients}
                  professionals={professionals}
                  pendingApprovals={pendingApprovals}
                  bookings={bookings}
                  serviceAreas={serviceAreas}
                  setTab={setTab}
                />
              )}

              {tab === 'professionals' && (
                <ProfessionalsTab
                  filteredProfessionals={filteredProfessionals}
                  pendingApprovals={pendingApprovals}
                  profFilter={profFilter}
                  setProfFilter={setProfFilter}
                  getStatus={getStatus}
                  onView={handleViewProfessional}
                  onApprove={handleApprove}
                  onReject={setRejectModalProf}
                  onSuspend={handleSuspend}
                  onReactivate={handleReactivate}
                  onDelete={handleDeleteProfessional}
                  onKycUpdated={loadAdminData}
                  processingAction={processingAction}
                />
              )}

              {tab === 'kyc' && (
                <AdminKycReviewTab
                  token={token}
                  onReviewed={loadAdminData}
                />
              )}

              {tab === 'dispatch' && (
                <AdminDispatchMap
                  professionals={professionals}
                  bookings={bookings}
                  serviceAreas={serviceAreas}
                />
              )}

              {tab === 'bookings' && <BookingsTab bookings={bookings} />}

              {tab === 'patients' && <PatientsTab patients={patients} />}

              {tab === 'services' && (
                <ServicesTab
                  services={services}
                  serviceAreas={serviceAreas}
                  onEditService={handleOpenEdit}
                  onSaveServiceArea={handleSaveServiceArea}
                  onDeleteServiceArea={handleDeleteServiceArea}
                />
              )}

              {tab === 'revenue' && (
                <RevenueTab bookings={bookings} stats={stats} />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}