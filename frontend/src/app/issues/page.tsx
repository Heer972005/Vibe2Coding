"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "@/context/LanguageContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { fetchWithAuth } from "@/lib/api";
import dynamic from "next/dynamic";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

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
  votes: number;
}

const CATEGORIES = [
  { value: "", label: "All Categories" },
  { value: "pothole", label: "Pothole" },
  { value: "garbage", label: "Garbage & Waste" },
  { value: "water_leakage", label: "Water Leakage" },
  { value: "streetlight_failure", label: "Streetlight Failure" },
  { value: "damaged_road", label: "Damaged Road" },
  { value: "fallen_tree", label: "Fallen Tree" },
  { value: "public_hazard", label: "Public Hazard" },
];

const SEVERITIES = [
  { value: "", label: "All Severities" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

import SaaSLayout from "@/components/SaaSLayout";

export default function IssuesPage() {
  return (
    <ProtectedRoute>
      <SaaSLayout>
        <IssuesContent />
      </SaaSLayout>
    </ProtectedRoute>
  );
}

function IssuesContent() {
  const router = useRouter();
  const { t } = useTranslation();
  useAuth();
  
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  
  // Search and Filters
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");

  const fetchIssues = async () => {
    setLoading(true);
    setError(null);
    try {
      const queryParams = new URLSearchParams();
      if (search.trim()) queryParams.append("search", search.trim());
      if (category) queryParams.append("category", category);
      if (severity) queryParams.append("severity", severity);
      
      const url = `/api/issues?${queryParams.toString()}`;
      const data = await fetchWithAuth(url);
      setIssues(data);
    } catch (err: unknown) {
      console.error("Fetch issues error:", err);
      const msg = err instanceof Error ? err.message : "Failed to load issues.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIssues();
    }, 300);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category, severity]);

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
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-8">
        {/* Title Section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-10">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#1E293B]">{t("nav.issues")}</h1>
            <p className="text-[#64748B] text-sm mt-1">{t("issues.browseSubtitle")}</p>
          </div>

          {/* View Toggle */}
          <div className="flex items-center gap-1 bg-slate-100 border border-[#DCE7F5] p-1 rounded-xl shrink-0 self-start md:self-auto">
            <button
              onClick={() => setViewMode("list")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === "list"
                  ? "bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] text-white shadow-sm"
                  : "text-[#64748B] hover:text-[#1E293B]"
              }`}
            >
              {t("issues.listView")}
            </button>
            <button
              onClick={() => setViewMode("map")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === "map"
                  ? "bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] text-white shadow-sm"
                  : "text-[#64748B] hover:text-[#1E293B]"
              }`}
            >
              {t("issues.mapView")}
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8 glass-panel p-4">
          {/* Search */}
          <div className="md:col-span-2 relative">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("issues.searchPlaceholder")}
              className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-sm"
            />
            <svg className="absolute left-3.5 top-3.5 w-4 h-4 text-[#64748B]" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
            </svg>
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full glass-input rounded-xl px-4 py-2.5 text-sm text-[#64748B]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value} className="bg-white text-[#1E293B]">
                  {cat.value ? t("categories." + cat.value) : t("issues.allCategories")}
                </option>
              ))}
            </select>
          </div>

          {/* Severity Filter */}
          <div>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="w-full glass-input rounded-xl px-4 py-2.5 text-sm text-[#64748B]"
            >
              {SEVERITIES.map((sev) => (
                <option key={sev.value} value={sev.value} className="bg-white text-[#1E293B]">
                  {sev.value ? t("severities." + sev.value) : t("issues.allSeverities")}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-[#EB5757]/30 text-[#EB5757] text-sm mb-6">
            {error}
          </div>
        )}

        {/* Loading Spinner */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center mb-4">
              <div className="h-12 w-12 rounded-full border-4 border-[#5B8DEF]/20 border-t-[#5B8DEF] animate-spin"></div>
            </div>
            <p className="text-[#64748B] text-sm">{t("issues.loadingReports")}</p>
          </div>
        ) : issues.length === 0 ? (
          <div className="py-20 bg-white border border-dashed border-[#DCE7F5] rounded-3xl text-center">
            <svg className="mx-auto h-12 w-12 text-[#94A3B8] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <h3 className="text-[#1E293B] font-bold text-lg">{t("issues.noIssuesFound")}</h3>
            <p className="text-[#64748B] text-sm mt-1 mb-6">{t("issues.beFirst")}</p>
            <Link
              href="/report"
              className="px-5 py-2.5 text-xs font-bold bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white rounded-xl shadow-sm transition-all inline-block"
            >
              {t("nav.report")}
            </Link>
          </div>
        ) : (
          /* Conditional View */
          viewMode === "list" ? (
            /* Issue Cards Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {issues.map((issue) => (
                <div 
                  key={issue.id}
                  onClick={() => router.push(`/issues/${issue.id}`)}
                  className="p-6 rounded-2xl glass-panel hover:border-[#5B8DEF]/30 backdrop-blur-sm hover:scale-[1.01] transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4 gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider bg-slate-50 border border-[#DCE7F5] text-[#64748B] group-hover:text-[#5B8DEF] transition-colors uppercase">
                        {getCategoryLabel(issue.category)}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize ${getSeverityBadge(issue.severity)}`}>
                        {t("severities." + issue.severity) || issue.severity}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-[#1E293B] mb-2 line-clamp-1 group-hover:text-[#5B8DEF] transition-colors">
                      {issue.title}
                    </h3>
                    
                    <p className="text-[#64748B] text-xs line-clamp-2 mb-4 leading-relaxed">
                      {issue.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#DCE7F5] text-[11px] text-[#64748B] flex flex-col gap-2">
                    <div className="flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                      </svg>
                      <span className="truncate text-[#64748B]">{issue.location.address}</span>
                    </div>

                    <div className="flex items-center justify-between mt-1 text-[10px] text-[#64748B]">
                      <span>{t("details.reportedOn")} {formatDate(issue.reportedAt)}</span>
                      <span className="px-2 py-0.5 rounded bg-[#5B8DEF]/10 border border-[#A8D8FF] text-[10px] text-[#5B8DEF] uppercase font-mono font-bold">
                        {t(`issues.${issue.status}`) || issue.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <MapView issues={issues} />
          )
        )}
    </div>
  );
}
