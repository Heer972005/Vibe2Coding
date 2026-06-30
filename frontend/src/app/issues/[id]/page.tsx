"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "@/context/LanguageContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { fetchWithAuth } from "@/lib/api";
import SaaSLayout from "@/components/SaaSLayout";

interface Issue {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  reportedBy: string;
  reportedAt: string;
  location: {
    lat: number | null;
    lng: number | null;
    address: string;
  };
  mediaUrls: string[];
  verificationScore: number;
  priorityScore: number;
  votes: number;
  supportedBy: string[];
  updates: {
    id: string;
    updateText: string;
    status: string;
    userId: string;
    userName: string;
    createdAt: string;
  }[];
  assignedTeamId?: string | null;
  assignedTeamName?: string | null;
  repairStatus?: string | null;
  repairId?: string | null;
  verificationResult?: {
    status: "fixed" | "partially_fixed" | "not_fixed";
    feedback: string;
    confidence: number;
    verifiedAt: string;
  } | null;
}

interface Comment {
  id: string;
  issueId: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: string;
}

interface RepairTeamUser {
  uid: string;
  email: string;
  displayName: string;
  role: string;
  skills?: string[];
  currentWorkload?: number;
  location?: {
    lat: number;
    lng: number;
  };
}

const CATEGORIES = [
  { value: "pothole", label: "Pothole" },
  { value: "garbage", label: "Garbage & Waste" },
  { value: "water_leakage", label: "Water Leakage" },
  { value: "streetlight_failure", label: "Streetlight Failure" },
  { value: "damaged_road", label: "Damaged Road" },
  { value: "fallen_tree", label: "Fallen Tree" },
  { value: "public_hazard", label: "Public Hazard" },
];

const SEVERITIES = [
  { value: "low", label: "Low", color: "border-[#6FCF97]/30 text-[#6FCF97] bg-[#6FCF97]/10 hover:bg-[#6FCF97]/25" },
  { value: "medium", label: "Medium", color: "border-[#F2C94C]/30 text-[#D97706] bg-[#F2C94C]/10 hover:bg-[#F2C94C]/25" },
  { value: "high", label: "High", color: "border-[#EB5757]/30 text-[#EB5757] bg-[#EB5757]/10 hover:bg-[#EB5757]/25" },
  { value: "critical", label: "Critical", color: "border-[#FF6B6B]/30 text-[#FF6B6B] bg-[#FF6B6B]/10 hover:bg-[#FF6B6B]/25" },
];

export default function IssueDetailPage() {
  return (
    <ProtectedRoute>
      <SaaSLayout>
        <IssueDetailContent />
      </SaaSLayout>
    </ProtectedRoute>
  );
}

