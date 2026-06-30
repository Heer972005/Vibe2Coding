"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { PublicRoute } from "@/components/PublicRoute";
import { IS_MOCK_MODE } from "@/lib/firebase";
import { useTranslation } from "@/context/LanguageContext";
import LanguageSelector from "@/components/LanguageSelector";

export default function LoginPage() {
  return (
    <PublicRoute>
      <LoginContent />
    </PublicRoute>
  );
}

function LoginContent() {
  const { login, error } = useAuth();
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setLocalError(t("auth.fillAllFields"));
      return;
    }
    
    setLocalError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("auth.loginFailed");
      setLocalError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickLogin = async (presetEmail: string) => {
    setEmail(presetEmail);
    setPassword("password123");
    setLocalError(null);
    setIsSubmitting(true);
    try {
      await login(presetEmail, "password123");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("auth.loginFailed");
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
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
            </svg>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B]">
            {t("auth.welcomeBack")}
          </h2>
          <p className="text-[#64748B] text-sm mt-1">{t("auth.signInTitle")}</p>
        </div>

        {/* Error Alert */}
        {(localError || error) && (
          <div className="p-4 rounded-xl bg-red-50 border border-[#EB5757]/30 text-red-600 text-sm mb-6 flex items-start gap-3">
            <span>⚠️</span>
            <div>{localError || error}</div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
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
              placeholder="••••••••"
              disabled={isSubmitting}
            />
          </div>

          <button
            type="submit"
            className="w-full h-12 mt-2 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white font-bold text-sm shadow-md shadow-[#5B8DEF]/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                {t("auth.signingIn")}
              </>
            ) : (
              t("auth.signInBtn")
            )}
          </button>
        </form>

        {/* Quick Logins (Mock Mode Only) */}
        {IS_MOCK_MODE && (
          <div className="mt-8 pt-6 border-t border-[#DCE7F5]">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[#64748B] text-xs font-bold uppercase tracking-wider">{t("auth.quickTesting")}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#5B8DEF]/10 border border-[#A8D8FF] text-[#5B8DEF] uppercase">
                {t("auth.mockMode")}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleQuickLogin("citizen@test.com")}
                className="py-2.5 px-1.5 rounded-lg bg-slate-50 hover:bg-[#5B8DEF]/10 border border-[#DCE7F5] text-[11px] font-bold text-[#5B8DEF] hover:text-[#5B8DEF] transition-all text-center truncate cursor-pointer"
                disabled={isSubmitting}
              >
                {t("auth.citizen")}
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin("repair@test.com")}
                className="py-2.5 px-1.5 rounded-lg bg-slate-50 hover:bg-[#5B8DEF]/10 border border-[#DCE7F5] text-[11px] font-bold text-[#5B8DEF] hover:text-[#5B8DEF] transition-all text-center truncate cursor-pointer"
                disabled={isSubmitting}
              >
                {t("auth.repairTeam")}
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin("authority@test.com")}
                className="py-2.5 px-1.5 rounded-lg bg-slate-50 hover:bg-[#5B8DEF]/10 border border-[#DCE7F5] text-[11px] font-bold text-[#5B8DEF] hover:text-[#5B8DEF] transition-all text-center truncate cursor-pointer"
                disabled={isSubmitting}
              >
                {t("auth.authority")}
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 text-center text-sm">
          <span className="text-[#64748B]">{t("auth.needAccount")} </span>
          <Link href="/signup" className="text-[#5B8DEF] hover:text-[#5B8DEF] font-bold transition-colors">
            {t("auth.signUpBtn")}
          </Link>
        </div>
      </div>
    </div>
  );
}
