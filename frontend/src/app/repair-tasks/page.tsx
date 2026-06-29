"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { fetchWithAuth } from "@/lib/api";
import Link from "next/link";

interface RepairTask {
  repair: {
    id: string;
    issueId: string;
    assignedTeamId: string;
    assignedAt: string;
    acceptedAt: string | null;
    completedAt: string | null;
    status: "pending" | "accepted" | "in_progress" | "completed" | "rejected";
    beforeImage: string | null;
    afterImage: string | null;
    notes: string;
    verificationResult?: {
      status: "fixed" | "partially_fixed" | "not_fixed";
      feedback: string;
      confidence: number;
      verifiedAt: string;
    } | null;
  };
  issue: {
    id: string;
    title: string;
    description: string;
    category: string;
    severity: string;
    location: {
      address: string;
      lat: number;
      lng: number;
    };
    priorityScore: number;
    verificationScore: number;
  } | null;
}

export default function RepairTasksPage() {
  return (
    <ProtectedRoute>
      <RepairTasksContent />
    </ProtectedRoute>
  );
}

function RepairTasksContent() {
  const { user, logout } = useAuth();
  const [tasks, setTasks] = useState<RepairTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Modals / forms state
  const [selectedTask, setSelectedTask] = useState<RepairTask | null>(null);
  const [modalType, setModalType] = useState<"start" | "complete" | null>(null);
  const [beforeImage, setBeforeImage] = useState("https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=600"); // Mock default
  const [afterImage, setAfterImage] = useState("https://images.unsplash.com/photo-1584467541268-b040f83be3fd?w=600"); // Mock default
  const [completionNotes, setCompletionNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"active" | "history">("active");

  const loadTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchWithAuth("/api/repair-tasks");
      setTasks(data);
    } catch (err: unknown) {
      console.error("Error loading tasks:", err);
      setError("Failed to fetch assigned repair tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "repair_team") {
      loadTasks();
    }
  }, [user]);

  const handleAccept = async (repairId: string) => {
    setActionLoading(true);
    try {
      await fetchWithAuth(`/api/repairs/${repairId}/accept`, { method: "POST" });
      await loadTasks();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error accepting task");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (repairId: string) => {
    if (!confirm("Are you sure you want to reject this repair task? This will return the issue to reported status.")) {
      return;
    }
    setActionLoading(true);
    try {
      await fetchWithAuth(`/api/repairs/${repairId}/reject`, { method: "POST" });
      await loadTasks();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error rejecting task");
    } finally {
      setActionLoading(false);
    }
  };

  const openStartModal = (task: RepairTask) => {
    setSelectedTask(task);
    setModalType("start");
  };

  const openCompleteModal = (task: RepairTask) => {
    setSelectedTask(task);
    setModalType("complete");
    setCompletionNotes("");
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    setActionLoading(true);
    try {
      await fetchWithAuth(`/api/repairs/${selectedTask.repair.id}/start`, {
        method: "POST",
        body: JSON.stringify({ beforeImage }),
      });
      setModalType(null);
      setSelectedTask(null);
      await loadTasks();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error starting task");
    } finally {
      setActionLoading(false);
    }
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    setActionLoading(true);
    try {
      await fetchWithAuth(`/api/repairs/${selectedTask.repair.id}/complete`, {
        method: "POST",
        body: JSON.stringify({ afterImage, notes: completionNotes }),
      });
      setModalType(null);
      setSelectedTask(null);
      await loadTasks();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error completing task");
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerify = async (repairId: string) => {
    setActionLoading(true);
    try {
      await fetchWithAuth(`/api/repairs/${repairId}/verify`, {
        method: "POST"
      });
      await loadTasks();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Error verifying repair");
    } finally {
      setActionLoading(false);
    }
  };

  if (user?.role !== "repair_team") {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-2xl max-w-md shadow-2xl">
          <div className="h-14 w-14 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-500 flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-zinc-400 text-sm mb-6">
            Only registered repair team members can access this dashboard. Your current role is <strong className="capitalize text-zinc-300">{user?.role || "unknown"}</strong>.
          </p>
          <Link href="/dashboard" className="px-5 py-2.5 bg-zinc-800 border border-zinc-700 hover:bg-zinc-750 text-white font-semibold rounded-xl transition-all">
            Return to Main Dashboard
          </Link>
        </div>
      </div>
    );
  }

  // Filter tasks based on selected tab
  const filteredTasks = tasks.filter((t) => {
    const isHistory = ["completed", "rejected"].includes(t.repair.status);
    return activeTab === "active" ? !isHistory : isHistory;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "in_progress":
        return "bg-blue-500/10 border-blue-500/30 text-blue-400";
      case "accepted":
        return "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
      case "completed":
        return "bg-zinc-500/15 border-zinc-500/20 text-zinc-300";
      case "rejected":
        return "bg-rose-500/10 border-rose-500/30 text-rose-400";
      default: // pending
        return "bg-amber-500/10 border-amber-500/30 text-amber-400 animate-pulse";
    }
  };

  const getPriorityBadge = (score: number) => {
    if (score >= 80) return "bg-red-500/15 border-red-500/30 text-red-400";
    if (score >= 50) return "bg-orange-500/15 border-orange-500/30 text-orange-400";
    return "bg-zinc-500/10 border-zinc-800 text-zinc-400";
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans relative overflow-x-hidden">
      {/* Background Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
              </svg>
            </div>
            <span className="font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-zinc-300">
              Community Hero AI
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-semibold text-zinc-200">{user?.displayName}</span>
              <span className="text-xs text-zinc-500">Repair Team Member</span>
            </div>
            <button
              onClick={logout}
              className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="max-w-6xl mx-auto px-6 py-12 flex-grow w-full z-10">
        {/* Page title */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <span className="px-3 py-1 rounded-full text-[10px] font-bold tracking-widest bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 uppercase">
              Field Operations
            </span>
            <h1 className="text-3xl font-extrabold text-white mt-3 tracking-tight">
              Repair Crew Dashboard
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Manage work orders, record field progress, and submit before/after repair completions.
            </p>
          </div>
          
          {/* Navigation Links */}
          <div className="flex items-center gap-3">
            <Link href="/issues" className="px-4 py-2 text-xs font-semibold bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white rounded-xl transition-all">
              View Map & All Issues
            </Link>
            <button 
              onClick={loadTasks} 
              className="p-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white rounded-xl transition-all"
              title="Refresh"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H18.2" />
              </svg>
            </button>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex border-b border-zinc-850 mb-8">
          <button
            onClick={() => setActiveTab("active")}
            className={`py-3 px-6 text-sm font-semibold border-b-2 transition-all ${
              activeTab === "active"
                ? "border-indigo-500 text-white"
                : "border-transparent text-zinc-450 hover:text-zinc-200"
            }`}
          >
            Assigned Work Orders ({tasks.filter(t => !["completed", "rejected"].includes(t.repair.status)).length})
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`py-3 px-6 text-sm font-semibold border-b-2 transition-all ${
              activeTab === "history"
                ? "border-indigo-500 text-white"
                : "border-transparent text-zinc-450 hover:text-zinc-200"
            }`}
          >
            History & Logs ({tasks.filter(t => ["completed", "rejected"].includes(t.repair.status)).length})
          </button>
        </div>

        {/* Tasks grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
            <svg className="animate-spin h-8 w-8 text-indigo-500 mb-3" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>Retrieving task sheet...</span>
          </div>
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-500/5 border border-rose-500/10 text-center py-10">
            <p className="text-rose-450 text-sm mb-4">{error}</p>
            <button onClick={loadTasks} className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-semibold rounded-xl text-xs transition-all">
              Try Again
            </button>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="p-12 rounded-2xl border border-zinc-850 bg-zinc-900/10 text-center py-20">
            <svg className="w-12 h-12 text-zinc-650 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            <h3 className="text-lg font-bold text-white mb-1">No tasks in this category</h3>
            <p className="text-zinc-500 text-sm max-w-sm mx-auto">
              {activeTab === "active"
                ? "You don't have any pending assignments. Authority officers will allocate orders when needed."
                : "No task logs found."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredTasks.map((t) => (
              <div
                key={t.repair.id}
                className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm flex flex-col justify-between hover:border-zinc-700/60 transition-all duration-300"
              >
                <div>
                  {/* Card top flags */}
                  <div className="flex items-center justify-between mb-4">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${getStatusBadge(t.repair.status)}`}>
                      {t.repair.status.replace("_", " ").toUpperCase()}
                    </span>
                    {t.issue && (
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${getPriorityBadge(t.issue.priorityScore)}`}>
                        Priority: {t.issue.priorityScore}
                      </span>
                    )}
                  </div>

                  {/* Title & Metadata */}
                  {t.issue ? (
                    <>
                      <h3 className="text-lg font-bold text-white line-clamp-1 mb-2">
                        {t.issue.title}
                      </h3>
                      <p className="text-zinc-400 text-xs line-clamp-3 mb-4">
                        {t.issue.description}
                      </p>
                      
                      <div className="space-y-2.5 text-xs text-zinc-350 border-t border-zinc-850 pt-4 mb-4">
                        <div className="flex justify-between">
                          <span className="text-zinc-500">Category:</span>
                          <span className="capitalize font-medium text-zinc-300">{t.issue.category.replace("_", " ")}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">Severity:</span>
                          <span className="capitalize font-medium text-zinc-300">{t.issue.severity}</span>
                        </div>
                        <div className="flex justify-between items-start gap-4">
                          <span className="text-zinc-500 shrink-0">Address:</span>
                          <span className="text-right text-zinc-300 break-all">{t.issue.location.address}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">Assigned At:</span>
                          <span className="text-zinc-350">{new Date(t.repair.assignedAt).toLocaleString()}</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="text-sm text-zinc-500 mb-6 italic">
                      Linked issue details are missing or have been deleted.
                    </div>
                  )}
                </div>

                {/* Actions Panel */}
                <div className="border-t border-zinc-850 pt-4 mt-2">
                  {t.repair.status === "pending" && (
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleAccept(t.repair.id)}
                        disabled={actionLoading}
                        className="flex-1 py-2 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl transition-all disabled:opacity-50"
                      >
                        Accept Task
                      </button>
                      <button
                        onClick={() => handleReject(t.repair.id)}
                        disabled={actionLoading}
                        className="py-2 px-4 bg-transparent hover:bg-zinc-850 border border-zinc-800 text-zinc-400 hover:text-white font-semibold text-xs rounded-xl transition-all disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  {t.repair.status === "accepted" && (
                    <div className="flex gap-3">
                      <button
                        onClick={() => openStartModal(t)}
                        disabled={actionLoading}
                        className="flex-1 py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl transition-all disabled:opacity-50"
                      >
                        Start Repair Works
                      </button>
                      <button
                        onClick={() => handleReject(t.repair.id)}
                        disabled={actionLoading}
                        className="py-2 px-4 bg-transparent hover:bg-zinc-850 border border-zinc-800 text-zinc-400 hover:text-white font-semibold text-xs rounded-xl transition-all disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  {t.repair.status === "in_progress" && (
                    <button
                      onClick={() => openCompleteModal(t)}
                      disabled={actionLoading}
                      className="w-full py-2 px-4 bg-violet-600 hover:bg-violet-700 text-white font-semibold text-xs rounded-xl transition-all disabled:opacity-50"
                    >
                      Complete & Submit Report
                    </button>
                  )}

                  {t.repair.status === "completed" && (
                    <div className="text-xs text-zinc-500 space-y-2 pt-1">
                      {t.repair.notes && (
                        <div>
                          <span className="font-semibold text-zinc-400 block mb-0.5">Crew Notes:</span>
                          <span className="italic">&ldquo;{t.repair.notes}&rdquo;</span>
                        </div>
                      )}
                      <div className="flex gap-4 pt-1">
                        {t.repair.beforeImage && (
                          <a href={t.repair.beforeImage} target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline">
                            Before Image ↗
                          </a>
                        )}
                        {t.repair.afterImage && (
                          <a href={t.repair.afterImage} target="_blank" rel="noreferrer" className="text-violet-400 hover:underline">
                            After Image ↗
                          </a>
                        )}
                      </div>

                      {t.repair.verificationResult ? (
                        <div className="mt-3 p-3 bg-zinc-950 rounded-xl border border-zinc-800 space-y-1.5 relative overflow-hidden">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-450 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                              <svg className="w-3.5 h-3.5 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                              </svg>
                              AI Verified
                            </span>
                            <span className="text-[10px] text-zinc-500 font-mono">
                              Conf: {Math.round(t.repair.verificationResult.confidence * 100)}%
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-xs mt-1">
                            <span className="text-zinc-500">AI Result:</span>
                            <span className={`font-bold capitalize ${
                              t.repair.verificationResult.status === "fixed"
                                ? "text-emerald-450"
                                : t.repair.verificationResult.status === "partially_fixed"
                                ? "text-amber-455"
                                : "text-rose-455"
                            }`}>
                              {t.repair.verificationResult.status.replace("_", " ")}
                            </span>
                          </div>
                          {t.repair.verificationResult.feedback && (
                            <p className="text-zinc-400 text-[11px] leading-relaxed italic mt-1 bg-zinc-900/50 p-2 rounded border border-zinc-900">
                              &ldquo;{t.repair.verificationResult.feedback}&rdquo;
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="mt-3">
                          <button
                            onClick={() => handleVerify(t.repair.id)}
                            disabled={actionLoading}
                            className="w-full py-1.5 px-3 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-indigo-400 hover:text-indigo-300 font-semibold text-xs rounded-lg transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                          >
                            <svg className="w-3.5 h-3.5 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                            </svg>
                            Run AI Verification
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {t.repair.status === "rejected" && (
                    <span className="text-xs text-rose-500/80 italic">Task rejected by crew. Returned to main reports stack.</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modal overlays */}
      {modalType && selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => { setModalType(null); setSelectedTask(null); }}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.0" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {modalType === "start" && (
              <form onSubmit={handleStart}>
                <h2 className="text-lg font-bold text-white mb-2">Record Field Work Start</h2>
                <p className="text-zinc-400 text-xs mb-6">
                  Provide a mock URL or local path for the &ldquo;Before Repair&rdquo; image to record baseline conditions.
                </p>

                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                      Before Image URL / Path
                    </label>
                    <input
                      type="text"
                      required
                      value={beforeImage}
                      onChange={(e) => setBeforeImage(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500 transition-colors"
                      placeholder="e.g. /images/pothole_before.jpg"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => { setModalType(null); setSelectedTask(null); }}
                    className="py-2 px-4 bg-zinc-850 hover:bg-zinc-800 text-zinc-400 hover:text-white text-xs font-semibold rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="py-2 px-5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-50"
                  >
                    {actionLoading ? "Saving..." : "Confirm & Start Work"}
                  </button>
                </div>
              </form>
            )}

            {modalType === "complete" && (
              <form onSubmit={handleComplete}>
                <h2 className="text-lg font-bold text-white mb-2">Submit Repair Completion</h2>
                <p className="text-zinc-400 text-xs mb-6">
                  Specify details regarding resolved state, attach the resolved &ldquo;After Image&rdquo;, and add work log summary notes.
                </p>

                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                      After Image URL / Path
                    </label>
                    <input
                      type="text"
                      required
                      value={afterImage}
                      onChange={(e) => setAfterImage(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500 transition-colors"
                      placeholder="e.g. /images/pothole_after.jpg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                      Completion / Work Notes
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={completionNotes}
                      onChange={(e) => setCompletionNotes(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                      placeholder="Specify work details, concrete used, lighting fixtures replaced..."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => { setModalType(null); setSelectedTask(null); }}
                    className="py-2 px-4 bg-zinc-850 hover:bg-zinc-800 text-zinc-400 hover:text-white text-xs font-semibold rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="py-2 px-5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-50"
                  >
                    {actionLoading ? "Submitting..." : "Submit Completion"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-zinc-900 bg-zinc-950 py-6 text-center text-xs text-zinc-650">
        &copy; {new Date().getFullYear()} Community Hero AI • Phase 7 Repair System Active
      </footer>
    </div>
  );
}
