"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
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

export default function IssuesPage() {
  return (
    <ProtectedRoute>
      <IssuesContent />
    </ProtectedRoute>
  );
}

function IssuesContent() {
  const router = useRouter();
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
    // Debounce search input
    const timer = setTimeout(() => {
      fetchIssues();
    }, 300);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category, severity]);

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
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans pb-16 relative overflow-x-hidden">
      {/* Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
              </svg>
            </Link>
            <span className="font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-zinc-300">
              Community Hero AI
            </span>
          </div>

          <div className="flex items-center gap-4">
            <Link 
              href="/dashboard"
              className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all"
            >
              Dashboard
            </Link>
            <Link
              href="/report"
              className="px-4 py-2 text-xs font-semibold bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-750 text-white rounded-xl shadow-lg shadow-indigo-500/20 transition-all active:scale-[0.98]"
            >
              Report Issue
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 mt-12 relative z-10">
        {/* Title Section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-10">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">Community Issues</h1>
            <p className="text-zinc-400 text-sm mt-1">Browse, search, and verify reported issues in your neighborhood.</p>
          </div>

          {/* View Toggle */}
          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 p-1 rounded-xl shrink-0 self-start md:self-auto">
            <button
              onClick={() => setViewMode("list")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === "list"
                  ? "bg-indigo-650 text-white shadow-md border border-indigo-500/20"
                  : "text-zinc-450 hover:text-white"
              }`}
            >
              List View
            </button>
            <button
              onClick={() => setViewMode("map")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === "map"
                  ? "bg-indigo-650 text-white shadow-md border border-indigo-500/20"
                  : "text-zinc-450 hover:text-white"
              }`}
            >
              Map View
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8 bg-zinc-900/40 p-4 border border-zinc-800/80 rounded-2xl backdrop-blur-sm">
          {/* Search */}
          <div className="md:col-span-2 relative">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, description, or address..."
              className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
            />
            <svg className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
            </svg>
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors text-zinc-400"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value} className="bg-zinc-950 text-zinc-300">
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          {/* Severity Filter */}
          <div>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors text-zinc-400"
            >
              {SEVERITIES.map((sev) => (
                <option key={sev.value} value={sev.value} className="bg-zinc-950 text-zinc-300">
                  {sev.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm mb-6">
            {error}
          </div>
        )}

        {/* Loading Spinner */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center mb-4">
              <div className="h-12 w-12 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin"></div>
            </div>
            <p className="text-zinc-500 text-sm">Loading reports...</p>
          </div>
        ) : issues.length === 0 ? (
          <div className="py-20 bg-zinc-900/10 border border-dashed border-zinc-800/80 rounded-2xl text-center">
            <svg className="mx-auto h-12 w-12 text-zinc-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <h3 className="text-zinc-300 font-bold text-lg">No issues found</h3>
            <p className="text-zinc-500 text-sm mt-1 mb-6">Be the first to report an issue in your area.</p>
            <Link
              href="/report"
              className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md transition-all inline-block"
            >
              Report Issue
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
                  className="p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 hover:border-zinc-700 backdrop-blur-sm hover:scale-[1.01] transition-all duration-300 cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4 gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider bg-zinc-950 border border-zinc-800 text-zinc-400 group-hover:text-indigo-400 transition-colors uppercase">
                        {getCategoryLabel(issue.category)}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize ${getSeverityBadge(issue.severity)}`}>
                        {issue.severity}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white mb-2 line-clamp-1 group-hover:text-indigo-300 transition-colors">
                      {issue.title}
                    </h3>
                    
                    <p className="text-zinc-450 text-xs line-clamp-2 mb-4 leading-relaxed">
                      {issue.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-zinc-950/80 text-[11px] text-zinc-500 flex flex-col gap-2">
                    <div className="flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 text-zinc-650 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                      </svg>
                      <span className="truncate">{issue.location.address}</span>
                    </div>

                    <div className="flex items-center justify-between mt-1 text-[10px] text-zinc-500">
                      <span>Reported {formatDate(issue.reportedAt)}</span>
                      <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-[10px] text-zinc-455 uppercase font-mono">
                        {issue.status}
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
      </main>
    </div>
  );
}
