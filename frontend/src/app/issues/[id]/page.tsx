"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { fetchWithAuth } from "@/lib/api";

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
  { value: "low", label: "Low", color: "border-emerald-500 text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/10" },
  { value: "medium", label: "Medium", color: "border-amber-500 text-amber-400 bg-amber-500/5 hover:bg-amber-500/10" },
  { value: "high", label: "High", color: "border-orange-500 text-orange-400 bg-orange-500/5 hover:bg-orange-500/10" },
  { value: "critical", label: "Critical", color: "border-rose-500 text-rose-400 bg-rose-500/5 hover:bg-rose-500/10" },
];

export default function IssueDetailPage() {
  return (
    <ProtectedRoute>
      <IssueDetailContent />
    </ProtectedRoute>
  );
}

function IssueDetailContent() {
  const router = useRouter();
  const params = useParams();
  const issueId = params.id as string;
  const { user } = useAuth();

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
        return "bg-rose-500/10 border-rose-500/30 text-rose-400";
      case "high":
        return "bg-orange-500/10 border-orange-500/30 text-orange-400";
      case "medium":
        return "bg-amber-500/10 border-amber-500/30 text-amber-400";
      default: // low
        return "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
    }
  };

  const getCategoryLabel = (cat: string) => {
    const found = CATEGORIES.find(c => c.value === cat);
    return found ? found.label : cat;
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
      <div className="min-h-screen bg-zinc-955 flex flex-col items-center justify-center text-zinc-100 font-sans">
        <div className="h-12 w-12 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin"></div>
        <p className="text-zinc-500 text-sm mt-4">Loading report details...</p>
      </div>
    );
  }

  if (error && !issue) {
    return (
      <div className="min-h-screen bg-zinc-955 text-zinc-100 flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 max-w-md mb-6">
          <p className="font-semibold">Error Loading Issue</p>
          <p className="text-sm mt-1">{error}</p>
        </div>
        <button
          onClick={() => router.push("/issues")}
          className="px-5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-sm font-semibold"
        >
          Back to Issues
        </button>
      </div>
    );
  }

  if (!issue) return null;

  const isOwner = user?.uid === issue.reportedBy;
  const isAuthority = user?.role === "authority";
  const canDelete = isOwner || isAuthority;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans pb-16 relative overflow-x-hidden">
      {/* Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => router.push("/issues")} 
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path>
              </svg>
            </button>
            <span className="font-bold text-lg text-white">Issue Details</span>
          </div>

          <div className="flex items-center gap-3">
            {canDelete && !isEditing && (
              <button
                onClick={() => setConfirmDelete(true)}
                className="px-4 py-2 text-xs font-semibold text-rose-400 hover:text-white bg-rose-500/5 hover:bg-rose-500/25 border border-rose-500/25 rounded-xl transition-all"
              >
                Delete
              </button>
            )}
            {isOwner && !isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="px-4 py-2 text-xs font-semibold text-indigo-400 hover:text-white bg-indigo-500/5 hover:bg-indigo-500/25 border border-indigo-500/25 rounded-xl transition-all"
              >
                Edit
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-6 mt-8 relative z-10">
        {/* Error alert */}
        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm mb-6 flex items-start gap-3">
            <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
            </svg>
            <div>{error}</div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {confirmDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
            <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
              <h3 className="text-lg font-bold text-white mb-2">Delete Issue Report?</h3>
              <p className="text-zinc-400 text-sm mb-6">
                Are you sure you want to delete this issue? This action is permanent and cannot be undone.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-xs font-semibold"
                  disabled={isDeleting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-lg shadow-rose-600/20 flex items-center gap-1.5"
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Deleting...
                    </>
                  ) : (
                    "Confirm Delete"
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {isEditing ? (
          /* ================= EDIT MODE FORM ================= */
          <form onSubmit={handleUpdate} className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-8 backdrop-blur-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Edit Report</h2>
              <p className="text-xs text-zinc-500">Modify the issue parameters below.</p>
            </div>

            <div>
              <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Issue Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                disabled={isSaving}
              />
            </div>

            <div>
              <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Description</label>
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                rows={5}
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                disabled={isSaving}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors text-zinc-300"
                  disabled={isSaving}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value} className="bg-zinc-950">
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Severity Level</label>
                <div className="grid grid-cols-4 gap-2 h-11">
                  {SEVERITIES.map((sev) => (
                    <button
                      key={sev.value}
                      type="button"
                      onClick={() => setEditSeverity(sev.value)}
                      className={`h-full rounded-xl text-[11px] font-bold border transition-all ${
                        editSeverity === sev.value
                          ? sev.color.split(" hover:")[0] + " border-2"
                          : "bg-zinc-950/60 border-zinc-800 text-zinc-500 hover:text-zinc-350"
                      }`}
                      disabled={isSaving}
                    >
                      {sev.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Location Address</label>
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                disabled={isSaving}
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-850 hover:bg-zinc-800 text-sm font-semibold"
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-750 text-white font-semibold text-sm shadow-lg shadow-indigo-500/20 active:scale-[0.98] transition-all flex items-center gap-1.5"
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Saving...
                  </>
                ) : (
                  "Save Changes"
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
                <div className="rounded-2xl border border-zinc-800/80 overflow-hidden bg-zinc-900/10 max-h-[360px] relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={issue.mediaUrls[0]}
                    alt={issue.title}
                    className="w-full h-full object-cover max-h-[360px] min-h-[220px]"
                  />
                  <div className="absolute bottom-4 right-4 px-2.5 py-1 rounded bg-black/60 border border-zinc-800 text-[10px] text-zinc-400 font-semibold">
                    1 of {issue.mediaUrls.length} Media Attached
                  </div>
                </div>
              )}

              {/* Core Details Block */}
              <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-5">
                <div>
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 uppercase tracking-wider">
                      {getCategoryLabel(issue.category)}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize ${getSeverityBadge(issue.severity)}`}>
                      {issue.severity} Severity
                    </span>
                    <span className="px-2.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-[10px] text-zinc-400 uppercase font-mono tracking-widest ml-auto">
                      {issue.status}
                    </span>
                  </div>

                  {/* Dynamic Phase 6 Badges */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    {issue.verificationScore >= 50 && (
                      <span className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5 animate-pulse">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                        Verified Community Issue
                      </span>
                    )}
                    {issue.priorityScore >= 75 && (
                      <span className="px-2.5 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500"></span>
                        Critical Priority
                      </span>
                    )}
                    {issue.priorityScore >= 50 && issue.priorityScore < 75 && (
                      <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
                        High Priority
                      </span>
                    )}
                  </div>

                  <h1 className="text-2xl font-bold text-white">{issue.title}</h1>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Description</span>
                  <p className="text-zinc-350 text-sm leading-relaxed whitespace-pre-wrap">{issue.description}</p>
                </div>

                <div className="pt-4 border-t border-zinc-950/80 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-zinc-400">
                  <div className="flex items-start gap-2">
                    <svg className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                    </svg>
                    <div>
                      <span className="font-bold text-zinc-500 uppercase text-[9px] tracking-wider block">Location Address</span>
                      <span className="text-zinc-300 font-medium">{issue.location.address}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <svg className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                    </svg>
                    <div>
                      <span className="font-bold text-zinc-500 uppercase text-[9px] tracking-wider block">Reported On</span>
                      <span className="text-zinc-300 font-medium">{formatDate(issue.reportedAt)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Updates Timeline Block */}
              <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    Updates Timeline ({issue.updates?.length || 0})
                  </h3>
                  
                  {/* Add Update Button (Available to authority, repair_team, or owner) */}
                  {(isOwner || isAuthority || user?.role === "repair_team") && (
                    <button
                      onClick={() => setShowUpdateForm(!showUpdateForm)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/25 border border-indigo-500/20 text-[11px] font-bold text-indigo-400 transition-colors"
                    >
                      {showUpdateForm ? "Cancel Update" : "Add Update"}
                    </button>
                  )}
                </div>

                {showUpdateForm && (
                  <form onSubmit={handleAddUpdate} className="space-y-4 bg-zinc-950/40 p-4 border border-zinc-800 rounded-xl">
                    <div>
                      <label className="block text-zinc-400 text-[10px] font-bold uppercase tracking-wider mb-2">Update Message</label>
                      <textarea
                        value={updateText}
                        onChange={(e) => setUpdateText(e.target.value)}
                        placeholder="Provide details about actions taken or progress..."
                        rows={3}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                        required
                        minLength={5}
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 text-[10px] font-bold uppercase tracking-wider mb-2">Change Status (Optional)</label>
                      <select
                        value={updateStatus}
                        onChange={(e) => setUpdateStatus(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-zinc-350 focus:outline-none focus:border-indigo-500 transition-colors"
                      >
                        <option value="">Keep current status ({issue.status})</option>
                        <option value="reported">Reported</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmittingUpdate}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-750 text-white text-xs font-bold transition-all disabled:opacity-50"
                    >
                      {isSubmittingUpdate ? "Posting..." : "Post Update"}
                    </button>
                  </form>
                )}

                {/* Timeline display */}
                {!issue.updates || issue.updates.length === 0 ? (
                  <p className="text-xs text-zinc-550 italic py-2">No updates recorded for this issue yet.</p>
                ) : (
                  <div className="relative border-l-2 border-zinc-800 ml-3 pl-6 space-y-6 py-2">
                    {issue.updates.map((upd) => (
                      <div key={upd.id} className="relative">
                        {/* Dot indicator */}
                        <span className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-indigo-500 bg-zinc-950 flex items-center justify-center">
                          <span className="h-1 w-1 rounded-full bg-indigo-500"></span>
                        </span>
                        
                        <div className="bg-zinc-950/40 border border-zinc-800 rounded-xl p-4">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[10px] font-bold text-zinc-400">{upd.userName}</span>
                            <span className="text-[9px] text-zinc-500 font-mono">{formatDate(upd.createdAt)}</span>
                          </div>
                          <p className="text-xs text-zinc-300">{upd.updateText}</p>
                          {upd.status && (
                            <span className="inline-block mt-2 px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-[9px] text-indigo-400 font-bold uppercase font-mono">
                              Status: {upd.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Comments Section */}
              <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-zinc-800 pb-3">
                  <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
                  </svg>
                  Discussion ({comments.length})
                </h3>

                {/* Comment input form */}
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Ask a question or leave feedback..."
                    className="flex-1 bg-zinc-955 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 transition-colors"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingComment || !commentText.trim()}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-750 disabled:bg-zinc-800 text-white text-xs font-bold transition-all"
                  >
                    {isSubmittingComment ? "..." : "Comment"}
                  </button>
                </form>

                {/* Comment list display */}
                {comments.length === 0 ? (
                  <p className="text-xs text-zinc-550 italic py-2">No comments posted yet. Start the conversation!</p>
                ) : (
                  <div className="space-y-3 pt-2">
                    {comments.map((comment) => (
                      <div key={comment.id} className="bg-zinc-950/20 border border-zinc-800/60 rounded-xl p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-zinc-400">{comment.userName}</span>
                          <span className="text-[9px] text-zinc-500 font-mono">{formatDate(comment.createdAt)}</span>
                        </div>
                        <p className="text-xs text-zinc-300 leading-relaxed">{comment.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Information/Metrics Column */}
            <div className="lg:col-span-1 space-y-6">
              {/* Reporter Profile */}
              <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Reporter</h3>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-zinc-950 border border-zinc-800 flex items-center justify-center text-sm font-bold text-indigo-400 font-mono">
                    U
                  </div>
                  <div>
                    <span className="text-sm font-bold text-zinc-200 block">UID Ref:</span>
                    <code className="text-[10px] text-indigo-400 font-mono select-all block mt-0.5 truncate max-w-[140px]">
                      {issue.reportedBy}
                    </code>
                  </div>
                </div>
              </div>

              {/* Civic Parameters (Votes, Priority, etc.) */}
              <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Civic Metadata</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-zinc-950/60 border border-zinc-800 p-3 rounded-xl text-center">
                    <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider block">Votes</span>
                    <span className="text-xl font-bold text-white block mt-1">{issue.votes || 0}</span>
                  </div>
                  <div className="bg-zinc-950/60 border border-zinc-800 p-3 rounded-xl text-center">
                    <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider block">Verification</span>
                    <span className="text-xl font-bold text-white block mt-1">{issue.verificationScore || 0}%</span>
                  </div>
                  <div className="bg-zinc-950/60 border border-zinc-800 p-3 rounded-xl text-center col-span-2">
                    <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider block">Priority Score</span>
                    <span className="text-xl font-bold text-indigo-400 block mt-1">{issue.priorityScore || 0}</span>
                  </div>
                </div>
              </div>

              {/* Support Actions */}
              <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Community Actions</h3>
                
                {isOwner ? (
                  <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center text-xs text-zinc-500 font-medium">
                    You reported this issue
                  </div>
                ) : (
                  <button
                    onClick={handleSupportToggle}
                    disabled={isSupporting}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold border transition-all active:scale-[0.98] ${
                      issue.supportedBy?.includes(user?.uid || "")
                        ? "bg-rose-500/10 hover:bg-rose-500/25 border-rose-500/20 text-rose-455"
                        : "bg-indigo-600 hover:bg-indigo-750 border-transparent text-white"
                    }`}
                  >
                    {isSupporting ? (
                      <span className="flex items-center justify-center gap-1.5">
                        <svg className="animate-spin h-3.5 w-3.5 text-current" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Processing...
                      </span>
                    ) : issue.supportedBy?.includes(user?.uid || "") ? (
                      "Remove Support"
                    ) : (
                      "Support Issue"
                    )}
                  </button>
                )}
              </div>

              {/* Repair System & Assignment */}
              <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Repair & Assignment</h3>
                
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Assigned Crew</span>
                    <span className="text-sm font-semibold text-zinc-200 mt-1 block">
                      {issue.assignedTeamName || "No team assigned yet."}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Repair Status</span>
                    <span className="text-xs font-bold text-indigo-400 mt-1.5 inline-block uppercase bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full">
                      {issue.repairStatus || "unassigned"}
                    </span>
                  </div>

                  {/* Repair status step-by-step timeline */}
                  <div className="pt-2">
                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-3">Repair Journey</span>
                    <div className="space-y-3.5 pl-2 border-l border-zinc-800">
                      {[
                        { label: "Reported", active: true },
                        { label: "Assigned", active: !!issue.assignedTeamId },
                        { label: "Accepted", active: ["accepted", "in_progress", "completed"].includes(issue.repairStatus || "") },
                        { label: "In Progress", active: ["in_progress", "completed"].includes(issue.repairStatus || "") },
                        { label: "Completed", active: issue.repairStatus === "completed" },
                      ].map((step, idx) => (
                        <div key={idx} className="flex items-center gap-2.5 relative">
                          <span className={`h-2 w-2 rounded-full absolute -left-[13px] border ${
                            step.active 
                              ? "bg-indigo-500 border-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.5)]" 
                              : "bg-zinc-950 border-zinc-800"
                          }`} />
                          <span className={`text-[11px] font-medium ${step.active ? "text-zinc-200" : "text-zinc-500"}`}>
                            {step.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {issue.verificationResult && (
                    <div className="mt-4 p-3.5 bg-zinc-950/80 rounded-xl border border-zinc-800 space-y-2 relative overflow-hidden">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-455 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                          <svg className="w-3.5 h-3.5 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          </svg>
                          AI Verified
                        </span>
                        <span className="text-[10px] text-zinc-500 font-mono">
                          Conf: {Math.round(issue.verificationResult.confidence * 100)}%
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs mt-1">
                        <span className="text-zinc-500">AI Classification:</span>
                        <span className={`font-bold capitalize ${
                          issue.verificationResult.status === "fixed"
                            ? "text-emerald-455"
                            : issue.verificationResult.status === "partially_fixed"
                            ? "text-amber-455"
                            : "text-rose-455"
                        }`}>
                          {issue.verificationResult.status.replace("_", " ")}
                        </span>
                      </div>
                      {issue.verificationResult.feedback && (
                        <p className="text-zinc-400 text-[11px] leading-relaxed italic mt-1 bg-zinc-900/40 p-2.5 rounded border border-zinc-900/60">
                          &ldquo;{issue.verificationResult.feedback}&rdquo;
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Authority Controls */}
                {isAuthority && !["accepted", "in_progress", "completed"].includes(issue.repairStatus || "") && (
                  <div className="pt-4 border-t border-zinc-950/80 space-y-3">
                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Assign Crew</span>
                    
                    {/* Manual Assignment Selector */}
                    <div className="space-y-2">
                      <select
                        value={selectedTeamId}
                        onChange={(e) => setSelectedTeamId(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-350 focus:outline-none focus:border-indigo-500 transition-colors"
                        disabled={isAssigning}
                      >
                        <option value="">-- Choose repair crew manually --</option>
                        {repairTeams.map((team) => (
                          <option key={team.uid} value={team.uid}>
                            {team.displayName} ({team.skills?.join(", ") || "No skills Listed"})
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleAssign(selectedTeamId)}
                        disabled={isAssigning || !selectedTeamId}
                        className="w-full py-2 bg-indigo-600 hover:bg-indigo-750 text-white font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                      >
                        {isAssigning ? "Assigning..." : "Assign Selected Crew"}
                      </button>
                    </div>

                    {/* Auto-Assignment Button */}
                    <div className="text-center text-xs text-zinc-500 font-medium py-1">OR</div>
                    <button
                      onClick={() => handleAssign()}
                      disabled={isAssigning}
                      className="w-full py-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-indigo-400 font-bold text-xs rounded-xl transition-all disabled:opacity-50"
                    >
                      {isAssigning ? "Calculating..." : "Smart Auto-Assign"}
                    </button>
                  </div>
                )}

                {/* Authority Verification Trigger */}
                {isAuthority && issue.repairStatus === "completed" && !issue.verificationResult && (
                  <div className="pt-4 border-t border-zinc-950/80 space-y-3">
                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Verification</span>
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
                      className="w-full py-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-indigo-400 font-bold text-xs rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      <svg className="w-3.5 h-3.5 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                      {isAssigning ? "Running AI Check..." : "Run AI Verification"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
