"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "@/context/LanguageContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import SaaSLayout from "@/components/SaaSLayout";
import { fetchWithAuth } from "@/lib/api";
import Link from "next/link";
import { motion } from "framer-motion";

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <SaaSLayout>
        <DashboardContent />
      </SaaSLayout>
    </ProtectedRoute>
  );
}

interface IssueItem {
  id: string;
  title: string;
  category: string;
  severity: string;
  status: string;
  reportedAt: string;
  location?: { address?: string };
}

const BADGE_RULES = [
  { threshold: 10, name: "Community Starter", icon: "🌱" },
  { threshold: 30, name: "Issue Spotter", icon: "🔍" },
  { threshold: 50, name: "Community Helper", icon: "🤝" },
  { threshold: 100, name: "Neighborhood Hero", icon: "🦸" },
  { threshold: 200, name: "Civic Champion", icon: "🏆" },
  { threshold: 500, name: "Community Legend", icon: "👑" },
];

function DashboardContent() {
  const { user } = useAuth();
  const { t } = useTranslation();
  
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [profile, setProfile] = useState<{ reputationPoints?: number; badges?: string[] } | null>(null);
  const [stats, setStats] = useState({
    reported: 0,
    resolved: 0,
    communityScore: 92,
    nearbyActive: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const data = await fetchWithAuth("/api/issues");
        if (Array.isArray(data)) {
          setIssues(data.slice(0, 5));
          // Calculate citizen stats
          interface DashboardIssue {
            reporterId?: string;
            status: string;
          }
          const citizenIssues = data.filter((x: DashboardIssue) => x.reporterId === user?.uid || !x.reporterId);
          const resolved = citizenIssues.filter((x: DashboardIssue) => x.status === "resolved").length;
          setStats({
            reported: citizenIssues.length,
            resolved: resolved,
            communityScore: 94,
            nearbyActive: data.filter((x: DashboardIssue) => x.status !== "resolved").length,
          });
        }
        
        // Fetch current profile points and badges
        const profileData = await fetchWithAuth("/api/me");
        setProfile(profileData);
      } catch (err) {
        console.error("Error loading dashboard issues or profile:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, [user]);

  const getRankInfo = (points: number) => {
    let currentRank = "Novice Citizen";
    let nextBadge: typeof BADGE_RULES[0] | null = BADGE_RULES[0];
    let prevThreshold = 0;
    
    for (let i = 0; i < BADGE_RULES.length; i++) {
      if (points >= BADGE_RULES[i].threshold) {
        currentRank = BADGE_RULES[i].name;
        prevThreshold = BADGE_RULES[i].threshold;
        if (i + 1 < BADGE_RULES.length) {
          nextBadge = BADGE_RULES[i+1];
        } else {
          nextBadge = null;
        }
      } else {
        if (i === 0) {
          nextBadge = BADGE_RULES[0];
        }
        break;
      }
    }
    
    let progress = 0;
    if (nextBadge) {
      const range = nextBadge.threshold - prevThreshold;
      const currentProgress = points - prevThreshold;
      progress = Math.min(100, Math.max(0, (currentProgress / range) * 100));
    } else {
      progress = 100;
    }
    
    return { currentRank, nextBadge, progress };
  };



  const getStatusBadge = (status: string) => {
    switch (status) {
      case "resolved":
        return "bg-[#7DD3A8]/10 text-emerald-600 border border-[#7DD3A8]/30";
      case "in_progress":
        return "bg-[#8AB6F9]/10 text-blue-600 border border-[#8AB6F9]/30";
      case "assigned":
        return "bg-[#FBCB77]/10 text-amber-600 border border-[#FBCB77]/30";
      default:
        return "bg-slate-100 text-slate-600 border border-slate-200";
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Header Greeting Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 md:p-8">
        <div>
          <span className="text-xs font-bold text-[#5B8DEF] uppercase tracking-wider block">
            {t("dashboard.opsDashboard") || "Citizen Console"}
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#1E293B] mt-1.5">
            {t("dashboard.welcome") || "Welcome back"}, {user?.displayName}!
          </h1>
          <p className="text-[#64748B] text-sm mt-1.5">
            {t("dashboard.description") || "View reports, track active municipal resolutions, and support civic initiatives in your local area."}
          </p>
        </div>
        <div>
          <Link
            href="/report"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white font-bold text-sm shadow-md shadow-[#5B8DEF]/20 transition-all duration-200 active:scale-[0.98]"
          >
            ➕ Report a New Issue
          </Link>
        </div>
      </div>

      {/* 2. Overview Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { title: "My Reports", value: stats.reported, desc: "Issues filed by you", color: "text-[#5B8DEF]" },
          { title: "Resolved Issues", value: stats.resolved, desc: "Successfully resolved", color: "text-emerald-500" },
          { title: "Active in Neighborhood", value: stats.nearbyActive, desc: "Requires support", color: "text-amber-500" },
          { title: "City Safety Index", value: `${stats.communityScore}%`, desc: "Ward health rating", color: "text-indigo-500" },
        ].map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="glass-panel p-6"
          >
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">{stat.title}</span>
            <span className={`text-3xl font-extrabold tracking-tight mt-2.5 block ${stat.color}`}>{stat.value}</span>
            <span className="text-xs text-[#64748B] mt-1.5 block font-medium">{stat.desc}</span>
          </motion.div>
        ))}
      </div>

      {/* 3. Main Dashboard Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Recent Issues Feed (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-base font-bold text-[#1E293B] uppercase tracking-wider">
                Recent Community Issues
              </h2>
              <Link href="/issues" className="text-xs font-bold text-[#5B8DEF] hover:underline">
                View All Issues →
              </Link>
            </div>

            {loading ? (
              <div className="space-y-4 py-8">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 w-full bg-slate-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : issues.length === 0 ? (
              <div className="text-center py-12 text-[#64748B] text-sm italic">
                No reports submitted in your region yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {issues.map((issue) => (
                  <div key={issue.id} className="py-4 first:pt-0 last:pb-0 flex justify-between items-center gap-4 hover:bg-slate-50/50 px-2 rounded-xl transition-colors">
                    <div className="min-w-0">
                      <Link href={`/issues/${issue.id}`} className="font-bold text-sm text-[#1E293B] hover:text-[#5B8DEF] transition-colors truncate block">
                        {issue.title}
                      </Link>
                      <span className="text-[10px] text-[#64748B] block mt-1 font-semibold capitalize">
                        {issue.category.replace("_", " ")} • {issue.location?.address || "Unknown location"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${getStatusBadge(issue.status)}`}>
                        {issue.status.replace("_", " ")}
                      </span>
                      <Link href={`/issues/${issue.id}`} className="text-slate-400 hover:text-slate-600 font-bold text-xs p-1">
                        ➜
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>


        </div>

        {/* Right Column: Activity Feed & Quick Info (1 col) */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Gamification & Badges Card */}
          <div className="glass-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1E293B] uppercase tracking-wider">
                {t("dashboard.reputationTitle") || "Civic Reputation"}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#5B8DEF]/10 border border-[#8AB6F9]/30 text-[#5B8DEF] font-mono">
                {profile?.reputationPoints || 0} pts
              </span>
            </div>

            {/* Progress to next badge */}
            {(() => {
              const { currentRank, nextBadge, progress } = getRankInfo(profile?.reputationPoints || 0);
              const prevThreshold = BADGE_RULES.find(b => b.name === currentRank)?.threshold || 0;
              return (
                <>
                  <div className="bg-slate-50 border border-[#DCE7F5] rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">Current Rank</span>
                        <span className="text-xs font-extrabold text-[#1E293B] mt-0.5 block">{currentRank}</span>
                      </div>
                      {nextBadge && (
                        <div className="text-right">
                          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">Next Level</span>
                          <span className="text-[10px] font-bold text-[#5B8DEF] mt-0.5 block">
                            {nextBadge.name} ({nextBadge.threshold} pts)
                          </span>
                        </div>
                      )}
                    </div>

                    {nextBadge && (
                      <div className="space-y-1.5">
                        <div className="w-full bg-[#ECF3FF] h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] h-full transition-all duration-500 rounded-full" 
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[9px] text-[#64748B] font-bold">
                          <span>{prevThreshold} pts</span>
                          <span>{nextBadge.threshold} pts</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Earned Badges Row */}
                  <div className="space-y-2">
                    <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">Earned Badges</span>
                    {(!profile?.badges || profile.badges.length === 0) ? (
                      <p className="text-[11px] text-[#64748B] italic">Start reporting or supporting issues to earn badges!</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {BADGE_RULES.map((b) => {
                          const isEarned = profile.badges?.includes(b.name);
                          return (
                            <div 
                              key={b.name}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[10px] font-bold transition-all ${
                                isEarned 
                                  ? "bg-gradient-to-r from-[#ECF3FF] to-[#D8ECFF] border-[#A8D8FF] text-[#1E293B] shadow-sm hover:scale-105" 
                                  : "bg-slate-50/50 border-slate-200/50 text-[#94A3B8] opacity-50 select-none"
                              }`}
                              title={isEarned ? `Earned Badge: ${b.name}` : `Locked: Reach ${b.threshold} pts`}
                            >
                              <span className="text-xs">{b.icon}</span>
                              <span>{b.name}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
          
          {/* Quick Actions Card */}
          <div className="glass-panel p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1E293B] uppercase tracking-wider mb-2">
              Quick Actions
            </h2>
            
            <Link
              href="/report"
              className="flex items-center gap-3.5 p-4 bg-slate-50 hover:bg-[#5B8DEF]/5 border border-slate-100 rounded-xl transition-all group font-bold text-xs"
            >
              <span className="text-base">📢</span>
              <div className="text-left">
                <span className="text-slate-800 block group-hover:text-[#5B8DEF]">File New Incident</span>
                <span className="text-[10px] text-[#64748B] font-semibold block mt-0.5">Submit text, voice, or image</span>
              </div>
            </Link>

            <Link
              href="/issues"
              className="flex items-center gap-3.5 p-4 bg-slate-50 hover:bg-[#8AB6F9]/5 border border-slate-100 rounded-xl transition-all group font-bold text-xs"
            >
              <span className="text-base">🗺️</span>
              <div className="text-left">
                <span className="text-slate-800 block group-hover:text-[#5B8DEF]">Browse Issues Map</span>
                <span className="text-[10px] text-[#64748B] font-semibold block mt-0.5">Explore active issues nearby</span>
              </div>
            </Link>
          </div>

          {/* Activity Feed Card */}
          <div className="glass-panel p-6">
            <h2 className="text-base font-bold text-[#1E293B] uppercase tracking-wider mb-4">
              Local Activity Feed
            </h2>
            <div className="space-y-4 text-xs">
              {[
                { label: "AI Verification Completed", text: "Water main repaired on 4th Cross Road verified by Gemini vision system.", time: "1 hr ago", icon: "✅" },
                { label: "Community Upvote Peak", text: "Garbage clearance issue in Ward 3 upvoted 14 times, priority elevated.", time: "4 hrs ago", icon: "📈" },
                { label: "New Dispatch", text: "Crew assigned to repair electrical street lamps near central park.", time: "6 hrs ago", icon: "⚡" },
              ].map((activity, idx) => (
                <div key={idx} className="flex gap-3 leading-relaxed border-l-2 border-slate-100 pl-3 relative first:pt-0 pb-1">
                  <span className="absolute -left-[7px] top-1 h-3.5 w-3.5 rounded-full bg-white border border-[#DCE7F5] text-[8px] flex items-center justify-center">
                    •
                  </span>
                  <div>
                    <span className="font-bold text-[#1E293B] block">{activity.label}</span>
                    <p className="text-[#64748B] mt-0.5 font-medium">{activity.text}</p>
                    <span className="text-[10px] text-slate-400 mt-1 block font-bold">{activity.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
