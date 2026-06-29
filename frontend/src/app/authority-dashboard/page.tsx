"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { fetchWithAuth } from "@/lib/api";
import Link from "next/link";
import dynamic from "next/dynamic";

const HeatmapView = dynamic(() => import("@/components/HeatmapView"), { ssr: false });

interface OverviewData {
  totalIssues: number;
  openIssues: number;
  inProgressIssues: number;
  resolvedIssues: number;
  criticalIssues: number;
  averageResolutionTime: number | null;
  verificationRate: number;
  repairCompletionRate: number;
  activeRepairTeams: number;
}

interface IssuesData {
  byCategory: Record<string, number>;
  bySeverity: Record<string, number>;
  creationTrend: { date: string; count: number }[];
  recentIssues: {
    id: string;
    title: string;
    category: string;
    severity: string;
    status: string;
    priorityScore: number;
    assignedTeam: string | null;
  }[];
  criticalIssuesList: {
    id: string;
    title: string;
    severity: string;
    priority: number;
    timePending: string;
  }[];
}

interface RepairsData {
  resolutionTrend: { date: string; count: number }[];
  verificationTrend: { date: string; verifiedCount: number; totalCount: number }[];
  repairTeamPerformance: {
    teamName: string;
    completedRepairs: number;
    averageResolutionTimeHours: number;
    currentWorkload: number;
  }[];
  recentActivities: {
    timestamp: string;
    event: string;
    user: string;
    issue: string;
  }[];
}

interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
  title: string;
  category: string;
  severity: string;
  status: string;
  reportedAt: string;
}

export default function AuthorityDashboardPage() {
  return (
    <ProtectedRoute>
      <AuthorityDashboardContent />
    </ProtectedRoute>
  );
}

