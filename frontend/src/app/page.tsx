"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "@/context/LanguageContext";
import LanguageSelector from "@/components/LanguageSelector";
import AppLogo from "@/components/AppLogo";

export default function Home() {
  const { user, loading } = useAuth();
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F7FC] to-[#EEF4FA] text-[#1E293B] flex flex-col justify-between font-sans selection:bg-[#5B8DEF]/30 selection:text-[#1E293B] overflow-x-hidden relative">
      {/* Background Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[#5B8DEF]/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#8AB6F9]/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-[#DCE7F5] backdrop-blur-md bg-[#F3F7FC]/80 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <AppLogo />
          
          <div className="flex items-center gap-4">
            <LanguageSelector />
            {loading ? (
              <span className="text-[#64748B] text-sm">{t("home.checkingSession")}</span>
            ) : user ? (
              <div className="flex items-center gap-4">
                <span className="text-[#64748B] text-sm hidden sm:inline">
                  {t("home.signedInAs")} <strong className="text-[#1E293B]">{user.displayName}</strong>
                </span>
                <Link
                  href="/dashboard"
                  className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white rounded-xl shadow-md transition-all active:scale-[0.98]"
                >
                  {t("nav.dashboard")}
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="px-4 py-2 text-xs font-semibold text-[#64748B] hover:text-[#1E293B] bg-white border border-[#DCE7F5] rounded-xl transition-all"
                >
                  {t("auth.signInBtn")}
                </Link>
                <Link
                  href="/signup"
                  className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white rounded-xl shadow-md shadow-[#5B8DEF]/10 transition-all active:scale-[0.98]"
                >
                  {t("auth.signUpBtn")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Hero Section */}
      <main className="max-w-7xl mx-auto px-6 py-20 flex-grow flex flex-col justify-center relative z-10 w-full">
        <div className="max-w-3xl">
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6">
            <span className="block text-[#5B8DEF] text-lg md:text-xl font-bold tracking-wider uppercase mb-3">
              {t("home.tagline")}
            </span>
            <span className="block text-[#1E293B]">
              {t("nav.title")}
            </span>
          </h1>
          <p className="text-[#64748B] text-lg md:text-xl leading-relaxed mb-10 max-w-2xl">
            {t("home.subtitle")}
          </p>

          <div className="flex flex-wrap gap-4 mb-16">
            {user ? (
              <Link
                href="/dashboard"
                className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white font-bold text-sm shadow-md shadow-[#5B8DEF]/10 transition-all active:scale-[0.98] flex items-center gap-2"
              >
                {t("home.dashboardBtn")}
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path>
                </svg>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white font-bold text-sm shadow-md shadow-[#5B8DEF]/10 transition-all active:scale-[0.98] flex items-center gap-2"
                >
                  {t("home.getStarted")}
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path>
                  </svg>
                </Link>
                <Link
                  href="/signup"
                  className="px-6 py-3.5 rounded-xl bg-white border border-[#DCE7F5] hover:bg-[#F8FBFF] text-[#64748B] hover:text-[#1E293B] font-semibold text-sm transition-all"
                >
                  {t("home.createAccount")}
                </Link>
              </>
            )}
          </div>

          {/* Monorepo Architecture Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Frontend Architecture Card */}
            <div className="p-6 rounded-2xl bg-white border border-[#DCE7F5] shadow-sm hover:shadow-md hover:bg-[#F8FBFF] transition-all duration-300 group">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-8 w-8 rounded-lg bg-[#5B8DEF]/10 flex items-center justify-center text-[#5B8DEF] group-hover:bg-[#5B8DEF]/20 transition-all">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                  </svg>
                </div>
                <h3 className="font-bold text-lg text-[#1E293B]">{t("home.frontendTitle")}</h3>
              </div>
              <ul className="space-y-2 text-[#64748B] text-sm font-medium">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5B8DEF]"></span>
                  Next.js 15 (App Router)
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5B8DEF]"></span>
                  TypeScript Configured
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5B8DEF]"></span>
                  Firebase Auth & Mock System
                </li>
              </ul>
            </div>

            {/* Backend Architecture Card */}
            <div className="p-6 rounded-2xl bg-white border border-[#DCE7F5] shadow-sm hover:shadow-md hover:bg-[#F8FBFF] transition-all duration-300 group">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-8 w-8 rounded-lg bg-[#8AB6F9]/10 flex items-center justify-center text-[#8AB6F9] group-hover:bg-[#8AB6F9]/20 transition-all">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01"></path>
                  </svg>
                </div>
                <h3 className="font-bold text-lg text-[#1E293B]">{t("home.backendTitle")}</h3>
              </div>
              <ul className="space-y-2 text-[#64748B] text-sm font-medium">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8AB6F9]"></span>
                  FastAPI Server
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8AB6F9]"></span>
                  Token-based Auth Middleware
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8AB6F9]"></span>
                  Role-based Permissions Guards
                </li>
              </ul>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DCE7F5] bg-[#EEF4FA]/50 py-8 relative z-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-[#64748B] text-sm">
            &copy; {new Date().getFullYear()} {t("nav.title")}. Phase 2 Complete.
          </p>
          <div className="flex gap-6 text-sm text-[#64748B]">
            <span className="hover:text-[#1E293B] cursor-default transition-colors">Monorepo Structure</span>
            <span className="hover:text-[#1E293B] cursor-default transition-colors">Firebase Auth / Mock Auth</span>
            <span className="hover:text-[#1E293B] cursor-default transition-colors">Role Management</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
