"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { PublicRoute } from "@/components/PublicRoute";
import { useTranslation } from "@/context/LanguageContext";
import LanguageSelector from "@/components/LanguageSelector";

export default function SignupPage() {
  return (
    <PublicRoute>
      <SignupContent />
    </PublicRoute>
  );
}

function SignupContent() {
  const { signup, error } = useAuth();
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"citizen" | "repair_team" | "authority">("citizen");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName || !email || !password || !role) {
      setLocalError(t("auth.fillAllFields"));
      return;
    }
    if (password.length < 6) {
      setLocalError(t("auth.passwordMinLength"));
      return;
    }

    setLocalError(null);
    setIsSubmitting(true);
    try {
      await signup(email, password, displayName, role);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("auth.signupFailed");
      setLocalError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F7FC] to-[#EEF4FA] text-[#1E293B] flex items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Language Selector Top Right */}
      <div className="absolute top-6 right-6 z-20">
        <LanguageSelector />
      </div>

      {/* Background Glows */}
      <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] bg-[#5B8DEF]/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] bg-[#8AB6F9]/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="w-full max-w-md bg-white border border-[#DCE7F5] rounded-3xl p-8 shadow-2xl relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-[#5B8DEF] to-[#8AB6F9] flex items-center justify-center shadow-md shadow-[#5B8DEF]/25 mx-auto mb-4">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"></path>
            </svg>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B]">
            {t("auth.signUpTitle")}
          </h2>
          <p className="text-[#64748B] text-sm mt-1">{t("auth.signUpSubtitle")}</p>
        </div>

        {/* Error Alert */}
        {(localError || error) && (
          <div className="p-4 rounded-xl bg-red-50 border border-[#EB5757]/30 text-red-600 text-sm mb-6 flex items-start gap-3">
            <span>⚠️</span>
            <div>{localError || error}</div>
          </div>
        )}

        {/* Signup Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[#1E293B] text-xs font-bold uppercase tracking-wider mb-2">{t("auth.fullName")}</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-slate-50 border border-[#DCE7F5] text-[#1E293B] placeholder-[#64748B] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#5B8DEF] focus:bg-white transition-colors"
              placeholder="e.g. John Doe"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-[#1E293B] text-xs font-bold uppercase tracking-wider mb-2">{t("auth.email")}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-slate-50 border border-[#DCE7F5] text-[#1E293B] placeholder-[#64748B] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#5B8DEF] focus:bg-white transition-colors"
              placeholder="e.g. name@example.com"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-[#1E293B] text-xs font-bold uppercase tracking-wider mb-2">{t("auth.password")}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-slate-50 border border-[#DCE7F5] text-[#1E293B] placeholder-[#64748B] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#5B8DEF] focus:bg-white transition-colors"
              placeholder="Min. 6 characters"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-[#1E293B] text-xs font-bold uppercase tracking-wider mb-2">{t("auth.role")}</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setRole("citizen")}
                className={`py-3 px-1 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer ${
                  role === "citizen"
                    ? "bg-[#5B8DEF]/10 border-[#5B8DEF] text-[#5B8DEF] shadow-sm"
                    : "bg-slate-50 border-[#DCE7F5] text-[#64748B] hover:bg-slate-105"
                }`}
                disabled={isSubmitting}
              >
                {t("auth.citizen")}
              </button>
              <button
                type="button"
                onClick={() => setRole("repair_team")}
                className={`py-3 px-1 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer ${
                  role === "repair_team"
                    ? "bg-[#5B8DEF]/10 border-[#5B8DEF] text-[#5B8DEF] shadow-sm"
                    : "bg-slate-50 border-[#DCE7F5] text-[#64748B] hover:bg-slate-105"
                }`}
                disabled={isSubmitting}
              >
                {t("auth.repairTeam")}
              </button>
              <button
                type="button"
                onClick={() => setRole("authority")}
                className={`py-3 px-1 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer ${
                  role === "authority"
                    ? "bg-[#5B8DEF]/10 border-[#5B8DEF] text-[#5B8DEF] shadow-sm"
                    : "bg-slate-50 border-[#DCE7F5] text-[#64748B] hover:bg-slate-105"
                }`}
                disabled={isSubmitting}
              >
                {t("auth.authority")}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-12 mt-4 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white font-bold text-sm shadow-md shadow-[#5B8DEF]/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                {t("auth.creatingAccount")}
              </>
            ) : (
              t("auth.signUpBtn")
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-sm">
          <span className="text-[#64748B]">{t("auth.alreadyHaveAccount")} </span>
          <Link href="/login" className="text-[#5B8DEF] hover:text-[#5B8DEF] font-bold transition-colors">
            {t("auth.signInBtn")}
          </Link>
        </div>
      </div>
    </div>
  );
}
