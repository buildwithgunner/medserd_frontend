import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  XCircle,
  Eye,
  RefreshCw,
  FileText,
  UserCheck,
} from "lucide-react";

import { API_BASE, getToken, unwrapList } from "../../services/api.js";

const BADGE_STYLES = {
  pending_review: "bg-blue-100 text-blue-800 border-blue-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-rose-100 text-rose-800 border-rose-200",
  incomplete: "bg-amber-100 text-amber-800 border-amber-200",
  suspended: "bg-slate-200 text-slate-800 border-slate-300",
};

export default function AdminKycReviewTab({ token, onReviewed }) {
  const authToken = token || getToken();

  const [statusFilter, setStatusFilter] = useState("pending_review");
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [docPreview, setDocPreview] = useState({
    url: null,
    mime: "",
    label: "",
    loading: false,
  });

  const loadQueue = async (filter = statusFilter) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `${API_BASE}/admin/kyc/queue?status=${encodeURIComponent(filter)}`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
            Accept: "application/json",
          },
        }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Failed to load KYC queue.");
      }

      const list = unwrapList(json);
      setItems(list);
      setSelectedId((prev) =>
        list.some((item) => item.id === prev) ? prev : list[0]?.id ?? null
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      loadQueue(statusFilter);
    } else {
      setLoading(false);
      setError("Missing auth token. Please sign in as admin.");
    }
  }, [authToken, statusFilter]);

  useEffect(() => {
    return () => {
      if (docPreview.url) {
        URL.revokeObjectURL(docPreview.url);
      }
    };
  }, [docPreview.url]);

  const selected = items.find((item) => item.id === selectedId) || null;

  const handlePreviewDoc = async (profileId, docType, label) => {
    if (docPreview.url) {
      URL.revokeObjectURL(docPreview.url);
    }
    setDocPreview({ url: null, mime: "", label, loading: true });
    setError("");

    try {
      const res = await fetch(
        `${API_BASE}/professionals/${profileId}/kyc/${docType}`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Could not load ${label}.`);
      }

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      setDocPreview({
        url: objectUrl,
        mime: blob.type || "",
        label,
        loading: false,
      });
    } catch (err) {
      setError(err.message);
      setDocPreview({ url: null, mime: "", label: "", loading: false });
    }
  };

  const handleApprove = async (profileId) => {
    setActionLoading(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(
        `${API_BASE}/admin/professionals/${profileId}/kyc/approve`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${authToken}`,
            Accept: "application/json",
          },
        }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Approval failed.");
      }

      setFeedback("Professional accredited and approved.");
      await loadQueue(statusFilter);
      onReviewed?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (e, profileId) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      setError("Please provide a rejection reason before rejecting.");
      return;
    }

    setActionLoading(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(
        `${API_BASE}/admin/professionals/${profileId}/kyc/reject`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${authToken}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ reason: rejectionReason.trim() }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Rejection failed.");
      }

      setRejectionReason("");
      setFeedback("KYC submission rejected with feedback.");
      await loadQueue(statusFilter);
      onReviewed?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Professional KYC Accreditation Queue
          </h3>
          <p className="text-xs text-slate-500">
            Verify practicing licenses, government IDs, and selfies before enabling live visibility.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {["pending_review", "approved", "rejected", "all"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition ${
                statusFilter === tab
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {tab.replace("_", " ")}
            </button>
          ))}

          <button
            type="button"
            onClick={() => loadQueue(statusFilter)}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Refresh queue"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Split View: Queue List + Reviewer Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading submissions...</div>
          ) : items.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              No professionals in &ldquo;{statusFilter.replace("_", " ")}&rdquo;.
            </div>
          ) : (
            items.map((prof) => {
              const active = prof.id === selectedId;
              const badge =
                BADGE_STYLES[prof.verification_status] || BADGE_STYLES.incomplete;
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(prof.id);
                    setDocPreview({ url: null, mime: "", label: "", loading: false });
                  }}
                  className={`w-full text-left p-4 transition cursor-pointer ${
                    active ? "bg-emerald-50/70" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm text-slate-900">
                      {prof.name || `Professional #${prof.id}`}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${badge}`}
                    >
                      {prof.verification_status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {prof.specialization || prof.profession || "Healthcare Specialist"}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    License: {prof.license_number || "—"} ({prof.issuing_body || "—"})
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5">
          {!selected ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Select a professional submission to inspect documents.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h4 className="text-base font-semibold text-slate-900">
                    {selected.name}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {selected.email} • {selected.phone || "No phone"}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <div>
                    <strong>License:</strong> {selected.license_number || "—"}
                  </div>
                  <div>
                    <strong>Body:</strong> {selected.issuing_body || "—"}
                  </div>
                  <div>
                    <strong>Expires:</strong> {selected.license_expiry_date || "—"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg">
                <div>
                  <span className="text-slate-500">ID Type:</span>{" "}
                  <strong className="uppercase text-slate-800">
                    {selected.government_id_type || "—"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">ID Number:</span>{" "}
                  <strong className="text-slate-800">
                    {selected.government_id_number || "—"}
                  </strong>
                </div>
              </div>

              {/* Document Preview Buttons */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                  Submitted Documents
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <DocButton
                    label="View License"
                    available={selected.has_license_document}
                    onClick={() =>
                      handlePreviewDoc(selected.id, "license", "Practicing License")
                    }
                  />
                  <DocButton
                    label="View Gov ID"
                    available={selected.has_government_id}
                    onClick={() =>
                      handlePreviewDoc(selected.id, "id", "Government ID")
                    }
                  />
                  <DocButton
                    label="View Selfie"
                    available={selected.has_selfie}
                    onClick={() =>
                      handlePreviewDoc(selected.id, "selfie", "Selfie Verification")
                    }
                  />
                </div>
              </div>

              {/* Document Viewer */}
              {docPreview.loading && (
                <div className="p-4 rounded-lg border border-slate-200 text-xs text-slate-500">
                  Loading {docPreview.label}...
                </div>
              )}

              {docPreview.url && !docPreview.loading && (
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-emerald-600" />
                      {docPreview.label}
                    </span>
                    <a
                      href={docPreview.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-700 hover:underline"
                    >
                      Open in new tab
                    </a>
                  </div>

                  {docPreview.mime.includes("pdf") ? (
                    <iframe
                      src={docPreview.url}
                      title={docPreview.label}
                      className="w-full h-72 rounded-lg border border-slate-200 bg-white"
                    />
                  ) : (
                    <img
                      src={docPreview.url}
                      alt={docPreview.label}
                      className="max-h-72 w-auto mx-auto rounded-lg border border-slate-200 bg-white object-contain"
                    />
                  )}
                </div>
              )}

              {/* Approve & Reject Controls */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleApprove(selected.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    Approve &amp; Accredit
                  </button>
                </div>

                <form
                  onSubmit={(e) => handleReject(e, selected.id)}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Reason for rejection (e.g. expired license or blurry ID)..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Reject KYC
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DocButton({ label, available, onClick }) {
  return (
    <button
      type="button"
      disabled={!available}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-700 cursor-pointer"
    >
      <Eye className="w-3.5 h-3.5 text-slate-500" />
      {label}
      {!available && <span className="text-[10px] text-rose-500">(missing)</span>}
    </button>
  );
}