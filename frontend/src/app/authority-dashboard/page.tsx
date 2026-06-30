"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "@/context/LanguageContext";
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

interface PredictiveHotspots {
  hotspots: {
    lat: number;
    lng: number;
    address: string;
    issueCount: number;
    category: string;
    hotspotScore: number;
    confidenceScore: number;
    reasoning: string;
    severity: string;
  }[];
  confidence: number;
  reasoning: string;
}

interface PredictiveTrends {
  seasonalPatterns: {
    season: string;
    description: string;
    riskLevel: string;
    affectedCategories: string[];
  }[];
  risingCategories: {
    category: string;
    growthRate: number;
    trend: string;
    projectedNextMonth: number;
  }[];
  estimatedWorkload: {
    expectedIssuesNextWeek: number;
    requiredCrewHours: number;
    backlogStatus: string;
  };
  highestRiskZone: {
    name: string;
    lat: number;
    lng: number;
    riskScore: number;
  };
}

import SaaSLayout from "@/components/SaaSLayout";

export default function AuthorityDashboardPage() {
  return (
    <ProtectedRoute>
      <SaaSLayout>
        <AuthorityDashboardContent />
      </SaaSLayout>
    </ProtectedRoute>
  );
}

function AuthorityDashboardContent() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // States
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [issuesData, setIssuesData] = useState<IssuesData | null>(null);
  const [repairsData, setRepairsData] = useState<RepairsData | null>(null);
  const [heatmapPoints, setHeatmapPoints] = useState<HeatmapPoint[]>([]);
  const [predictiveHotspots, setPredictiveHotspots] = useState<PredictiveHotspots | null>(null);
  const [predictiveTrends, setPredictiveTrends] = useState<PredictiveTrends | null>(null);

  // Filter States for Heatmap
  const [filterCategory, setFilterCategory] = useState("");
  const [filterSeverity, setFilterSeverity] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDateRange, setFilterDateRange] = useState(""); // "", "today", "week", "month"

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [over, iss, rep, heat, predHotspots, predTrends] = await Promise.all([
        fetchWithAuth("/api/analytics/overview"),
        fetchWithAuth("/api/analytics/issues"),
        fetchWithAuth("/api/analytics/repairs"),
        fetchWithAuth("/api/analytics/heatmap"),
        fetchWithAuth("/api/predictive/hotspots"),
        fetchWithAuth("/api/predictive/trends"),
      ]);
      setOverview(over);
      setIssuesData(iss);
      setRepairsData(rep);
      setHeatmapPoints(heat);
      setPredictiveHotspots(predHotspots);
      setPredictiveTrends(predTrends);
    } catch (err: unknown) {
      console.error("Error loading analytics data:", err);
      setError("Failed to fetch administrative analytics. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "authority") {
      loadData();
    }
  }, [user, loadData]);

  if (user?.role !== "authority") {
    return (
      <div className="min-h-screen bg-[#0F172A] text-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-slate-900/60 border border-white/5 p-8 rounded-2xl max-w-md shadow-2xl">
          <div className="h-14 w-14 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-500 flex items-center justify-center mx-auto mb-4 animate-bounce">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-slate-400 text-sm mb-6">
            Only authorized municipal agency officers can access this command center. Your current role is <strong className="capitalize text-slate-300">{user?.role || "unknown"}</strong>.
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
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <span className="px-3 py-1 rounded-full text-[10px] font-bold tracking-widest bg-rose-500/10 border border-rose-500/20 text-rose-455 uppercase">
              {t("authority.adminConsole")}
            </span>
            <h1 className="text-3xl font-extrabold mt-3 tracking-tight">
              {t("authority.title")}
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              {t("authority.subtitle")}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <Link
              href="/digital-twin"
              className="px-4 py-2.5 text-xs font-semibold bg-indigo-500/10 border border-indigo-500/25 hover:bg-indigo-500/20 text-indigo-400 rounded-xl transition-all flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L16 4m0 13V4m0 0L9 7" />
              </svg>
              Digital Twin Map
            </Link>
            <Link
              href="/simulator"
              className="px-4 py-2.5 text-xs font-semibold bg-rose-500/10 border border-rose-500/25 hover:bg-rose-500/20 text-rose-455 rounded-xl transition-all flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
              What-If Simulator
            </Link>
          </div>
        </div>

        {/* Predictive & Simulation Tools Quick Access */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link href="/digital-twin" className="group p-6 rounded-2xl border border-indigo-500/20 hover:border-indigo-500/40 bg-indigo-950/15 backdrop-blur-sm transition-all duration-300 flex items-center justify-between shadow-[0_0_15px_rgba(99,102,241,0.05)]">
            <div className="space-y-1">
              <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest">Interactive Telemetry</span>
              <h2 className="text-lg font-bold group-hover:text-indigo-350 transition-colors">Digital Twin City Map</h2>
              <p className="text-xs text-slate-400">Monitor active incidents, repair crews, and predicted hotspots live on the map layers.</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:bg-indigo-500/20 transition-all">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L16 4m0 13V4m0 0L9 7" />
              </svg>
            </div>
          </Link>

          <Link href="/simulator" className="group p-6 rounded-2xl border border-rose-500/20 hover:border-rose-500/40 bg-rose-950/15 backdrop-blur-sm transition-all duration-300 flex items-center justify-between shadow-[0_0_15px_rgba(244,63,94,0.05)]">
            <div className="space-y-1">
              <span className="text-[10px] text-rose-455 font-bold uppercase tracking-widest">Policy Simulation</span>
              <h2 className="text-lg font-bold group-hover:text-rose-350 transition-colors">What-If Dispatch Simulator</h2>
              <p className="text-xs text-slate-400">Simulate adding crews, changing budgets, or altering priorities to project future SLAs.</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-455 flex items-center justify-center group-hover:bg-rose-500/20 transition-all">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
            </div>
          </Link>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 text-slate-500 gap-3">
            <svg className="animate-spin h-8 w-8 text-rose-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-400">{t("authority.loadingTelemetry")}</span>
          </div>
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-500/5 border border-rose-500/10 text-center py-12">
            <p className="text-rose-400 text-sm mb-4">{error}</p>
            <button onClick={loadData} className="px-5 py-2.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/20 text-rose-400 font-bold rounded-xl text-xs transition-all">
              {t("authority.retryConnection")}
            </button>
          </div>
        ) : (
          <>
            {/* 1. KPI CARDS SECTION */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[
                { title: t("authority.totalIssues"), value: overview?.totalIssues, desc: t("authority.cumulativeReports") },
                { title: t("authority.openIssues"), value: overview?.openIssues, desc: t("authority.pendingResolution"), highlight: true },
                { title: t("authority.inProgress"), value: overview?.inProgressIssues, desc: t("authority.crewsDispatched") },
                { title: t("authority.resolvedIssues"), value: overview?.resolvedIssues, desc: t("authority.repairsClosed") },
                { title: t("authority.criticalIssues"), value: overview?.criticalIssues, desc: t("authority.highPriorityRisk"), alert: (overview?.criticalIssues || 0) > 0 },
                { title: t("authority.avgResTime"), value: overview?.averageResolutionTime ? `${overview.averageResolutionTime}h` : "N/A", desc: t("authority.hoursFromAssign") },
                { title: t("authority.verificationRate"), value: overview?.verificationRate ? `${Math.round(overview.verificationRate * 100)}%` : "0%", desc: t("authority.completedVerified") },
                { title: t("authority.activeTeams"), value: overview?.activeRepairTeams, desc: t("authority.activeTeamsPool") },
              ].map((kpi, idx) => (
                <div
                  key={idx}
                  className={`p-6 rounded-2xl border transition-all duration-300 hover:border-zinc-700 glass-panel backdrop-blur-sm flex flex-col justify-between ${
                    kpi.alert 
                      ? "border-rose-500/20 shadow-[0_0_12px_rgba(244,63,94,0.05)]" 
                      : kpi.highlight 
                      ? "border-indigo-500/20" 
                      : "border-white/5"
                  }`}
                >
                  <div>
                    <span className="text-[10px] text-500 font-bold uppercase tracking-wider block">{kpi.title}</span>
                    <span className={`text-3xl font-extrabold tracking-tight mt-2 block ${
                      kpi.alert 
                        ? "text-rose-400" 
                        : kpi.highlight 
                        ? "text-indigo-400" 
                        : "text-black"
                    }`}>
                      {kpi.value}
                    </span>
                  </div>
                  <span className="text-[11px] text-400 mt-3 block border-t border-white/5 pt-2.5">{kpi.desc}</span>
                </div>
              ))}
            </div>

            {/* PREDICTIVE INSIGHTS SECTION */}
            <div className="space-y-6 pt-6">
              <div>
                <span className="px-3 py-1 rounded-full text-[10px] font-bold tracking-widest bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 uppercase">
                  Predictive Analysis Engine
                </span>
                <h2 className="text-xl font-bold mt-3 tracking-tight">AI Forecasting & Hotspots</h2>
                <p className="text-slate-500 text-xs">Simulated future workloads, threat vectors, and repetitive issue clustering.</p>
              </div>

              {/* 3 Forecast Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* 1. Expected Issues Next Week */}
                <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider block">Expected Issues Next Week</span>
                    <span className="text-4xl font-extrabold tracking-tight mt-2 block">
                      {predictiveTrends?.estimatedWorkload.expectedIssuesNextWeek ?? "Loading..."}
                    </span>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/5 text-xs text-zinc-455 space-y-1">
                    <div className="flex justify-between">
                      <span>Est. Crew Hours:</span>
                      <span className="font-semibold text-black text-200">{predictiveTrends?.estimatedWorkload.requiredCrewHours ?? 0} hrs</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Backlog Status:</span>
                      <span className="capitalize font-semibold text-rose-455">{predictiveTrends?.estimatedWorkload.backlogStatus ?? "stable"}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Highest Risk Zone */}
                <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider block">Highest Risk Zone</span>
                    <span className="text-base font-bold tracking-tight mt-2 block line-clamp-2 min-h-[3rem]">
                      {predictiveTrends?.highestRiskZone.name ?? "Loading..."}
                    </span>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/5 text-xs text-zinc-455 space-y-1">
                    <div className="flex justify-between">
                      <span>Risk Score:</span>
                      <span className="font-bold text-amber-450">{predictiveTrends?.highestRiskZone.riskScore ?? 0} / 10</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Coordinates:</span>
                      <span className="font-mono text-[10px] text-slate-400 font-bold">
                        {predictiveTrends?.highestRiskZone.lat ? `${predictiveTrends.highestRiskZone.lat.toFixed(4)}, ${predictiveTrends.highestRiskZone.lng.toFixed(4)}` : "N/A"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Rising Categories */}
                <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] text-rose-455 font-bold uppercase tracking-wider block">Rising Categories</span>
                    <div className="mt-2 space-y-2">
                      {predictiveTrends?.risingCategories.slice(0, 3).map((rc, idx) => (
                        <div key={idx} className="flex justify-between items-center text-xs">
                          <span className="capitalize font-semibold text-20">{rc.category.replace("_", " ")}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            rc.growthRate > 0 
                              ? "bg-rose-500/10 border-rose-500/20 text-rose-455"
                              : "bg-emerald-500/10 border-emerald-500/20 text-emerald-455"
                          }`}>
                            {rc.growthRate > 0 ? "+" : ""}{rc.growthRate}%
                          </span>
                        </div>
                      )) ?? <span className="text-slate-500">Loading...</span>}
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/5 text-[10px] text-zinc-550">
                    Growth compared to previous 30-day window.
                  </div>
                </div>
              </div>

              {/* Predicted Hotspots Table / List */}
              <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider">Predicted Hotspots</h3>
                    <p className="text-slate-500 text-xs">Engine Confidence: <strong className="text-indigo-400">{predictiveHotspots ? Math.round((predictiveHotspots.confidence) * 100) : 85}%</strong> • {predictiveHotspots?.reasoning}</p>
                  </div>
                  <Link
                    href="/digital-twin"
                    className="px-3.5 py-1.5 bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 text-indigo-400 text-xs font-semibold rounded-xl transition-all"
                  >
                    View on Digital Twin Map
                  </Link>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/5 text-slate-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">Hotspot Location</th>
                        <th className="pb-3">Cluster Category</th>
                        <th className="pb-3">Density Count</th>
                        <th className="pb-3">Hotspot Score</th>
                        <th className="pb-3">Confidence</th>
                        <th className="pb-3">Severity Risk</th>
                        <th className="pb-3">AI Reasoning</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {predictiveHotspots?.hotspots.map((hs, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/60/20 transition-colors">
                          <td className="py-3 font-semibold text-200">
                            <Link href={`/digital-twin?lat=${hs.lat}&lng=${hs.lng}`} className="hover:text-indigo-400 transition-colors">
                              {hs.address}
                            </Link>
                          </td>
                          <td className="py-3 capitalize text-400">{hs.category.replace("_", " ")}</td>
                          <td className="py-3 font-mono text-300">{hs.issueCount} reports</td>
                          <td className="py-3 font-mono font-bold text-indigo-400">{hs.hotspotScore}</td>
                          <td className="py-3 font-mono text-400">{Math.round(hs.confidenceScore * 100)}%</td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border capitalize ${
                              hs.severity === "critical"
                                ? "bg-rose-500/10 border-rose-500/20 text-rose-455"
                                : hs.severity === "high"
                                ? "bg-orange-500/10 border-orange-500/20 text-orange-455"
                                : hs.severity === "medium"
                                ? "bg-amber-500/10 border-amber-500/20 text-amber-455"
                                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-455"
                            }`}>
                              {hs.severity}
                            </span>
                          </td>
                          <td className="py-3 text-slate-400 italic">{hs.reasoning}</td>
                        </tr>
                      ))}
                      {(!predictiveHotspots?.hotspots || predictiveHotspots.hotspots.length === 0) && (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500 italic">
                            No active clusters detected in current telemetry.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* 2. CHARTS SECTION */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Category Split Card */}
              <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-6">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.issuesByCategory")}</h3>
                  <p className="text-slate-500 text-xs">{t("authority.distReportedFailure")}</p>
                </div>
                <div className="space-y-4">
                  {issuesData &&
                    Object.entries(issuesData.byCategory).map(([cat, count]) => {
                      const percentage = overview?.totalIssues ? (count / overview.totalIssues) * 100 : 0;
                      return (
                        <div key={cat} className="space-y-1.5">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="capitalize text-zinc-350">{cat.replace("_", " ")}</span>
                            <span className="text-zinc-455">{count} issues ({Math.round(percentage)}%)</span>
                          </div>
                          <div className="h-2 w-full bg-[#0F172A] rounded-full overflow-hidden border border-white/5">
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
                <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-6">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.issuesBySeverity")}</h3>
                    <p className="text-slate-500 text-xs">{t("authority.dispatchUrgency")}</p>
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
                            <span className="text-[10px] font-mono text-slate-400 font-bold">{count}</span>
                            <div className="w-6 bg-[#0F172A] rounded-t border border-white/5 h-20 flex items-end">
                              <div
                                className={`w-full rounded-t bg-gradient-to-t ${colorClass} transition-all duration-500`}
                                style={{ height: `${heightPercent}%` }}
                              />
                            </div>
                            <span className="text-[9px] uppercase font-extrabold text-slate-500 tracking-wider capitalize">{sev}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Creation Trend Line Chart */}
                <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-4">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.issueCreationTrend")}</h3>
                    <p className="text-slate-500 text-xs">{t("authority.issueTrendSubtitle")}</p>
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
              <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-4">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.resolutionTrend")}</h3>
                  <p className="text-slate-500 text-xs">{t("authority.dailyRepairSubtitle")}</p>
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
              <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-4">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.verificationTrend")}</h3>
                  <p className="text-slate-500 text-xs">{t("authority.verificationTrendSubtitle")}</p>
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
            <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.heatmapDensity")}</h3>
                  <p className="text-slate-500 text-xs">{t("authority.heatmapSubtitle")}</p>
                </div>

                {/* Map Filters Panel */}
                <div className="flex flex-wrap gap-3">
                  {/* Category Filter */}
                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="bg-[#0F172A] border border-white/5 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">{t("authority.allCategories")}</option>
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
                    className="bg-[#0F172A] border border-white/5 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">{t("authority.allSeverities")}</option>
                    <option value="low">{t("severities.low") || "Low"}</option>
                    <option value="medium">{t("severities.medium") || "Medium"}</option>
                    <option value="high">{t("severities.high") || "High"}</option>
                    <option value="critical">{t("severities.critical") || "Critical"}</option>
                  </select>

                  {/* Status Filter */}
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-[#0F172A] border border-white/5 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">{t("authority.allStatuses")}</option>
                    <option value="reported">{t("issues.reported") || "Reported"}</option>
                    <option value="assigned">{t("issues.assigned") || "Assigned"}</option>
                    <option value="in_progress">{t("issues.in_progress") || "In Progress"}</option>
                    <option value="resolved">{t("issues.resolved") || "Resolved"}</option>
                  </select>

                  {/* Date Filter */}
                  <select
                    value={filterDateRange}
                    onChange={(e) => setFilterDateRange(e.target.value)}
                    className="bg-[#0F172A] border border-white/5 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">{t("authority.allDates")}</option>
                    <option value="today">{t("authority.today")}</option>
                    <option value="week">{t("authority.pastWeek")}</option>
                    <option value="month">{t("authority.pastMonth")}</option>
                  </select>
                </div>
              </div>

              {/* Leaflet Heatmap container */}
              <div className="relative">
                <HeatmapView points={filteredPoints} />
                <div className="absolute bottom-4 left-4 z-10 bg-[#0F172A]/90 border border-white/5 rounded-xl p-3 text-[10px] space-y-1.5 backdrop-blur-md">
                  <span className="font-bold text-slate-400 block mb-1">{t("authority.densityIndex")}</span>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
                    <span className="text-slate-300">{t("authority.potholeDensity")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#eab308]" />
                    <span className="text-slate-300">{t("authority.garbageDensity")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#3b82f6]" />
                    <span className="text-slate-300">{t("authority.waterDensity")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#a855f7]" />
                    <span className="text-slate-300">{t("authority.streetlightDensity")}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. TABLES SECTION */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
              {/* Recent Issues Table */}
              <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.recentIssues")}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/5 text-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">{t("authority.titleCol")}</th>
                        <th className="pb-3">{t("authority.categoryCol")}</th>
                        <th className="pb-3">{t("authority.severityCol")}</th>
                        <th className="pb-3">{t("authority.statusCol")}</th>
                        <th className="pb-3">{t("authority.priorityCol")}</th>
                        <th className="pb-3">{t("authority.assignedCrewCol")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {issuesData?.recentIssues.map((issue) => (
                        <tr key={issue.id} className="hover:bg-slate-900/60/20 transition-colors">
                          <td className="py-3 font-semibold text-200">
                            <Link href={`/issues/${issue.id}`} className="hover:text-indigo-400 transition-colors">
                              {issue.title}
                            </Link>
                          </td>
                          <td className="py-3 capitalize text-slate-400">{t("categories." + issue.category) || issue.category.replace("_", " ")}</td>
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
                              {t("severities." + issue.severity) || issue.severity}
                            </span>
                          </td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#0F172A] border border-white/5 text-indigo-400 uppercase tracking-wider">
                              {t("issues." + issue.status) || issue.status}
                            </span>
                          </td>
                          <td className="py-3 font-mono font-bold text-indigo-400">{issue.priorityScore}</td>
                          <td className="py-3 text-green-400">{issue.assignedTeam || <span className="text-red-650 italic">{t("details.noTeam")}</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Critical Pending Issues */}
              <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold text-rose-400 uppercase tracking-wider">{t("authority.criticalPendingTitle")}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/5 text-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">{t("authority.titleCol")}</th>
                        <th className="pb-3">{t("authority.severityCol")}</th>
                        <th className="pb-3">{t("authority.priorityCol")}</th>
                        <th className="pb-3">{t("authority.timePendingCol")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {issuesData?.criticalIssuesList.map((crit) => (
                        <tr key={crit.id} className="hover:bg-slate-900/60/20 transition-colors">
                          <td className="py-3 font-semibold text-200">
                            <Link href={`/issues/${crit.id}`} className="hover:text-rose-400 transition-colors">
                              {crit.title}
                            </Link>
                          </td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold border border-rose-500/30 text-rose-400 bg-rose-500/10 uppercase">
                              {t("severities." + crit.severity) || crit.severity}
                            </span>
                          </td>
                          <td className="py-3 font-mono font-bold text-rose-400">{crit.priority}</td>
                          <td className="py-3 text-green-400 font-mono">{crit.timePending}</td>
                        </tr>
                      ))}
                      {issuesData?.criticalIssuesList.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-500 italic">
                            {t("authority.noCriticalPending")}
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
              <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.topTeams")}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/5 text-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">{t("authority.assignedCrewCol")}</th>
                        <th className="pb-3">{t("authority.completedRepairsCol")}</th>
                        <th className="pb-3">{t("authority.avgResolutionTimeCol")}</th>
                        <th className="pb-3">{t("authority.currentWorkloadCol")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {repairsData?.repairTeamPerformance.map((team, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/60/20 transition-colors">
                          <td className="py-3 font-semibold text-200">{team.teamName}</td>
                          <td className="py-3 font-mono text-400">{team.completedRepairs}</td>
                          <td className="py-3 font-mono text-400">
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
                              {team.currentWorkload} {t("authority.activeTasks") || "active tasks"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Activities */}
              <div className="p-6 rounded-2xl glass-panel backdrop-blur-sm space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider">{t("authority.recentActivity")}</h3>
                <div className="overflow-x-auto max-h-[300px] pr-2">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/5 text-500 font-bold uppercase tracking-wider">
                        <th className="pb-3">{t("authority.timestampCol")}</th>
                        <th className="pb-3">{t("authority.eventCol")}</th>
                        <th className="pb-3">{t("authority.userCol")}</th>
                        <th className="pb-3">{t("authority.issueCol")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/50">
                      {repairsData?.recentActivities.map((act, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/60/20 transition-colors">
                          <td className="py-2.5 font-mono text-slate-500 text-[10px]">
                            {new Date(act.timestamp).toLocaleString()}
                          </td>
                          <td className="py-2.5 text-300 font-medium">{act.event}</td>
                          <td className="py-2.5 text-400">{act.user}</td>
                          <td className="py-2.5 text-400 italic line-clamp-1 max-w-[200px]" title={act.issue}>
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
    </div>
  );
}
