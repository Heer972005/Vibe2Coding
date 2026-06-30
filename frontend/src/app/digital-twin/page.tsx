"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { fetchWithAuth } from "@/lib/api";

const DigitalTwinMap = dynamic(() => import("@/components/DigitalTwinMap"), {
  ssr: false,
});

interface IssueLocation {
  lat: number;
  lng: number;
  address?: string;
}

interface Issue {
  id: string;
  title: string;
  category: string;
  severity: string;
  status: string;
  location: IssueLocation;
}

interface RepairCrew {
  uid: string;
  displayName?: string;
  email?: string;
  role?: string;
  skills?: string[];
  currentWorkload: number;
  location?: IssueLocation;
}

interface Hotspot {
  lat: number;
  lng: number;
  address: string;
  issueCount: number;
  category: string;
  hotspotScore: number;
  reasoning: string;
}

interface TrendData {
  estimatedWorkload?: {
    expectedIssuesNextWeek: number;
    requiredCrewHours: number;
    backlogStatus: string;
  };
}

import SaaSLayout from "@/components/SaaSLayout";

export default function DigitalTwinPage() {
  return (
    <ProtectedRoute>
      <SaaSLayout>
        <DigitalTwinContent />
      </SaaSLayout>
    </ProtectedRoute>
  );
}

