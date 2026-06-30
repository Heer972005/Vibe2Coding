"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { fetchWithAuth } from "@/lib/api";

interface SimulationResult {
  baseline: {
    resolutionTimeHours: number;
    backlogIssues: number;
    teamWorkload: number;
    hotspotsCount: number;
    slaCompliance: number;
  };
  simulated: {
    resolutionTimeHours: number;
    backlogIssues: number;
    teamWorkload: number;
    hotspotsCount: number;
    slaCompliance: number;
  };
  impact: {
    resolutionTimeReductionHours: number;
    backlogReductionPercent: number;
    workloadChangePercent: number;
    hotspotsResolved: number;
    slaImprovementPercent: number;
  };
}

import SaaSLayout from "@/components/SaaSLayout";

export default function SimulatorPage() {
  return (
    <ProtectedRoute>
      <SaaSLayout>
        <SimulatorContent />
      </SaaSLayout>
    </ProtectedRoute>
  );
}

function SimulatorContent() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Policy Parameters State
  const [addedTeams, setAddedTeams] = useState(0);
  const [budgetIncrease, setBudgetIncrease] = useState(0);
  const [priorityStrategy, setPriorityStrategy] = useState("default");
  const [participationBoost, setParticipationBoost] = useState(0);
  const [verificationBoost, setVerificationBoost] = useState(0);

  // Result state
  const [result, setResult] = useState<SimulationResult | null>(null);

  const runSimulation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const queryParams = new URLSearchParams({
        addedTeams: addedTeams.toString(),
        budgetIncrease: budgetIncrease.toString(),
        priorityStrategy: priorityStrategy,
        participationBoost: participationBoost.toString(),
        verificationBoost: verificationBoost.toString(),
      });
      const data = await fetchWithAuth(`/api/predictive/simulate?${queryParams.toString()}`);
      setResult(data as SimulationResult);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("Error executing simulation projection:", errMsg);
      setError("Failed to run simulated projection. Please verify parameter bounds.");
    } finally {
      setLoading(false);
    }
  }, [addedTeams, budgetIncrease, priorityStrategy, participationBoost, verificationBoost]);

  // Run initial baseline simulation
  useEffect(() => {
    if (user?.role === "authority") {
      runSimulation();
    }
  }, [user, runSimulation]);

  // Generate AI Recommendations based on current values
  const aiRecommendations = useMemo(() => {
    if (!result) return [];
    const recs = [];

    if (result.simulated.slaCompliance < 75) {
      recs.push({
        type: "warning",
        title: "Sub-optimal SLA Performance",
        desc: "SLA compliance is projected to be low. Setting priority strategy to 'Severity-First' or adding 1-2 crews will dramatically lift SLA completion rates.",
      });
    }

    if (addedTeams > 4 && budgetIncrease < 15) {
      recs.push({
        type: "danger",
        title: "Budget Deficit Risk",
        desc: "Adding many field teams without increasing budget allocations might cause cost strains. Match this with a 15-20% budget boost.",
      });
    }

    if (priorityStrategy === "proximity_first") {
      recs.push({
        type: "info",
        title: "Proximity scheduling activated",
        desc: "Proximity-First scheduling optimizes route transit times, which achieves high total issue completion, but may delay urgent critical cases. Monitor critical ticket ages.",
      });
    }

    if (result.impact.backlogReductionPercent > 50) {
      recs.push({
        type: "success",
        title: "Highly Efficient Scenario",
        desc: "Excellent choice! This policy selection achieves a significant 30-day backlog reduction. Deploying these operational guidelines is highly recommended.",
      });
    } else {
      recs.push({
        type: "info",
        title: "Incremental Optimization",
        desc: "Boost citizen participation and community verification by 20-30% to increase reporting accuracy and dispatch efficiency without adding financial cost.",
      });
    }

    return recs;
  }, [result, addedTeams, budgetIncrease, priorityStrategy]);

  if (user?.role !== "authority") {
    return (
      <div className="min-h-screen bg-[#0F172A] text-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-slate-900/60 border border-white/5 p-8 rounded-2xl max-w-md shadow-2xl">
          <div className="h-14 w-14 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-500 flex items-center justify-center mx-auto mb-4 animate-bounce">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Access Restricted</h2>
          <p className="text-slate-400 text-sm mb-6">
            Only municipal authority officers can access the Policy Dispatch Simulator.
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
        
        {/* Left Column: Parameter Sliders (5 Columns) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm space-y-6 shadow-xl">
            <div>
              <span className="text-[9px] text-rose-455 font-bold uppercase tracking-wider block">Policy Tuning</span>
              <h2 className="text-lg font-bold text-white mt-1">Simulated Decision Inputs</h2>
              <p className="text-slate-500 text-xs mt-1">Adjust resources and priority schemas to project 30-day future performance.</p>
            </div>

            {/* Slider 1: Added Teams */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Additional Repair Teams</span>
                <span className="text-indigo-400 font-bold">+{addedTeams} crews</span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                step="1"
                value={addedTeams}
                onChange={(e) => setAddedTeams(parseInt(e.target.value))}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Slider 2: Budget Increase */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Budget Increase Allocation</span>
                <span className="text-emerald-400 font-bold">+{budgetIncrease}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={budgetIncrease}
                onChange={(e) => setBudgetIncrease(parseInt(e.target.value))}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>

            {/* Selector: Priority Strategy */}
            <div className="space-y-2">
              <label className="block text-xs text-slate-300 font-medium">Dispatch Priority Strategy</label>
              <select
                value={priorityStrategy}
                onChange={(e) => setPriorityStrategy(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#0F172A] border border-white/5 hover:border-zinc-700 text-slate-300 rounded-xl text-xs focus:outline-none focus:border-indigo-500 transition-colors"
              >
                <option value="default">Default Priority (Time pending)</option>
                <option value="severity_first">Severity-First (Prioritize critical cases)</option>
                <option value="proximity_first">Proximity-First (Route optimization)</option>
              </select>
            </div>

            {/* Slider 3: Citizen Participation Boost */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Citizen Participation Boost</span>
                <span className="text-indigo-400 font-bold">+{participationBoost}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={participationBoost}
                onChange={(e) => setParticipationBoost(parseInt(e.target.value))}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Slider 4: Verification Boost */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Verification Automation Boost</span>
                <span className="text-rose-455 font-bold">+{verificationBoost}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={verificationBoost}
                onChange={(e) => setVerificationBoost(parseInt(e.target.value))}
                className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
              />
            </div>

            <button
              onClick={runSimulation}
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-rose-500 to-indigo-600 hover:opacity-90 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-rose-500/10 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                  Simulating Scenario...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Calculate Projected Impact
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: Comparative Dashboard & AI Recs (7 Columns) */}
        <div className="lg:col-span-7 space-y-6">
          {error && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl">
              {error}
            </div>
          )}

          {result && (
            <>
              {/* Comparative Metrics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Metric 1: SLA Compliance */}
                <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm space-y-3 relative overflow-hidden">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Projected SLA Compliance</span>
                  
                  <div className="flex justify-between items-end">
                    <div>
                      <span className="text-3xl font-extrabold text-white">{result.simulated.slaCompliance}%</span>
                      <span className="text-[10px] text-slate-500 block">Baseline: {result.baseline.slaCompliance}%</span>
                    </div>
                    {result.impact.slaImprovementPercent !== 0 && (
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        result.impact.slaImprovementPercent > 0 
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-455"
                          : "bg-rose-500/10 border-rose-500/20 text-rose-455"
                      }`}>
                        {result.impact.slaImprovementPercent > 0 ? "+" : ""}{result.impact.slaImprovementPercent}%
                      </span>
                    )}
                  </div>
                  
                  {/* Progress bar comparison */}
                  <div className="space-y-1 pt-2">
                    <div className="h-1.5 w-full bg-[#0F172A] rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all duration-500" 
                        style={{ width: `${result.simulated.slaCompliance}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Metric 2: Backlog Reduction */}
                <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm space-y-3">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Backlog reduction (30 Days)</span>
                  
                  <div className="flex justify-between items-end">
                    <div>
                      <span className="text-3xl font-extrabold text-white">-{result.impact.backlogReductionPercent}%</span>
                      <span className="text-[10px] text-slate-500 block">Projected Backlog: {result.simulated.backlogIssues} issues</span>
                    </div>
                    <span className="text-[10px] text-indigo-400 font-semibold">
                      Baseline: {result.baseline.backlogIssues}
                    </span>
                  </div>
                  
                  <div className="space-y-1 pt-2">
                    <div className="h-1.5 w-full bg-[#0F172A] rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-rose-500 to-orange-500 transition-all duration-500" 
                        style={{ width: `${result.impact.backlogReductionPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Metric 3: Resolution Time */}
                <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm space-y-3">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Average Resolution Time</span>
                  <div className="flex justify-between items-end">
                    <div>
                      <span className="text-3xl font-extrabold text-white">{result.simulated.resolutionTimeHours} hrs</span>
                      <span className="text-[10px] text-slate-500 block">Baseline: {result.baseline.resolutionTimeHours} hrs</span>
                    </div>
                    {result.impact.resolutionTimeReductionHours > 0 && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold border bg-emerald-500/10 border-emerald-500/20 text-emerald-455">
                        -{result.impact.resolutionTimeReductionHours} hrs faster
                      </span>
                    )}
                  </div>
                </div>

                {/* Metric 4: Team Workload */}
                <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm space-y-3">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Projected Crew Workload</span>
                  <div className="flex justify-between items-end">
                    <div>
                      <span className="text-3xl font-extrabold text-white">{result.simulated.teamWorkload} cases</span>
                      <span className="text-[10px] text-slate-500 block">Baseline: {result.baseline.teamWorkload} per team</span>
                    </div>
                    {result.impact.workloadChangePercent !== 0 && (
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        result.impact.workloadChangePercent < 0 
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-455"
                          : "bg-rose-500/10 border-rose-500/20 text-rose-455"
                      }`}>
                        {result.impact.workloadChangePercent}% workload
                      </span>
                    )}
                  </div>
                </div>

              </div>

              {/* AI Policy Recommendations card */}
              <div className="p-6 glass-panel rounded-2xl backdrop-blur-sm space-y-4">
                <div className="flex items-center gap-2">
                  <div className="h-5 w-5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded flex items-center justify-center">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">AI Dispatch Recommendations</h3>
                </div>

                <div className="space-y-3">
                  {aiRecommendations.map((rec, idx) => (
                    <div 
                      key={idx} 
                      className={`p-4 rounded-xl border flex gap-3 items-start text-xs ${
                        rec.type === "success" 
                          ? "bg-emerald-500/5 border-emerald-500/10 text-slate-300"
                          : rec.type === "warning"
                          ? "bg-amber-500/5 border-amber-500/10 text-slate-300"
                          : rec.type === "danger"
                          ? "bg-rose-500/5 border-rose-500/10 text-slate-300"
                          : "bg-indigo-500/5 border-indigo-500/10 text-slate-300"
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full mt-1.5 shrink-0 ${
                        rec.type === "success" 
                          ? "bg-emerald-500"
                          : rec.type === "warning"
                          ? "bg-amber-500"
                          : rec.type === "danger"
                          ? "bg-rose-500"
                          : "bg-indigo-500"
                      }`} />
                      <div className="space-y-0.5">
                        <strong className="text-white block">{rec.title}</strong>
                        <p className="text-slate-400 leading-relaxed">{rec.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
    </div>
  );
}
