import { useState } from 'react'
import { API_BASE, getToken } from '../../../services/api.js'
import { resolveStorageUrl } from '../../../utils/location.js'

function resolveAuthToken(propToken) {
  if (propToken) return propToken
  try {
    const helperToken = getToken?.()
    if (helperToken && helperToken !== 'undefined' && helperToken !== 'null') {
      return helperToken
    }
  } catch {
    // ignore storage access errors
  }

  const candidates = [
    localStorage.getItem('cw_token'),
    localStorage.getItem('auth_token'),
    localStorage.getItem('token'),
    sessionStorage.getItem('cw_token'),
    sessionStorage.getItem('auth_token'),
  ]

  return (
    candidates.find((val) => val && val !== 'undefined' && val !== 'null') || ''
  )
}

export default function ProfileTab({
  user,
  profileForm,
  setProfileForm,
  profileErrors,
  saving,
  onSubmit,
  onAvatarUpdated,
  onPasswordUpdated,
  apiBase = API_BASE,
  token,
}) {
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [avatarSuccess, setAvatarSuccess] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPw, setSavingPw] = useState(false)
  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState('')

  const hasPassword = user?.has_password !== false

  const currentAvatarSrc =
    avatarPreview ||
    user?.avatar_full_url ||
    resolveStorageUrl(user?.avatar_url, apiBase)

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setAvatarError('')
    setAvatarSuccess('')

    const authToken = resolveAuthToken(token)
    if (!authToken) {
      setAvatarError('Session expired. Please sign in again to upload a photo.')
      e.target.value = ''
      return
    }

    const localPreviewUrl = URL.createObjectURL(file)
    setAvatarPreview(localPreviewUrl)
    setUploadingAvatar(true)

    try {
      const formData = new FormData()
      formData.append('avatar', file)

      const res = await fetch(`${apiBase}/patient/avatar`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: formData,
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const firstFieldError =
          res.status === 401
            ? 'Unauthenticated. Please refresh or sign in again.'
            : data?.errors?.avatar?.[0] || data?.message || 'Avatar upload failed.'
        setAvatarError(firstFieldError)
        setAvatarPreview(null)
        return
      }

      const resolvedUrl =
        data.avatar_full_url || resolveStorageUrl(data.avatar_url, apiBase)

      setAvatarPreview(resolvedUrl)
      setAvatarSuccess(data.message || 'Avatar updated.')
      onAvatarUpdated?.(data)
    } catch {
      setAvatarError('Network error while uploading avatar.')
      setAvatarPreview(null)
    } finally {
      URL.revokeObjectURL(localPreviewUrl)
      setUploadingAvatar(false)
      e.target.value = ''
    }
  }

  const handleSetOrChangePassword = async (e) => {
    e.preventDefault()
    setPwError('')
    setPwSuccess('')

    if (hasPassword && !currentPassword) {
      setPwError('Please enter your current password.')
      return
    }

    if (newPassword.length < 8) {
      setPwError('Password must be at least 8 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.')
      return
    }

    const authToken = resolveAuthToken(token)
    if (!authToken) {
      setPwError('Session expired. Please sign in again.')
      return
    }

    const endpoint = hasPassword ? '/auth/change-password' : '/auth/set-password'
    const payload = hasPassword
      ? {
          current_password: currentPassword,
          password: newPassword,
          password_confirmation: confirmPassword,
        }
      : {
          password: newPassword,
          password_confirmation: confirmPassword,
        }

    setSavingPw(true)
    try {
      const res = await fetch(`${apiBase}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setPwError(
          data?.errors?.current_password?.[0] ||
            data?.errors?.password?.[0] ||
            data?.message ||
            (hasPassword
              ? 'Could not update password.'
              : 'Could not create password.')
        )
        return
      }

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPwSuccess(
        data.message ||
          (hasPassword
            ? 'Password updated successfully.'
            : 'Password created. You can now sign in with email and password or Google.')
      )
      onPasswordUpdated?.(data.user || { ...user, has_password: true })
    } catch {
      setPwError('Network error while saving password.')
    } finally {
      setSavingPw(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-cw-heading tracking-tight">
          My Profile
        </h1>
        <p className="text-sm text-cw-muted mt-1">
          Update your contact details and default home address.
        </p>
      </header>

      {/* Avatar Card */}
      <div className="p-6 rounded-3xl bg-white border border-cw-border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {currentAvatarSrc ? (
            <img
              src={currentAvatarSrc}
              alt={user?.name || 'Patient avatar'}
              className="h-16 w-16 rounded-full object-cover border border-cw-border shrink-0"
            />
          ) : (
            <div className="h-16 w-16 rounded-full bg-cw-primary/10 text-cw-primary flex items-center justify-center text-lg font-extrabold shrink-0">
              {user?.name?.[0]?.toUpperCase() || 'P'}
            </div>
          )}

          <div>
            <p className="text-sm font-bold text-cw-heading">Profile Photo</p>
            <p className="text-xs text-cw-muted mt-0.5">
              JPG, PNG, or WebP up to 5MB.
            </p>
            {avatarError && (
              <p className="text-xs text-red-600 mt-1">{avatarError}</p>
            )}
            {avatarSuccess && !avatarError && (
              <p className="text-xs text-emerald-700 mt-1">{avatarSuccess}</p>
            )}
          </div>
        </div>

        <label className="inline-flex items-center justify-center cursor-pointer px-4 py-2.5 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover transition disabled:opacity-60">
          {uploadingAvatar ? 'Uploading…' : 'Upload Photo'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarChange}
            disabled={uploadingAvatar}
            className="hidden"
          />
        </label>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={onSubmit}
        className="p-6 sm:p-8 rounded-3xl bg-white border border-cw-border shadow-xs space-y-5"
      >
        {/* Full Name */}
        <div>
          <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
            Full Name
          </label>
          <input
            type="text"
            value={profileForm.name}
            onChange={(e) =>
              setProfileForm({ ...profileForm, name: e.target.value })
            }
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />
          {profileErrors.name && (
            <p className="text-xs text-red-600 mt-1">{profileErrors.name[0]}</p>
          )}
        </div>

        {/* Email (read-only) */}
        <div>
          <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
            Email Address
          </label>
          <input
            type="email"
            value={user?.email || ''}
            disabled
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-slate-50 text-sm text-slate-500 cursor-not-allowed"
          />
          <p className="text-[11px] text-cw-muted mt-1">
            Email cannot be changed for security purposes.
          </p>
        </div>

        {/* Phone */}
        <div>
          <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
            Primary Phone Number
          </label>
          <input
            type="tel"
            value={profileForm.phone}
            onChange={(e) =>
              setProfileForm({ ...profileForm, phone: e.target.value })
            }
            placeholder="+234 800 000 0000"
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />
          {profileErrors.phone && (
            <p className="text-xs text-red-600 mt-1">{profileErrors.phone[0]}</p>
          )}
        </div>

        {/* Address */}
        <div>
          <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
            Default Home Address
          </label>
          <input
            type="text"
            value={profileForm.address}
            onChange={(e) =>
              setProfileForm({ ...profileForm, address: e.target.value })
            }
            placeholder="e.g. 14 Admiralty Way, Lekki Phase 1, Lagos"
            className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
          />
          {profileErrors.address && (
            <p className="text-xs text-red-600 mt-1">{profileErrors.address[0]}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3.5 rounded-full text-sm font-bold bg-cw-primary text-white hover:bg-cw-primary-hover shadow-md hover:shadow-lg transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {saving ? 'Saving Changes…' : 'Save Profile Changes →'}
        </button>
      </form>

      {/* Security / Password Card (Create or Change) */}
      {user && (
        <form
          onSubmit={handleSetOrChangePassword}
          className="p-6 sm:p-8 rounded-3xl bg-white border border-cw-border shadow-xs space-y-4"
        >
          <div>
            <h2 className="text-base font-bold text-cw-heading">
              {hasPassword ? 'Change Password' : 'Create a Password'}
            </h2>
            <p className="text-xs text-cw-muted mt-0.5">
              {hasPassword
                ? 'Update your password to keep your account secure.'
                : 'Optional: add a password so you can sign in with email and password or continue with Google.'}
            </p>
          </div>

          {hasPassword && (
            <div>
              <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                required
                className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              required
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-cw-heading uppercase tracking-wider mb-1.5">
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              minLength={8}
              required
              className="w-full px-4 py-3 rounded-xl border border-cw-border bg-white text-sm text-cw-heading focus:outline-none focus:border-cw-primary focus:ring-2 focus:ring-cw-primary/20"
            />
          </div>

          {pwError && <p className="text-xs text-red-600">{pwError}</p>}
          {pwSuccess && !pwError && (
            <p className="text-xs text-emerald-700">{pwSuccess}</p>
          )}

          <button
            type="submit"
            disabled={savingPw}
            className="px-5 py-3 rounded-full text-xs font-bold bg-cw-primary text-white hover:bg-cw-primary-hover transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {savingPw
              ? 'Saving Password…'
              : hasPassword
                ? 'Update Password'
                : 'Create Password'}
          </button>
        </form>
      )}
    </div>
  )
}