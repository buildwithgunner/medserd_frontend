export default function ProfileTab({
  user,
  profileForm,
  setProfileForm,
  profileErrors,
  saving,
  onSubmit,
}) {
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
    </div>
  )
}