function AuthorityDashboardContent() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // States
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [issuesData, setIssuesData] = useState<IssuesData | null>(null);
  const [repairsData, setRepairsData] = useState<RepairsData | null>(null);
  const [heatmapPoints, setHeatmapPoints] = useState<HeatmapPoint[]>([]);

  // Filter States for Heatmap
  const [filterCategory, setFilterCategory] = useState("");
  const [filterSeverity, setFilterSeverity] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDateRange, setFilterDateRange] = useState(""); // "", "today", "week", "month"

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [over, iss, rep, heat] = await Promise.all([
        fetchWithAuth("/api/analytics/overview"),
        fetchWithAuth("/api/analytics/issues"),
        fetchWithAuth("/api/analytics/repairs"),
        fetchWithAuth("/api/analytics/heatmap"),
      ]);
      setOverview(over);
      setIssuesData(iss);
      setRepairsData(rep);
      setHeatmapPoints(heat);
    } catch (err: unknown) {
      console.error("Error loading analytics data:", err);
      setError("Failed to fetch administrative analytics. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "authority") {
      loadData();
    }
  }, [user]);

  if (user?.role !== "authority") {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-2xl max-w-md shadow-2xl">
          <div className="h-14 w-14 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-500 flex items-center justify-center mx-auto mb-4 animate-bounce">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-zinc-400 text-sm mb-6">
            Only authorized municipal agency officers can access this command center. Your current role is <strong className="capitalize text-zinc-300">{user?.role || "unknown"}</strong>.
          </p>
          <Link href="/dashboard" className="px-5 py-2.5 bg-zinc-800 border border-zinc-700 hover:bg-zinc-750 text-white font-semibold rounded-xl transition-all">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  // Filter Heatmap Points in memory
  const filteredPoints = heatmapPoints.filter((point) => {
    if (filterCategory && point.category !== filterCategory) return false;
    if (filterSeverity && point.severity !== filterSeverity) return false;
    if (filterStatus && point.status !== filterStatus) return false;

    if (filterDateRange && point.reportedAt) {
      const reportDate = new Date(point.reportedAt);
      const now = new Date();
      const diffTime = Math.abs(now.getTime() - reportDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (filterDateRange === "today" && diffDays > 1) return false;
      if (filterDateRange === "week" && diffDays > 7) return false;
      if (filterDateRange === "month" && diffDays > 30) return false;
    }
    return true;
  });

  // Render SVG Line Chart Helper
  const renderLineChart = (data: { label: string; value: number }[], colorHex: string) => {
    if (!data || data.length === 0) return null;
    const width = 500;
    const height = 150;
    const padding = 20;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;

    const maxVal = Math.max(...data.map((d) => d.value), 1);
    const points = data
      .map((d, idx) => {
        const x = padding + (idx / Math.max(data.length - 1, 1)) * chartWidth;
        const y = padding + chartHeight - (d.value / maxVal) * chartHeight;
        return `${x},${y}`;
      })
      .join(" ");

    const areaPoints = `
      ${padding},${padding + chartHeight} 
      ${points} 
      ${padding + chartWidth},${padding + chartHeight}
    `;

    return (
      <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <linearGradient id={`grad-${colorHex}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colorHex} stopOpacity="0.4" />
            <stop offset="100%" stopColor={colorHex} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {/* Grid lines */}
        <line x1={padding} y1={padding} x2={padding + chartWidth} y2={padding} stroke="#27272a" strokeWidth="0.5" />
        <line x1={padding} y1={padding + chartHeight / 2} x2={padding + chartWidth} y2={padding + chartHeight / 2} stroke="#27272a" strokeWidth="0.5" />
        <line x1={padding} y1={padding + chartHeight} x2={padding + chartWidth} y2={padding + chartHeight} stroke="#27272a" strokeWidth="1" />

        {/* Shaded Area */}
        <polygon points={areaPoints} fill={`url(#grad-${colorHex})`} />

        {/* Trend Line */}
        <polyline fill="none" stroke={colorHex} strokeWidth="3" strokeLinecap="round" points={points} className="drop-shadow-[0_2px_8px_rgba(99,102,241,0.3)]" />

        {/* Nodes */}
        {data.map((d, idx) => {
          const x = padding + (idx / Math.max(data.length - 1, 1)) * chartWidth;
          const y = padding + chartHeight - (d.value / maxVal) * chartHeight;
          return (
            <circle
              key={idx}
              cx={x}
              cy={y}
              r="4"
              fill="#18181b"
              stroke={colorHex}
              strokeWidth="2"
              className="hover:r-6 cursor-pointer transition-all"
            />
          );
        })}
      </svg>
    );
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans relative overflow-x-hidden">
      {/* Glow Rings */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-rose-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Navigation Header */}
      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-rose-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-rose-500/20">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-zinc-300">
              Community Hero Command
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="text-xs bg-rose-500/10 border border-rose-500/20 text-rose-400 font-bold px-3 py-1 rounded-full uppercase tracking-wider hidden sm:inline-block">
              Municipal Operations Authority
            </span>
            <button
              onClick={loadData}
              className="p-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white rounded-xl transition-all"
              title="Refresh Analytics"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H18.2" />
              </svg>
            </button>
            <Link
              href="/dashboard"
              className="px-4 py-2 text-xs font-semibold bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 rounded-xl transition-all"
            >
              Standard Portal
            </Link>
          </div>
        </div>
      </header>

      {/* Main Administrative Dashboard Grid */}
      <main className="max-w-7xl mx-auto px-6 py-12 flex-grow w-full z-10 space-y-10">
        <div>
          <span className="px-3 py-1 rounded-full text-[10px] font-bold tracking-widest bg-rose-500/10 border border-rose-500/20 text-rose-455 uppercase">
            Administrative Console
          </span>
          <h1 className="text-3xl font-extrabold text-white mt-3 tracking-tight">
            City Analytics Command Center
          </h1>
          <p className="text-zinc-450 text-sm mt-1">
            Real-time geospatial distributions, resolution metrics, and dispatch workloads.
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 text-zinc-500 gap-3">
            <svg className="animate-spin h-8 w-8 text-rose-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="text-xs font-semibold tracking-wider uppercase text-zinc-400">Loading City telemetry...</span>
          </div>
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-500/5 border border-rose-500/10 text-center py-12">
            <p className="text-rose-400 text-sm mb-4">{error}</p>
            <button onClick={loadData} className="px-5 py-2.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/20 text-rose-400 font-bold rounded-xl text-xs transition-all">
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            {/* 1. KPI CARDS SECTION */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[
                { title: "Total Issues", value: overview?.totalIssues, desc: "Cumulative reports filed" },
                { title: "Open Issues", value: overview?.openIssues, desc: "Pending resolution action", highlight: true },
                { title: "In Progress", value: overview?.inProgressIssues, desc: "Crews actively dispatched" },
                { title: "Resolved Issues", value: overview?.resolvedIssues, desc: "Repairs closed & fixed" },
                { title: "Critical Issues", value: overview?.criticalIssues, desc: "High priority risk factors", alert: (overview?.criticalIssues || 0) > 0 },
                { title: "Avg Resolution Time", value: overview?.averageResolutionTime ? `${overview.averageResolutionTime}h` : "N/A", desc: "Hours from assign to complete" },
                { title: "AI Verification Rate", value: overview?.verificationRate ? `${Math.round(overview.verificationRate * 100)}%` : "0%", desc: "Completed repairs verified" },
                { title: "Active Teams", value: overview?.activeRepairTeams, desc: "Crews in maintenance pool" },
              ].map((kpi, idx) => (
                <div
                  key={idx}
                  className={`p-6 rounded-2xl border transition-all duration-300 hover:border-zinc-700 bg-zinc-900/35 backdrop-blur-sm flex flex-col justify-between ${
                    kpi.alert 
                      ? "border-rose-500/20 shadow-[0_0_12px_rgba(244,63,94,0.05)]" 
                      : kpi.highlight 
                      ? "border-indigo-500/20" 
                      : "border-zinc-800/80"
                  }`}
                >
                  <div>
                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">{kpi.title}</span>
                    <span className={`text-3xl font-extrabold tracking-tight mt-2 block ${
                      kpi.alert 
                        ? "text-rose-400" 
                        : kpi.highlight 
                        ? "text-indigo-400" 
                        : "text-white"
                    }`}>
                      {kpi.value}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-450 mt-3 block border-t border-zinc-900 pt-2.5">{kpi.desc}</span>
                </div>
              ))}
            </div>

            {/* 2. CHARTS SECTION */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Category Split Card */}
              <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">Issues by Category</h3>
                  <p className="text-zinc-500 text-xs">Distribution of reported infrastructure failure points.</p>
                </div>
                <div className="space-y-4">
                  {issuesData &&
                    Object.entries(issuesData.byCategory).map(([cat, count]) => {
                      const percentage = overview?.totalIssues ? (count / overview.totalIssues) * 100 : 0;
                      return (
                        <div key={cat} className="space-y-1.5">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="capitalize text-zinc-350">{cat.replace("_", " ")}</span>
                            <span className="text-zinc-450">{count} issues ({Math.round(percentage)}%)</span>
                          </div>
                          <div className="h-2 w-full bg-zinc-950 rounded-full overflow-hidden border border-zinc-900">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-indigo-500 shadow-[0_0_8px_rgba(244,63,94,0.3)] transition-all duration-500"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Severity Split & Creation Trend */}
              <div className="flex flex-col gap-8">
                {/* Severity Splits */}
                <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-6">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Issues by Severity</h3>
                    <p className="text-zinc-500 text-xs">Dispatch urgency categorizations.</p>
                  </div>
                  {issuesData && (
                    <div className="flex justify-around items-end h-32 pt-2">
                      {Object.entries(issuesData.bySeverity).map(([sev, count]) => {
                        const maxCount = Math.max(...Object.values(issuesData.bySeverity), 1);
                        const heightPercent = (count / maxCount) * 100;
                        const colorClass =
                          sev === "critical"
                            ? "from-rose-500 to-rose-600 shadow-[0_0_12px_rgba(244,63,94,0.3)]"
                            : sev === "high"
                            ? "from-orange-500 to-orange-600 shadow-[0_0_12px_rgba(249,115,22,0.3)]"
                            : sev === "medium"
                            ? "from-amber-500 to-amber-600 shadow-[0_0_12px_rgba(245,158,11,0.3)]"
                            : "from-emerald-500 to-emerald-600 shadow-[0_0_12px_rgba(16,185,129,0.3)]";
                        return (
                          <div key={sev} className="flex flex-col items-center gap-2 w-16">
                            <span className="text-[10px] font-mono text-zinc-400 font-bold">{count}</span>
                            <div className="w-6 bg-zinc-950 rounded-t border border-zinc-900 h-20 flex items-end">
                              <div
                                className={`w-full rounded-t bg-gradient-to-t ${colorClass} transition-all duration-500`}
                                style={{ height: `${heightPercent}%` }}
                              />
                            </div>
                            <span className="text-[9px] uppercase font-extrabold text-zinc-500 tracking-wider capitalize">{sev}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Creation Trend Line Chart */}
                <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Issue Creation Trend</h3>
                    <p className="text-zinc-500 text-xs">Number of reported issues daily over the last 14 days.</p>
                  </div>
                  <div className="h-32 flex items-center justify-center">
                    {issuesData &&
                      renderLineChart(
                        issuesData.creationTrend.map((d) => ({
                          label: d.date.substring(5),
                          value: d.count,
                        })),
                        "#6366f1"
                      )}
                  </div>
                </div>
              </div>
            </div>

            {/* Additional Trends: Resolution & Verification */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Resolution Trend Chart */}
              <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">Resolution Trend</h3>
                  <p className="text-zinc-500 text-xs">Daily repair completion rates (last 14 days).</p>
                </div>
                <div className="h-32 flex items-center justify-center">
                  {repairsData &&
                    renderLineChart(
                      repairsData.resolutionTrend.map((d) => ({
                        label: d.date.substring(5),
                        value: d.count,
                      })),
                      "#10b981"
                    )}
                </div>
              </div>

              {/* Verification Trend Chart */}
              <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">Verification Trend</h3>
                  <p className="text-zinc-500 text-xs">AI Verification scans conducted on completed repairs.</p>
                </div>
                <div className="h-32 flex items-center justify-center">
                  {repairsData &&
                    renderLineChart(
                      repairsData.verificationTrend.map((d) => ({
                        label: d.date.substring(5),
                        value: d.verifiedCount,
                      })),
                      "#ec4899"
                    )}
                </div>
              </div>
            </div>

            {/* 3. HEATMAP SECTION */}
            <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">Heatmap of Issue Density</h3>
                  <p className="text-zinc-500 text-xs">Geospatial distribution weighting and density clusters.</p>
                </div>

                {/* Map Filters Panel */}
                <div className="flex flex-wrap gap-3">
                  {/* Category Filter */}
                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">All Categories</option>
                    <option value="pothole">Potholes</option>
                    <option value="garbage">Garbage & Waste</option>
                    <option value="water_leakage">Water Leakages</option>
                    <option value="streetlight_failure">Streetlight Failures</option>
                    <option value="damaged_road">Damaged Roads</option>
                    <option value="fallen_tree">Fallen Trees</option>
                    <option value="public_hazard">Public Hazards</option>
                  </select>

                  {/* Severity Filter */}
                  <select
                    value={filterSeverity}
                    onChange={(e) => setFilterSeverity(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">All Severities</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>

                  {/* Status Filter */}
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">All Statuses</option>
                    <option value="reported">Reported</option>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>

                  {/* Date Filter */}
                  <select
                    value={filterDateRange}
                    onChange={(e) => setFilterDateRange(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">All Dates</option>
                    <option value="today">Today</option>
                    <option value="week">Past Week</option>
                    <option value="month">Past Month</option>
                  </select>
                </div>
              </div>

              {/* Leaflet Heatmap container */}
              <div className="relative">
                <HeatmapView points={filteredPoints} />
                <div className="absolute bottom-4 left-4 z-10 bg-zinc-950/90 border border-zinc-800 rounded-xl p-3 text-[10px] space-y-1.5 backdrop-blur-md">
                  <span className="font-bold text-zinc-400 block mb-1">DENSITY INDEX</span>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
                    <span className="text-zinc-300">Pothole density</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#eab308]" />
                    <span className="text-zinc-300">Garbage accumulation</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#3b82f6]" />
                    <span className="text-zinc-300">Water main leak</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#a855f7]" />
                    <span className="text-zinc-300">Streetlight failures</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. TABLES SECTION */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
              {/* Recent Issues Table */}
              <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Recent Issues</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-900 text-zinc-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">Title</th>
                        <th className="pb-3">Category</th>
                        <th className="pb-3">Severity</th>
                        <th className="pb-3">Status</th>
                        <th className="pb-3">Priority</th>
                        <th className="pb-3">Assigned Crew</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {issuesData?.recentIssues.map((issue) => (
                        <tr key={issue.id} className="hover:bg-zinc-900/20 transition-colors">
                          <td className="py-3 font-semibold text-zinc-200">
                            <Link href={`/issues/${issue.id}`} className="hover:text-indigo-400 transition-colors">
                              {issue.title}
                            </Link>
                          </td>
                          <td className="py-3 capitalize text-zinc-400">{issue.category.replace("_", " ")}</td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border capitalize ${
                              issue.severity === "critical" 
                                ? "bg-rose-500/10 border-rose-500/20 text-rose-455"
                                : issue.severity === "high"
                                ? "bg-orange-500/10 border-orange-500/20 text-orange-455"
                                : issue.severity === "medium"
                                ? "bg-amber-500/10 border-amber-500/20 text-amber-455"
                                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-455"
                            }`}>
                              {issue.severity}
                            </span>
                          </td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-900 border border-zinc-800 text-zinc-400 uppercase tracking-wider">
                              {issue.status}
                            </span>
                          </td>
                          <td className="py-3 font-mono font-bold text-indigo-400">{issue.priorityScore}</td>
                          <td className="py-3 text-zinc-400">{issue.assignedTeam || <span className="text-zinc-600 italic">None</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Critical Pending Issues */}
              <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold text-rose-400 uppercase tracking-wider">Critical Pending Issues</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-900 text-zinc-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">Title</th>
                        <th className="pb-3">Severity</th>
                        <th className="pb-3">Priority Score</th>
                        <th className="pb-3">Time Pending</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {issuesData?.criticalIssuesList.map((crit) => (
                        <tr key={crit.id} className="hover:bg-zinc-900/20 transition-colors">
                          <td className="py-3 font-semibold text-zinc-200">
                            <Link href={`/issues/${crit.id}`} className="hover:text-rose-400 transition-colors">
                              {crit.title}
                            </Link>
                          </td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold border border-rose-500/30 text-rose-400 bg-rose-500/10 uppercase">
                              {crit.severity}
                            </span>
                          </td>
                          <td className="py-3 font-mono font-bold text-rose-400">{crit.priority}</td>
                          <td className="py-3 text-zinc-450 font-mono">{crit.timePending}</td>
                        </tr>
                      ))}
                      {issuesData?.criticalIssuesList.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-zinc-500 italic">
                            No critical issues currently pending!
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
              {/* Repair Team Performance Leaderboard */}
              <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Top Repair Teams</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-900 text-zinc-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">Team Name</th>
                        <th className="pb-3">Completed Repairs</th>
                        <th className="pb-3">Avg Resolution Time</th>
                        <th className="pb-3">Current Workload</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {repairsData?.repairTeamPerformance.map((team, idx) => (
                        <tr key={idx} className="hover:bg-zinc-900/20 transition-colors">
                          <td className="py-3 font-semibold text-zinc-200">{team.teamName}</td>
                          <td className="py-3 font-mono text-zinc-400">{team.completedRepairs}</td>
                          <td className="py-3 font-mono text-zinc-450">
                            {team.averageResolutionTimeHours > 0 
                              ? `${team.averageResolutionTimeHours.toFixed(1)}h` 
                              : "N/A"}
                          </td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              team.currentWorkload >= 3 
                                ? "bg-rose-500/10 border-rose-500/20 text-rose-455"
                                : team.currentWorkload > 0
                                ? "bg-amber-500/10 border-amber-500/20 text-amber-455"
                                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-455"
                            }`}>
                              {team.currentWorkload} active tasks
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Activities */}
              <div className="p-6 rounded-2xl bg-zinc-900/35 border border-zinc-800/80 backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Recent Activity Log</h3>
                <div className="overflow-x-auto max-h-[300px] pr-2">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-900 text-zinc-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">Timestamp</th>
                        <th className="pb-3">Event</th>
                        <th className="pb-3">User</th>
                        <th className="pb-3">Issue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {repairsData?.recentActivities.map((act, idx) => (
                        <tr key={idx} className="hover:bg-zinc-900/20 transition-colors">
                          <td className="py-2.5 font-mono text-zinc-500 text-[10px]">
                            {new Date(act.timestamp).toLocaleString()}
                          </td>
                          <td className="py-2.5 text-zinc-300 font-medium">{act.event}</td>
                          <td className="py-2.5 text-zinc-450">{act.user}</td>
                          <td className="py-2.5 text-zinc-400 italic line-clamp-1 max-w-[200px]" title={act.issue}>
                            {act.issue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 bg-zinc-950 py-6 text-center text-xs text-zinc-650">
        &copy; {new Date().getFullYear()} Community Hero Command Console • Authority Hub
      </footer>
    </div>
  );
}