function IssueDetailContent() {
  const router = useRouter();
  const params = useParams();
  const issueId = params.id as string;
  const { user } = useAuth();
  const { t } = useTranslation();

  const [issue, setIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Editing States
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("pothole");
  const [editSeverity, setEditSeverity] = useState("low");
  const [editAddress, setEditAddress] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Deleting States
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Community Interactions States
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isSupporting, setIsSupporting] = useState(false);

  // Update states
  const [updateText, setUpdateText] = useState("");
  const [updateStatus, setUpdateStatus] = useState("");
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState(false);
  const [showUpdateForm, setShowUpdateForm] = useState(false);

  // Assignment States
  const [repairTeams, setRepairTeams] = useState<RepairTeamUser[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [isAssigning, setIsAssigning] = useState(false);

  const fetchRepairTeams = async () => {
    try {
      const teams = await fetchWithAuth("/api/repair-teams");
      setRepairTeams(teams);
    } catch (err) {
      console.error("Fetch repair teams error:", err);
    }
  };

  const fetchIssueDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchWithAuth(`/api/issues/${issueId}`);
      setIssue(data);
      
      // Initialize edit fields
      setEditTitle(data.title);
      setEditDescription(data.description);
      setEditCategory(data.category);
      setEditSeverity(data.severity);
      setEditAddress(data.location.address);
    } catch (err: unknown) {
      console.error("Fetch issue detail error:", err);
      const msg = err instanceof Error ? err.message : "Failed to load issue details.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async () => {
    try {
      const data = await fetchWithAuth(`/api/issues/${issueId}/comments`);
      setComments(data);
    } catch (err) {
      console.error("Fetch comments error:", err);
    }
  };

  useEffect(() => {
    if (issueId) {
      fetchIssueDetails();
      fetchComments();
      if (user?.role === "authority") {
        fetchRepairTeams();
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueId, user]);

  const handleAssign = async (manualTeamId?: string) => {
    setIsAssigning(true);
    setError(null);
    try {
      const res = await fetchWithAuth(`/api/issues/${issueId}/assign`, {
        method: "POST",
        body: JSON.stringify({ assignedTeamId: manualTeamId || undefined }),
      });
      setIssue(res.issue);
      setSelectedTeamId("");
    } catch (err: unknown) {
      console.error("Assignment error:", err);
      const msg = err instanceof Error ? err.message : "Failed to assign repair team.";
      setError(msg);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim() || editTitle.length < 3) {
      setError("Title must be at least 3 characters.");
      return;
    }
    if (!editDescription.trim() || editDescription.length < 10) {
      setError("Description must be at least 10 characters.");
      return;
    }
    if (!editAddress.trim() || editAddress.length < 3) {
      setError("Address must be at least 3 characters.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const payload = {
        title: editTitle.trim(),
        description: editDescription.trim(),
        category: editCategory,
        severity: editSeverity,
        location: {
          lat: null,
          lng: null,
          address: editAddress.trim()
        }
      };

      const updated = await fetchWithAuth(`/api/issues/${issueId}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });

      setIssue(updated);
      setIsEditing(false);
    } catch (err: unknown) {
      console.error("Update issue error:", err);
      const msg = err instanceof Error ? err.message : "Failed to update issue.";
      setError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await fetchWithAuth(`/api/issues/${issueId}`, {
        method: "DELETE"
      });
      router.push("/issues");
    } catch (err: unknown) {
      console.error("Delete issue error:", err);
      const msg = err instanceof Error ? err.message : "Failed to delete issue.";
      setError(msg);
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  const handleSupportToggle = async () => {
    if (!issue || !user) return;
    setIsSupporting(true);
    setError(null);
    const isSupported = issue.supportedBy?.includes(user.uid);
    try {
      let updatedIssue;
      if (isSupported) {
        updatedIssue = await fetchWithAuth(`/api/issues/${issueId}/support`, {
          method: "DELETE",
        });
      } else {
        updatedIssue = await fetchWithAuth(`/api/issues/${issueId}/support`, {
          method: "POST",
        });
      }
      setIssue(updatedIssue);
    } catch (err: unknown) {
      console.error("Support toggle error:", err);
      const msg = err instanceof Error ? err.message : "Failed to update support status.";
      setError(msg);
    } finally {
      setIsSupporting(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setIsSubmittingComment(true);
    setError(null);
    try {
      const newComment = await fetchWithAuth(`/api/issues/${issueId}/comments`, {
        method: "POST",
        body: JSON.stringify({ content: commentText.trim() }),
      });
      setComments((prev) => [...prev, newComment]);
      setCommentText("");
    } catch (err: unknown) {
      console.error("Add comment error:", err);
      const msg = err instanceof Error ? err.message : "Failed to post comment.";
      setError(msg);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleAddUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateText.trim()) return;
    setIsSubmittingUpdate(true);
    setError(null);
    try {
      const updatedIssue = await fetchWithAuth(`/api/issues/${issueId}/updates`, {
        method: "POST",
        body: JSON.stringify({
          updateText: updateText.trim(),
          status: updateStatus || undefined,
        }),
      });
      setIssue(updatedIssue);
      setUpdateText("");
      setUpdateStatus("");
      setShowUpdateForm(false);
    } catch (err: unknown) {
      console.error("Add update error:", err);
      const msg = err instanceof Error ? err.message : "Failed to add update.";
      setError(msg);
    } finally {
      setIsSubmittingUpdate(false);
    }
  };

  const getSeverityBadge = (level: string) => {
    switch (level) {
      case "critical":
        return "bg-[#FF6B6B]/10 border-[#FF6B6B]/30 text-[#FF6B6B]";
      case "high":
        return "bg-[#EB5757]/10 border-[#EB5757]/30 text-[#EB5757]";
      case "medium":
        return "bg-[#F2C94C]/10 border-[#F2C94C]/30 text-[#B78A00]";
      default: // low
        return "bg-[#6FCF97]/10 border-[#6FCF97]/30 text-[#219653]";
    }
  };

  const getCategoryLabel = (cat: string) => {
    return t("categories." + cat) || cat;
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="h-10 w-10 rounded-full border-4 border-[#5B8DEF]/20 border-t-[#5B8DEF] animate-spin"></div>
        <p className="text-[#64748B] text-xs font-medium mt-4">{t("details.loadingDetails")}</p>
      </div>
    );
  }

  if (error && !issue) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto py-20">
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-[#EB5757] text-xs mb-6">
          <p className="font-extrabold uppercase tracking-wider">{t("details.errorLoading")}</p>
          <p className="mt-1 font-medium">{error}</p>
        </div>
        <button
          onClick={() => router.push("/issues")}
          className="px-5 py-2.5 rounded-xl bg-white border border-[#DCE7F5] hover:bg-[#F8FBFF] text-[#1E293B] text-xs font-bold transition-all shadow-sm"
        >
          {t("details.backToIssues")}
        </button>
      </div>
    );
  }

  if (!issue) return null;

  const isOwner = user?.uid === issue.reportedBy;
  const isAuthority = user?.role === "authority";
  const canDelete = isOwner || isAuthority;

  return (
    <div className="relative">
      {/* Error alert banner */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-[#EB5757] text-xs mb-6 flex items-start gap-3">
          <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
          </svg>
          <div>{error}</div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white border border-[#DCE7F5] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-[#1E293B] mb-2">{t("details.deleteTitle")}</h3>
            <p className="text-[#64748B] text-xs mb-6">
              {t("details.deleteConfirmText")}
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl bg-white border border-[#DCE7F5] hover:bg-[#F8FBFF] text-xs font-semibold text-[#1E293B]"
                disabled={isDeleting}
              >
                {t("details.cancel")}
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-[#EB5757] hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5"
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    {t("details.deleting")}
                  </>
                ) : (
                  t("details.confirmDelete")
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 mb-8">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => router.push("/issues")} 
            className="p-2.5 rounded-xl bg-white hover:bg-[#F8FBFF] border border-[#DCE7F5] text-[#64748B] hover:text-[#1E293B] transition-all shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path>
            </svg>
          </button>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1E293B]">{t("details.title")}</h1>
            <p className="text-[#64748B] text-xs font-mono mt-0.5">ID: {issue.id}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          {canDelete && !isEditing && (
            <button
              onClick={() => setConfirmDelete(true)}
              className="px-4 py-2 text-xs font-bold text-[#EB5757] hover:text-white bg-[#EB5757]/10 hover:bg-[#EB5757] border border-[#EB5757]/20 rounded-xl transition-all shadow-sm"
            >
              {t("details.deleteBtn")}
            </button>
          )}
          {isOwner && !isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 text-xs font-bold text-[#5B8DEF] hover:text-white bg-[#5B8DEF]/10 hover:bg-[#5B8DEF] border border-[#5B8DEF]/20 rounded-xl transition-all shadow-sm"
            >
              {t("details.editBtn")}
            </button>
          )}
        </div>
      </div>

      {isEditing ? (
        /* ================= EDIT MODE FORM ================= */
        <form onSubmit={handleUpdate} className="glass-panel rounded-2xl p-8 backdrop-blur-sm space-y-6">
          <div>
            <h2 className="text-lg font-bold text-[#1E293B] mb-1">{t("details.editReport")}</h2>
            <p className="text-xs text-[#64748B]">{t("details.editSubtitle")}</p>
          </div>

          <div>
            <label className="block text-[#64748B] text-[10px] font-bold uppercase tracking-wider mb-2">{t("report.issueTitle")}</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full glass-input rounded-xl px-4 py-3 text-sm text-[#1E293B]"
              disabled={isSaving}
              required
            />
          </div>

          <div>
            <label className="block text-[#64748B] text-[10px] font-bold uppercase tracking-wider mb-2">{t("report.descriptionLabel")}</label>
            <textarea
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              rows={5}
              className="w-full glass-input rounded-xl px-4 py-3 text-sm text-[#1E293B] resize-none"
              disabled={isSaving}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[#64748B] text-[10px] font-bold uppercase tracking-wider mb-2">{t("report.category")}</label>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="w-full glass-input rounded-xl px-4 py-3 text-sm text-[#64748B]"
                disabled={isSaving}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value} className="bg-white text-[#1E293B]">
                    {t("categories." + cat.value) || cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#64748B] text-[10px] font-bold uppercase tracking-wider mb-2">{t("report.severity")}</label>
              <div className="grid grid-cols-4 gap-2 h-11">
                {SEVERITIES.map((sev) => (
                  <button
                    key={sev.value}
                    type="button"
                    onClick={() => setEditSeverity(sev.value)}
                    className={`h-full rounded-xl text-[11px] font-bold border transition-all ${
                      editSeverity === sev.value
                        ? sev.color.split(" hover:")[0] + " border-2"
                        : "bg-white border-[#DCE7F5] text-[#64748B] hover:bg-[#F8FBFF]"
                    }`}
                    disabled={isSaving}
                  >
                    {t("severities." + sev.value) || sev.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[#64748B] text-[10px] font-bold uppercase tracking-wider mb-2">{t("report.address")}</label>
            <input
              type="text"
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              className="w-full glass-input rounded-xl px-4 py-3 text-sm text-[#1E293B]"
              disabled={isSaving}
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#DCE7F5]">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-5 py-2.5 rounded-xl bg-white border border-[#DCE7F5] hover:bg-[#F8FBFF] text-sm font-semibold text-[#1E293B]"
              disabled={isSaving}
            >
              {t("details.cancel")}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white font-semibold text-sm shadow-md shadow-[#5B8DEF]/20 flex items-center gap-1.5 active:scale-[0.98] transition-all"
              disabled={isSaving}
            >
              {isSaving ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {t("details.saving")}
                </>
              ) : (
                t("details.saveChanges")
              )}
            </button>
          </div>
        </form>
      ) : (
        /* ================= VIEW MODE DETAILS ================= */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Content Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Media Carousel Preview if images exist */}
            {issue.mediaUrls && issue.mediaUrls.length > 0 && (
              <div className="rounded-2xl border border-[#DCE7F5] overflow-hidden bg-slate-50 max-h-[360px] relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={issue.mediaUrls[0]}
                  alt={issue.title}
                  className="w-full h-full object-cover max-h-[360px] min-h-[220px]"
                />
                <div className="absolute bottom-4 right-4 px-2.5 py-1 rounded bg-white/80 border border-[#DCE7F5] text-[10px] text-[#64748B] font-semibold shadow-sm">
                  1 of {issue.mediaUrls.length} {t("details.mediaAttached")}
                </div>
              </div>
            )}

            {/* Core Details Block */}
            <div className="glass-panel rounded-2xl p-6 backdrop-blur-sm space-y-5">
              <div>
                <div className="flex items-center gap-3 mb-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-[#5B8DEF]/10 border border-[#8AB6F9]/30 text-[#5B8DEF] uppercase tracking-wider font-mono">
                    {getCategoryLabel(issue.category)}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize ${getSeverityBadge(issue.severity)}`}>
                    {t("severities." + issue.severity) || issue.severity}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-slate-50 border border-[#DCE7F5] text-[10px] text-[#64748B] uppercase font-mono tracking-widest ml-auto">
                    {t(`issues.${issue.status}`) || issue.status}
                  </span>
                </div>

                {/* Dynamic Phase 6 Badges */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {issue.verificationScore >= 50 && (
                    <span className="px-2.5 py-1 rounded bg-[#6FCF97]/10 border border-[#6FCF97]/30 text-[10px] text-[#6FCF97] font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#6FCF97]"></span>
                      {t("details.verifiedCommunity")}
                    </span>
                  )}
                  {issue.priorityScore >= 75 && (
                    <span className="px-2.5 py-1 rounded bg-[#FF6B6B]/10 border border-[#FF6B6B]/30 text-[10px] text-[#FF6B6B] font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B6B]"></span>
                      {t("details.criticalPriority")}
                    </span>
                  )}
                  {issue.priorityScore >= 50 && issue.priorityScore < 75 && (
                    <span className="px-2.5 py-1 rounded bg-[#F2C94C]/10 border border-[#F2C94C]/30 text-[10px] text-[#B78A00] font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F2C94C]"></span>
                      {t("details.highPriority")}
                    </span>
                  )}
                </div>

                <h1 className="text-xl font-bold text-[#1E293B]">{issue.title}</h1>
              </div>

              <div className="space-y-2">
                <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">{t("report.descriptionLabel")}</span>
                <p className="text-[#1E293B] text-sm leading-relaxed whitespace-pre-wrap">{issue.description}</p>
              </div>

              <div className="pt-4 border-t border-[#DCE7F5] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#64748B]">
                <div className="flex items-start gap-2">
                  <svg className="w-4 h-4 text-[#94A3B8] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                  </svg>
                  <div>
                    <span className="font-bold text-[#64748B] uppercase text-[9px] tracking-wider block">{t("report.address")}</span>
                    <span className="text-[#1E293B] font-semibold">{issue.location.address}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <svg className="w-4 h-4 text-[#94A3B8] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                  </svg>
                  <div>
                    <span className="font-bold text-[#64748B] uppercase text-[9px] tracking-wider block">{t("details.reportedOn")}</span>
                    <span className="text-[#1E293B] font-semibold">{formatDate(issue.reportedAt)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Updates Timeline Block */}
            <div className="glass-panel rounded-2xl p-6 backdrop-blur-sm space-y-4">
              <div className="flex items-center justify-between border-b border-[#DCE7F5] pb-3">
                <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
                  <svg className="w-4 h-4 text-[#5B8DEF]" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                  {t("details.timelineTitle")} ({issue.updates?.length || 0})
                </h3>
                
                {/* Add Update Button */}
                {(isOwner || isAuthority || user?.role === "repair_team") && (
                  <button
                    onClick={() => setShowUpdateForm(!showUpdateForm)}
                    className="px-3 py-1.5 rounded-lg bg-[#5B8DEF]/10 hover:bg-[#5B8DEF]/20 border border-[#8AB6F9]/30 text-[11px] font-bold text-[#5B8DEF] transition-colors"
                  >
                    {showUpdateForm ? t("details.cancelUpdate") : t("details.addUpdate")}
                  </button>
                )}
              </div>

              {showUpdateForm && (
                <form onSubmit={handleAddUpdate} className="space-y-4 bg-slate-50 p-4 border border-[#DCE7F5] rounded-xl">
                  <div>
                    <label className="block text-[#1E293B] text-[10px] font-bold uppercase tracking-wider mb-2">{t("details.updateMsg")}</label>
                    <textarea
                      value={updateText}
                      onChange={(e) => setUpdateText(e.target.value)}
                      placeholder="Provide details about actions taken..."
                      rows={3}
                      className="w-full glass-input rounded-xl px-4 py-2.5 text-xs text-[#1E293B] resize-none"
                      required
                      minLength={5}
                    />
                  </div>
                  <div>
                    <label className="block text-[#1E293B] text-[10px] font-bold uppercase tracking-wider mb-2">{t("details.changeStatus")}</label>
                    <select
                      value={updateStatus}
                      onChange={(e) => setUpdateStatus(e.target.value)}
                      className="w-full glass-input rounded-xl px-4 py-2.5 text-xs text-[#64748B]"
                    >
                      <option value="">{t("details.keepStatus")} ({t(`issues.${issue.status}`) || issue.status})</option>
                      <option value="reported">{t("issues.reported")}</option>
                      <option value="in_progress">{t("issues.in_progress")}</option>
                      <option value="resolved">{t("issues.resolved")}</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmittingUpdate}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white text-xs font-bold transition-all disabled:opacity-50"
                  >
                    {isSubmittingUpdate ? t("details.posting") : t("details.postUpdate")}
                  </button>
                </form>
              )}

              {/* Timeline display */}
              {!issue.updates || issue.updates.length === 0 ? (
                <p className="text-xs text-[#64748B] italic py-2">{t("details.noUpdates")}</p>
              ) : (
                <div className="relative border-l-2 border-[#DCE7F5] ml-3 pl-6 space-y-6 py-2">
                  {issue.updates.map((upd) => (
                    <div key={upd.id} className="relative">
                      {/* Dot indicator */}
                      <span className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-[#5B8DEF] bg-[#F3F7FC] flex items-center justify-center">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#5B8DEF]"></span>
                      </span>
                      
                      <div className="bg-slate-50 border border-[#DCE7F5] rounded-xl p-4">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] font-bold text-[#1E293B]">{upd.userName}</span>
                          <span className="text-[9px] text-[#64748B] font-mono">{formatDate(upd.createdAt)}</span>
                        </div>
                        <p className="text-xs text-[#64748B]">{upd.updateText}</p>
                        {upd.status && (
                          <span className="inline-block mt-2 px-2 py-0.5 rounded bg-[#5B8DEF]/10 border border-[#8AB6F9]/30 text-[9px] text-[#5B8DEF] font-bold uppercase font-mono">
                            {t("authority.statusCol") || "Status"}: {t(`issues.${upd.status}`) || upd.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Comments Section */}
            <div className="glass-panel rounded-2xl p-6 backdrop-blur-sm space-y-4">
              <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2 border-b border-[#DCE7F5] pb-3">
                <svg className="w-4 h-4 text-[#5B8DEF]" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
                </svg>
                {t("details.discussionTitle")} ({comments.length})
              </h3>

              {/* Comment input form */}
              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={t("details.discussionPlaceholder") || "Ask a question or leave feedback..."}
                  className="flex-1 glass-input rounded-xl px-4 py-2.5 text-xs text-[#1E293B]"
                  required
                />
                <button
                  type="submit"
                  disabled={isSubmittingComment || !commentText.trim()}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {isSubmittingComment ? "..." : t("details.postComment")}
                </button>
              </form>

              {/* Comment list display */}
              {comments.length === 0 ? (
                <p className="text-xs text-[#64748B] italic py-2">{t("details.noComments") || "No comments posted yet. Start the conversation!"}</p>
              ) : (
                <div className="space-y-3 pt-2">
                  {comments.map((comment) => (
                    <div key={comment.id} className="bg-slate-50 border border-[#DCE7F5]/60 rounded-xl p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-[#1E293B]">{comment.userName}</span>
                        <span className="text-[9px] text-[#64748B] font-mono">{formatDate(comment.createdAt)}</span>
                      </div>
                      <p className="text-xs text-[#64748B] leading-relaxed">{comment.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Information/Metrics Column */}
          <div className="lg:col-span-1 space-y-6">
            {/* Reporter Profile */}
            <div className="glass-panel rounded-2xl p-6 backdrop-blur-sm space-y-4">
              <h3 className="text-xs font-bold text-[#64748B] uppercase tracking-widest">{t("details.reporter")}</h3>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-slate-100 border border-[#DCE7F5] flex items-center justify-center text-sm font-bold text-[#5B8DEF] font-mono">
                  {issue.reportedBy ? issue.reportedBy.charAt(0).toUpperCase() : "U"}
                </div>
                <div>
                  <span className="text-sm font-bold text-[#1E293B] block">{t("details.uidRef")}</span>
                  <code className="text-[10px] text-[#5B8DEF] font-mono select-all block mt-0.5 truncate max-w-[140px]">
                    {issue.reportedBy}
                  </code>
                </div>
              </div>
            </div>

            {/* Civic Parameters (Votes, Priority, etc.) */}
            <div className="glass-panel rounded-2xl p-6 backdrop-blur-sm space-y-4">
              <h3 className="text-xs font-bold text-[#64748B] uppercase tracking-widest">{t("details.civicMetadata")}</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 border border-[#DCE7F5] p-3 rounded-xl text-center">
                  <span className="text-[9px] text-[#64748B] font-bold uppercase tracking-wider block">{t("issues.votes")}</span>
                  <span className="text-xl font-bold text-[#1E293B] block mt-1">{issue.votes || 0}</span>
                </div>
                <div className="bg-slate-50 border border-[#DCE7F5] p-3 rounded-xl text-center">
                  <span className="text-[9px] text-[#64748B] font-bold uppercase tracking-wider block">{t("issues.verification")}</span>
                  <span className="text-xl font-bold text-[#1E293B] block mt-1">{issue.verificationScore || 0}%</span>
                </div>
                <div className="bg-slate-50 border border-[#DCE7F5] p-3 rounded-xl text-center col-span-2">
                  <span className="text-[9px] text-[#64748B] font-bold uppercase tracking-wider block">{t("issues.priority")}</span>
                  <span className="text-xl font-bold text-[#5B8DEF] block mt-1">{issue.priorityScore || 0}</span>
                </div>
              </div>
            </div>

            {/* Support Actions */}
            <div className="glass-panel rounded-2xl p-6 backdrop-blur-sm space-y-4">
              <h3 className="text-xs font-bold text-[#64748B] uppercase tracking-widest">{t("details.communityActions")}</h3>
              
              {isOwner ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-[#DCE7F5] text-center text-xs text-[#64748B] font-medium">
                  {t("details.reportedByYou")}
                </div>
              ) : (
                <button
                  onClick={handleSupportToggle}
                  disabled={isSupporting}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold border transition-all active:scale-[0.98] ${
                    issue.supportedBy?.includes(user?.uid || "")
                      ? "bg-rose-500/10 hover:bg-rose-500/25 border-rose-500/20 text-[#EB5757]"
                      : "bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 border-transparent text-white"
                  }`}
                >
                  {isSupporting ? (
                    <span className="flex items-center justify-center gap-1.5">
                      <svg className="animate-spin h-3.5 w-3.5 text-current" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      {t("details.processing")}
                    </span>
                  ) : issue.supportedBy?.includes(user?.uid || "") ? (
                    t("details.removeSupportBtn")
                  ) : (
                    t("details.supportBtn")
                  )}
                </button>
              )}
            </div>

            {/* Repair System & Assignment */}
            <div className="glass-panel rounded-2xl p-6 backdrop-blur-sm space-y-4">
              <h3 className="text-xs font-bold text-[#64748B] uppercase tracking-widest">{t("details.repairAssignment")}</h3>
              
              <div className="space-y-3">
                <div>
                  <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">{t("details.assignedTeam")}</span>
                  <span className="text-sm font-semibold text-[#1E293B] mt-1 block">
                    {issue.assignedTeamName || t("details.noTeam")}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">{t("details.repairStatus")}</span>
                  <span className="text-xs font-bold text-[#5B8DEF] mt-1.5 inline-block uppercase bg-[#5B8DEF]/10 border border-[#8AB6F9]/30 px-2 py-0.5 rounded-full font-mono">
                    {issue.repairStatus ? (t(`issues.${issue.repairStatus}`) || issue.repairStatus) : (t("details.noTeam"))}
                  </span>
                </div>

                {/* Repair status step-by-step timeline */}
                <div className="pt-2">
                  <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block mb-3">{t("details.repairJourney")}</span>
                  <div className="space-y-3.5 pl-2 border-l border-[#DCE7F5]">
                    {[
                      { key: "reported", label: t("issues.reported"), active: true },
                      { key: "assigned", label: t("issues.assigned"), active: !!issue.assignedTeamId },
                      { key: "accepted", label: t("issues.accepted") || "Accepted", active: ["accepted", "in_progress", "completed"].includes(issue.repairStatus || "") },
                      { key: "in_progress", label: t("issues.in_progress"), active: ["in_progress", "completed"].includes(issue.repairStatus || "") },
                      { key: "completed", label: t("issues.resolved") || "Completed", active: issue.repairStatus === "completed" },
                    ].map((step, idx) => (
                      <div key={idx} className="flex items-center gap-2.5 relative">
                        <span className={`h-2 w-2 rounded-full absolute -left-[13px] border ${
                          step.active 
                            ? "bg-[#5B8DEF] border-[#8AB6F9] shadow-[0_0_8px_rgba(91,141,239,0.5)]" 
                            : "bg-white border-[#DCE7F5]"
                        }`} />
                        <span className={`text-[11px] font-medium ${step.active ? "text-[#1E293B]" : "text-[#94A3B8]"}`}>
                          {step.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {issue.verificationResult && (
                  <div className="mt-4 p-3.5 bg-slate-50 rounded-xl border border-[#DCE7F5] space-y-2 relative overflow-hidden">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6FCF97] bg-[#6FCF97]/10 px-2 py-0.5 rounded border border-[#6FCF97]/20 flex items-center gap-1 font-mono">
                        <svg className="w-3.5 h-3.5 animate-pulse text-[#6FCF97]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                        {t("details.aiVerified")}
                      </span>
                      <span className="text-[10px] text-[#64748B] font-mono">
                        {t("details.verificationConfidence")}: {Math.round(issue.verificationResult.confidence * 100)}%
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs mt-1">
                      <span className="text-[#64748B]">{t("details.aiClassification")}:</span>
                      <span className={`font-bold capitalize ${
                        issue.verificationResult.status === "fixed"
                          ? "text-[#6FCF97]"
                          : issue.verificationResult.status === "partially_fixed"
                          ? "text-[#F2C94C]"
                          : "text-[#EB5757]"
                      }`}>
                        {t(`issues.verificationStatus.${issue.verificationResult.status}`) || issue.verificationResult.status.replace("_", " ")}
                      </span>
                    </div>
                    {issue.verificationResult.feedback && (
                      <p className="text-[#64748B] text-[11px] leading-relaxed italic mt-1 bg-white p-2.5 rounded border border-[#DCE7F5]">
                        &ldquo;{issue.verificationResult.feedback}&rdquo;
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Authority Controls */}
              {isAuthority && !["accepted", "in_progress", "completed"].includes(issue.repairStatus || "") && (
                <div className="pt-4 border-t border-[#DCE7F5] space-y-3">
                  <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">{t("details.assignTeamLabel")}</span>
                  
                  {/* Manual Assignment Selector */}
                  <div className="space-y-2">
                    <select
                      value={selectedTeamId}
                      onChange={(e) => setSelectedTeamId(e.target.value)}
                      className="w-full glass-input rounded-xl px-3 py-2 text-xs text-[#64748B]"
                      disabled={isAssigning}
                    >
                      <option value="">-- {t("details.selectTeam")} --</option>
                      {repairTeams.map((team) => (
                        <option key={team.uid} value={team.uid}>
                          {team.displayName} ({team.skills?.join(", ") || "No skills Listed"})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => handleAssign(selectedTeamId)}
                      disabled={isAssigning || !selectedTeamId}
                      className="w-full py-2 bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                    >
                      {isAssigning ? t("details.assigning") : t("details.assignBtn")}
                    </button>
                  </div>

                  {/* Auto-Assignment Button */}
                  <div className="text-center text-xs text-[#64748B] font-medium py-1">OR</div>
                  <button
                    onClick={() => handleAssign()}
                    disabled={isAssigning}
                    className="w-full py-2 bg-slate-50 border border-[#DCE7F5] hover:bg-[#F8FBFF] text-[#5B8DEF] font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                  >
                    {isAssigning ? t("details.calculating") : t("details.smartDispatch")}
                  </button>
                </div>
              )}

              {/* Authority Verification Trigger */}
              {isAuthority && issue.repairStatus === "completed" && !issue.verificationResult && (
                <div className="pt-4 border-t border-[#DCE7F5] space-y-3">
                  <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">{t("details.verificationTitle")}</span>
                  <button
                    onClick={async () => {
                      if (!issue.repairId) return;
                      setIsAssigning(true);
                      try {
                        await fetchWithAuth(`/api/repairs/${issue.repairId}/verify`, { method: "POST" });
                        await fetchIssueDetails();
                      } catch (err: unknown) {
                        alert(err instanceof Error ? err.message : "Error verifying repair");
                      } finally {
                        setIsAssigning(false);
                      }
                    }}
                    disabled={isAssigning}
                    className="w-full py-2 bg-slate-50 border border-[#DCE7F5] hover:bg-[#F8FBFF] text-[#5B8DEF] font-bold text-xs rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <svg className="w-3.5 h-3.5 animate-bounce text-[#5B8DEF]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                    {isAssigning ? t("details.verifying") : t("details.runVerification")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
