import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  Clock,
  AlertCircle,
  Upload,
  CheckCircle2,
  FileText,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api/v1";

const STATUS_META = {
  incomplete: {
    label: "Accreditation Incomplete",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    icon: AlertCircle,
    description:
      "Submit your practicing license, government ID, and selfie to get accredited and accept home visits.",
  },
  pending_review: {
    label: "Pending Admin Review",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
    icon: Clock,
    description:
      "Your documents are in the review queue. Once approved, your profile will go live for bookings.",
  },
  approved: {
    label: "Accredited & Verified",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    icon: ShieldCheck,
    description:
      "Your credentials are verified. You are eligible to appear in listings and manage home visits.",
  },
  rejected: {
    label: "Action Required (Rejected)",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
    icon: AlertCircle,
    description:
      "Review the feedback below, update your details or documents, and resubmit for review.",
  },
  suspended: {
    label: "Account Suspended",
    badgeClass: "bg-slate-200 text-slate-800 border-slate-300",
    icon: AlertCircle,
    description:
      "Your accreditation is currently suspended. Contact Medserd support for assistance.",
  },
};

export default function ProfessionalKycTab({ token }) {
  const authToken = token || localStorage.getItem("token");

  const [kycState, setKycState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [form, setForm] = useState({
    license_number: "",
    issuing_body: "",
    license_expiry_date: "",
    government_id_type: "nin",
    government_id_number: "",
  });

  const [files, setFiles] = useState({
    license_document: null,
    government_id_document: null,
    selfie_photo: null,
  });

  const fetchKycStatus = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/professional/kyc`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
          Accept: "application/json",
        },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Failed to load KYC status.");
      }

      const data = json.data || {};
      setKycState(data);
      setForm({
        license_number: data.license_number || "",
        issuing_body: data.issuing_body || "",
        license_expiry_date: data.license_expiry_date || "",
        government_id_type: data.government_id_type || "nin",
        government_id_number: data.government_id_number || "",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      fetchKycStatus();
    } else {
      setLoading(false);
      setError("Authentication token missing. Please sign in again.");
    }
  }, [authToken]);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const { name, files: selected } = e.target;
    setFiles((prev) => ({ ...prev, [name]: selected?.[0] || null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccessMsg("");

    try {
      const payload = new FormData();
      payload.append("license_number", form.license_number);
      payload.append("issuing_body", form.issuing_body);
      payload.append("license_expiry_date", form.license_expiry_date);
      payload.append("government_id_type", form.government_id_type);
      payload.append("government_id_number", form.government_id_number);

      if (files.license_document) {
        payload.append("license_document", files.license_document);
      }
      if (files.government_id_document) {
        payload.append("government_id_document", files.government_id_document);
      }
      if (files.selfie_photo) {
        payload.append("selfie_photo", files.selfie_photo);
      }

      const res = await fetch(`${API_BASE}/professional/kyc/submit`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          Accept: "application/json",
          // Note: Do NOT set Content-Type manually for FormData; browser sets boundary
        },
        body: payload,
      });

      const json = await res.json();
      if (!res.ok) {
        const firstValidationError = json.errors
          ? Object.values(json.errors).flat()[0]
          : null;
        throw new Error(firstValidationError || json.message || "KYC submission failed.");
      }

      setSuccessMsg(json.message || "KYC documents submitted for review.");
      setFiles({
        license_document: null,
        government_id_document: null,
        selfie_photo: null,
      });
      await fetchKycStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 rounded-xl border border-slate-200 bg-white text-slate-600 text-sm">
        Loading accreditation &amp; KYC status...
      </div>
    );
  }

  const statusKey = kycState?.verification_status || "incomplete";
  const meta = STATUS_META[statusKey] || STATUS_META.incomplete;
  const StatusIcon = meta.icon;

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div className="p-5 rounded-xl border border-slate-200 bg-white shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 mt-0.5">
            <StatusIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-base font-semibold text-slate-900">
                Professional Accreditation &amp; KYC
              </h3>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-1">{meta.description}</p>
            {statusKey === "rejected" && kycState?.rejection_reason && (
              <div className="mt-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <strong>Rejection Reason:</strong> {kycState.rejection_reason}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KYC Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-xl border border-slate-200 bg-white shadow-xs space-y-6"
      >
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4">
            1. Practicing License Details
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                License / Folio Number *
              </label>
              <input
                type="text"
                name="license_number"
                required
                value={form.license_number}
                onChange={handleFieldChange}
                placeholder="e.g. MDCN/R/12345"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Issuing Council / Body *
              </label>
              <input
                type="text"
                name="issuing_body"
                required
                value={form.issuing_body}
                onChange={handleFieldChange}
                placeholder="e.g. MDCN, NMCN, MRTBN"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                License Expiry Date *
              </label>
              <input
                type="date"
                name="license_expiry_date"
                required
                value={form.license_expiry_date}
                onChange={handleFieldChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <hr className="border-slate-100" />

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4">
            2. Identity Verification
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Government ID Type *
              </label>
              <select
                name="government_id_type"
                value={form.government_id_type}
                onChange={handleFieldChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-emerald-600 focus:outline-none"
              >
                <option value="nin">National Identity Number (NIN Slip / Card)</option>
                <option value="passport">International Passport</option>
                <option value="drivers_license">Driver&apos;s License</option>
                <option value="voters_card">Voter&apos;s Card</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ID Number *
              </label>
              <input
                type="text"
                name="government_id_number"
                required
                value={form.government_id_number}
                onChange={handleFieldChange}
                placeholder="Enter ID number"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <hr className="border-slate-100" />

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4">
            3. Required Document Uploads (PDF, JPG, PNG — Max 5MB each)
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FileUploadBox
              label="Practicing License *"
              name="license_document"
              accept=".pdf,.jpg,.jpeg,.png"
              selectedFile={files.license_document}
              alreadyUploaded={kycState?.has_license_document}
              onChange={handleFileChange}
            />

            <FileUploadBox
              label="Government ID *"
              name="government_id_document"
              accept=".pdf,.jpg,.jpeg,.png"
              selectedFile={files.government_id_document}
              alreadyUploaded={kycState?.has_government_id}
              onChange={handleFileChange}
            />

            <FileUploadBox
              label="Clear Selfie Photo *"
              name="selfie_photo"
              accept=".jpg,.jpeg,.png"
              selectedFile={files.selfie_photo}
              alreadyUploaded={kycState?.has_selfie}
              onChange={handleFileChange}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-5 py-2.5 text-sm font-medium transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {submitting
              ? "Uploading & Submitting..."
              : statusKey === "rejected"
              ? "Resubmit KYC for Review"
              : "Submit KYC for Accreditation"}
          </button>
        </div>
      </form>
    </div>
  );
}

function FileUploadBox({
  label,
  name,
  accept,
  selectedFile,
  alreadyUploaded,
  onChange,
}) {
  return (
    <label className="flex flex-col justify-between p-4 rounded-xl border border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50/60 cursor-pointer transition">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-sm font-medium text-slate-800">{label}</span>
        <FileText className="w-4 h-4 text-slate-400" />
      </div>

      <p className="text-xs text-slate-600 truncate">
        {selectedFile
          ? `Selected: ${selectedFile.name}`
          : alreadyUploaded
          ? "Previously uploaded (select new file to replace)"
          : "Click to choose file"}
      </p>

      <input
        type="file"
        name={name}
        accept={accept}
        onChange={onChange}
        className="sr-only"
      />
    </label>
  );
}