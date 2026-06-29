"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { fetchWithAuth } from "@/lib/api";
import Link from "next/link";

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}

function DashboardContent() {
  const { user, logout } = useAuth();
  const [apiResponse, setApiResponse] = useState<unknown>(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const testEndpoint = async (endpoint: string) => {
    setApiLoading(true);
    setApiError(null);
    setApiResponse(null);
    try {
      const data = await fetchWithAuth(endpoint);
      setApiResponse(data);
    } catch (err: unknown) {
      console.error(`Error fetching ${endpoint}:`, err);
      const message = err instanceof Error ? err.message : "Failed to fetch resource.";
      setApiError(message);
    } finally {
      setApiLoading(false);
    }
  };

  const getRoleBadgeStyle = (role?: string) => {
    switch (role) {
      case "authority":
        return "bg-rose-500/10 border-rose-500/30 text-rose-400";
      case "repair_team":
        return "bg-amber-500/10 border-amber-500/30 text-amber-400";
      default: // citizen
        return "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
    }
  };

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case "authority":
        return "Authority Officer";
      case "repair_team":
        return "Maintenance & Repair Team";
      default:
        return "Local Citizen";
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans relative overflow-x-hidden">
      {/* Background Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
              </svg>
            </div>
            <span className="font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-zinc-300">
              Community Hero AI
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-semibold text-zinc-200">{user?.displayName}</span>
              <span className="text-xs text-zinc-500">{user?.email}</span>
            </div>
            <button
              onClick={logout}
              className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl active:scale-[0.98] transition-all"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Dashboard Content */}
      <main className="max-w-7xl mx-auto px-6 py-12 flex-grow w-full relative z-10">
        <div className="mb-10">
          <span className="px-3 py-1 rounded-full text-[10px] font-bold tracking-widest bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 uppercase">
            Ops Dashboard
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-white mt-3">
            Welcome back, {user?.displayName}
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Access secure operations and test server routing parameters.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* User Profile Card */}
          <div className="lg:col-span-1 p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 backdrop-blur-sm">
            <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <svg className="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
              </svg>
              Account Information
            </h2>
            
            <div className="space-y-4">
              <div>
                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Assigned Role</span>
                <div className={`mt-1.5 inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${getRoleBadgeStyle(user?.role)}`}>
                  {getRoleLabel(user?.role)}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Full Name</span>
                <span className="text-sm font-semibold text-zinc-200 mt-1 block">{user?.displayName}</span>
              </div>

              <div>
                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Email Address</span>
                <span className="text-sm font-semibold text-zinc-200 mt-1 block">{user?.email}</span>
              </div>

              <div>
                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Secure User ID</span>
                <code className="text-xs bg-zinc-950 px-2 py-1 rounded border border-zinc-800/50 text-indigo-400 font-mono mt-1 block break-all">
                  {user?.uid}
                </code>
              </div>
            </div>
          </div>

          {/* Interactive Testing Panel */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 backdrop-blur-sm flex flex-col justify-between">
            <div>
              <h2 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                <svg className="w-5 h-5 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
                </svg>
                API Auth & Role Middleware Tester
              </h2>
              <p className="text-zinc-400 text-sm mb-6">
                Directly call authenticated and role-restricted backend APIs to verify that the route guards, JWT authentication header parser, and FastAPI permissions work.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-4 mb-6">
                <Link
                  href="/issues"
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md active:scale-[0.98]"
                >
                  View Issues Map & List
                </Link>

                {user?.role === "repair_team" && (
                  <Link
                    href="/repair-tasks"
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-xs font-bold transition-all shadow-md active:scale-[0.98]"
                  >
                    Go to Repair Dashboard
                  </Link>
                )}

                {user?.role === "authority" && (
                  <Link
                    href="/authority-dashboard"
                    className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-zinc-950 text-xs font-bold transition-all shadow-md active:scale-[0.98]"
                  >
                    Go to Authority Dashboard
                  </Link>
                )}

                <button
                  onClick={() => testEndpoint("/api/me")}
                  className="px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-850 hover:border-indigo-500/35 text-xs font-semibold text-indigo-400 hover:text-white transition-all duration-300"
                  disabled={apiLoading}
                >
                  Call /api/me (Auth Route)
                </button>
                <button
                  onClick={() => testEndpoint("/api/admin-only")}
                  className="px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-850 hover:border-violet-500/35 text-xs font-semibold text-violet-400 hover:text-white transition-all duration-300"
                  disabled={apiLoading}
                >
                  Call /api/admin-only (Authority Route)
                </button>
              </div>

              {/* API Result Display */}
              <div className="bg-zinc-950 rounded-xl border border-zinc-850 p-4 min-h-[160px] flex flex-col justify-between font-mono text-xs relative">
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                  <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Console Output</span>
                </div>

                <div className="flex-grow overflow-auto max-h-[220px] text-zinc-300">
                  {apiLoading ? (
                    <div className="flex items-center gap-2 text-zinc-500">
                      <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Sending authorized request...
                    </div>
                  ) : apiError ? (
                    <div className="text-rose-400">
                      <span className="text-rose-500 font-bold">ERROR: </span>
                      {apiError}
                    </div>
                  ) : apiResponse ? (
                    <div>
                      <span className="text-emerald-400 font-bold">STATUS: 200 OK</span>
                      <pre className="mt-2 text-zinc-300 bg-zinc-900/40 p-2.5 rounded border border-zinc-900 overflow-auto">
                        {JSON.stringify(apiResponse, null, 2)}
                      </pre>
                    </div>
                  ) : (
                    <span className="text-zinc-600">Select an API action above to execute. Headers will automatically attach your session token.</span>
                  )}
                </div>
              </div>
            </div>
            
            {/* Quick status message */}
            <div className="mt-6 text-zinc-500 text-xs">
              Authenticated UID: <span className="text-zinc-400">{user?.uid}</span> • Role privileges: <span className="text-zinc-400 font-bold capitalize">{user?.role}</span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 bg-zinc-950 py-6 text-center text-xs text-zinc-500">
        &copy; {new Date().getFullYear()} Community Hero AI • Phase 2 Auth/Role Active
      </footer>
    </div>
  );
}