function DigitalTwinContent() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Raw data from endpoints with clean interfaces
  const [issues, setIssues] = useState<Issue[]>([]);
  const [crews, setCrews] = useState<RepairCrew[]>([]);
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [trends, setTrends] = useState<TrendData | null>(null);

  // Map layer toggle states
  const [activeLayers, setActiveLayers] = useState({
    issues: true,
    crews: true,
    resolved: false,
    hotspots: true,
    statusColors: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [issuesData, crewsData, hotspotsData, trendsData] = await Promise.all([
        fetchWithAuth("/api/issues"),
        fetchWithAuth("/api/repair-teams"),
        fetchWithAuth("/api/predictive/hotspots"),
        fetchWithAuth("/api/predictive/trends"),
      ]);
      setIssues((issuesData as Issue[]) || []);
      setCrews((crewsData as RepairCrew[]) || []);
      setHotspots((hotspotsData?.hotspots as Hotspot[]) || []);
      setTrends((trendsData as TrendData) || null);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("Error loading Digital Twin telemetry:", errMsg);
      setError("Failed to stream real-time city telemetry. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "authority") {
      loadData();
    }
  }, [user, loadData]);

  // Derived Telemetry Metrics
  const metrics = useMemo(() => {
    const total = issues.length;
    const resolved = issues.filter((i) => i.status === "resolved").length;
    const active = total - resolved;

    const criticalActive = issues.filter((i) => i.status !== "resolved" && i.severity === "critical").length;
    const highActive = issues.filter((i) => i.status !== "resolved" && i.severity === "high").length;

    // Calculate dynamic health score
    let baseScore = total > 0 ? (resolved / total) * 100 : 100;
    // Apply penalty for unaddressed heavy issues
    baseScore = baseScore - (criticalActive * 6) - (highActive * 2);
    const healthScore = Math.max(0, Math.min(100, Math.round(baseScore)));

    return {
      total,
      resolved,
      active,
      criticalActive,
      healthScore,
    };
  }, [issues]);

  if (user?.role !== "authority") {
    return (
      <div className="min-h-screen bg-[#0F172A] text-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-slate-900/60 border border-white/5 p-8 rounded-2xl max-w-md shadow-2xl">
          <div className="h-14 w-14 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-500 flex items-center justify-center mx-auto mb-4 animate-bounce">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Access Restricted</h2>
          <p className="text-slate-400 text-sm mb-6">
            Only municipal authority officers can access the Live Digital Twin system.
          </p>
          <Link href="/dashboard" className="px-6 py-2.5 bg-gradient-to-r from-rose-500 to-indigo-600 hover:opacity-90 text-white font-bold rounded-xl text-xs transition-all shadow-lg block">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 w-full">
        
        {/* Left Hand: Controls & Maps (8 Columns) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Dashboard Telemetry Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 glass-panel rounded-2xl backdrop-blur-sm">
            <div className="p-3 space-y-1">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Telemetry Health</span>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-slate-200">Online</span>
              </div>
            </div>
            <div className="p-3 space-y-1">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Active Incidents</span>
              <span className="text-xl font-bold text-rose-455 block">{metrics.active} / {metrics.total}</span>
            </div>
            <div className="p-3 space-y-1">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Crews In Field</span>
              <span className="text-xl font-bold text-indigo-400 block">{crews.length} Teams</span>
            </div>
            <div className="p-3 space-y-1">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Predicted Risk Zones</span>
              <span className="text-xl font-bold text-amber-500 block">{hotspots.length} Clusters</span>
            </div>
          </div>

          {/* Interactive Map card */}
          <div className="p-1.5 glass-panel border border-white/5 rounded-3xl overflow-hidden relative shadow-2xl">
            {/* Map Layers Widget overlay (absolute top) */}
            <div className="absolute top-4 left-4 z-[1000] p-4 bg-[#0F172A]/80 border border-white/5 backdrop-blur-md rounded-2xl max-w-xs space-y-3 shadow-2xl">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Map Layers</h3>
              
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2.5 cursor-pointer text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={activeLayers.issues}
                    onChange={(e) => setActiveLayers({ ...activeLayers, issues: e.target.checked })}
                    className="accent-indigo-500 rounded"
                  />
                  <span>Active Issues</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={activeLayers.crews}
                    onChange={(e) => setActiveLayers({ ...activeLayers, crews: e.target.checked })}
                    className="accent-indigo-500 rounded"
                  />
                  <span>Repair Crews</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={activeLayers.resolved}
                    onChange={(e) => setActiveLayers({ ...activeLayers, resolved: e.target.checked })}
                    className="accent-indigo-500 rounded"
                  />
                  <span>Resolved Issues</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={activeLayers.hotspots}
                    onChange={(e) => setActiveLayers({ ...activeLayers, hotspots: e.target.checked })}
                    className="accent-indigo-500 rounded"
                  />
                  <span>Predicted Hotspots</span>
                </label>

                <div className="border-t border-white/5 my-2 pt-2">
                  <label className="flex items-center gap-2.5 cursor-pointer text-indigo-400 hover:text-indigo-300">
                    <input
                      type="checkbox"
                      checked={activeLayers.statusColors}
                      onChange={(e) => setActiveLayers({ ...activeLayers, statusColors: e.target.checked })}
                      className="accent-indigo-500 rounded"
                    />
                    <span>Color by Status</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Map container */}
            <div className="h-[550px] w-full bg-[#0F172A] rounded-2xl overflow-hidden relative">
              {loading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0F172A] text-slate-500 gap-3">
                  <div className="h-8 w-8 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                  <span className="text-xs uppercase tracking-widest font-semibold">Streaming City Twin Map...</span>
                </div>
              ) : error ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-[#0F172A] text-center">
                  <p className="text-rose-455 text-sm mb-4">{error}</p>
                  <button onClick={loadData} className="px-5 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-455 font-bold rounded-xl text-xs transition-all">
                    Retry Telemetry
                  </button>
                </div>
              ) : (
                <DigitalTwinMap
                  issues={issues}
                  crews={crews}
                  hotspots={hotspots}
                  activeLayers={activeLayers}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right Hand: Health Score & Telemetry Feed (4 Columns) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* City Health Score Widget */}
          <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm relative overflow-hidden flex flex-col items-center text-center shadow-xl">
            <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mb-4">City Vitals Index</span>
            
            {/* Circular Gauge styling */}
            <div className="relative flex items-center justify-center h-32 w-32 rounded-full border border-white/5 bg-[#0F172A] shadow-inner mb-4">
              {/* Outer glow ring depending on health score */}
              <div className={`absolute inset-1 rounded-full blur-[10px] opacity-15 animate-pulse ${
                metrics.healthScore > 75 
                  ? "bg-emerald-500" 
                  : metrics.healthScore > 45 
                  ? "bg-amber-500" 
                  : "bg-rose-500"
              }`} />
              
              <div className="flex flex-col items-center justify-center">
                <span className={`text-4xl font-extrabold tracking-tighter ${
                  metrics.healthScore > 75 
                    ? "text-emerald-450" 
                    : metrics.healthScore > 45 
                    ? "text-amber-550" 
                    : "text-rose-550"
                }`}>
                  {metrics.healthScore}%
                </span>
                <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">Health Score</span>
              </div>
            </div>

            <h3 className="text-sm font-bold text-white mb-1">
              {metrics.healthScore > 75 
                ? "Optimal Urban Conditions" 
                : metrics.healthScore > 45 
                ? "Moderate Backlog Risk" 
                : "Critical Dispatch Needed"}
            </h3>
            <p className="text-slate-500 text-xs line-clamp-2 px-2">
              Based on active vs resolved incidents, pending workloads, and critical severity clusters.
            </p>
          </div>

          {/* Predictive Trends & Workload Forecast */}
          <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-400">Workload Predictions</h3>
            
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-slate-400">Expected Next Week</span>
                <span className="font-bold text-white text-sm">{trends?.estimatedWorkload?.expectedIssuesNextWeek ?? "Loading..."} reports</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-slate-400">Est. Repair Hours</span>
                <span className="font-bold text-white text-sm">{trends?.estimatedWorkload?.requiredCrewHours ?? "Loading..."} hrs</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-slate-400">Backlog Risk Status</span>
                <span className={`font-bold capitalize ${
                  trends?.estimatedWorkload?.backlogStatus === "critical"
                    ? "text-rose-455"
                    : trends?.estimatedWorkload?.backlogStatus === "growing"
                    ? "text-amber-500"
                    : "text-emerald-455"
                }`}>{trends?.estimatedWorkload?.backlogStatus ?? "Loading..."}</span>
              </div>
            </div>
          </div>

          {/* Active Field Crews Status Feed */}
          <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Active Repair Crews ({crews.length})</h3>
            
            <div className="space-y-3 max-h-[220px] overflow-y-auto divide-y divide-zinc-900 pr-1">
              {crews.map((crew) => (
                <div key={crew.uid} className="pt-3 first:pt-0 flex justify-between items-start gap-2">
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold text-white">{crew.displayName || "Alpha Crew"}</h4>
                    <p className="text-[10px] text-slate-500 line-clamp-1">Skills: {crew.skills?.join(", ")}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                    crew.currentWorkload > 1 
                      ? "bg-rose-500/10 border-rose-500/20 text-rose-455"
                      : crew.currentWorkload === 1
                      ? "bg-amber-500/10 border-amber-500/20 text-amber-500"
                      : "bg-emerald-500/10 border-emerald-500/20 text-emerald-455"
                  }`}>
                    {crew.currentWorkload} active
                  </span>
                </div>
              ))}
              {crews.length === 0 && (
                <div className="py-4 text-center text-xs text-slate-500 italic">No repair teams active in database.</div>
              )}
            </div>
          </div>

        </div>
    </div>
  );
}
