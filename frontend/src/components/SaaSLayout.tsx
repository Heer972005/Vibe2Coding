"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "@/context/LanguageContext";
import { usePathname } from "next/navigation";
import Link from "next/link";
import LanguageSelector from "./LanguageSelector";
import { motion, AnimatePresence } from "framer-motion";
import AppLogo from "./AppLogo";

interface SaaSLayoutProps {
  children: React.ReactNode;
}

export default function SaaSLayout({ children }: SaaSLayoutProps) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const pathname = usePathname();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Simulated notifications
  const [notifications, setNotifications] = useState([
    { id: 1, text: "AI classified new pothole report in Koramangala", time: "2 mins ago", unread: true },
    { id: 2, text: "Priority score elevated for sewage issue #412", time: "10 mins ago", unread: true },
    { id: 3, text: "Repair Team 3 dispatched to Ward 7 water leakage", time: "1 hr ago", unread: false },
    { id: 4, text: "Gemini verified resolution for street light outage", time: "2 hrs ago", unread: false },
  ]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const getBreadcrumbs = () => {
    const parts = pathname.split("/").filter(Boolean);
    const crumbs = [
      { name: t("nav.home") || "Home", path: "/dashboard" },
      ...parts.map((part, index) => {
        const path = "/" + parts.slice(0, index + 1).join("/");
        // Format name prettily
        let name = part.charAt(0).toUpperCase() + part.slice(1);
        if (part === "authority-dashboard") name = t("dashboard.goToAuthorityBtn") || "Authority Console";
        if (part === "digital-twin") name = "Digital Twin";
        if (part === "simulator") name = "Simulator";
        if (part === "repair-tasks") name = "Repair Console";
        if (part === "issues") name = "Issues Feed";
        if (part === "report") name = "Report Issue";
        return { name, path };
      }),
    ];

    // Filter duplicates by path
    const seen = new Set();
    return crumbs.filter(c => {
      if (seen.has(c.path)) return false;
      seen.add(c.path);
      return true;
    });
  };

  const navItems = [
    { name: t("nav.dashboard") || "Citizen Dashboard", path: "/dashboard", icon: "📊" },
    { name: "Issues Feed", path: "/issues", icon: "📋" },
    { name: "Report Issue", path: "/report", icon: "✍️" },
  ];

  // Role conditional nav items
  if (user?.role === "authority") {
    navItems.push(
      { name: "Authority Dashboard", path: "/authority-dashboard", icon: "🏛️" },
      { name: "Digital Twin Map", path: "/digital-twin", icon: "🌐" },
      { name: "What-If Simulator", path: "/simulator", icon: "🧪" }
    );
  } else if (user?.role === "repair_team") {
    navItems.push({ name: "Repair Tasks", path: "/repair-tasks", icon: "🔧" });
  }

  const markAllRead = () => {
    setNotifications(notifications.map(n => ({ ...n, unread: false })));
  };

  const unreadCount = notifications.filter(n => n.unread).length;

  return (
    <div className="min-h-screen bg-transparent text-[#1E293B] flex font-sans antialiased">
      
      {/* Sidebar for Desktop */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#ECF3FF] border-r border-[#DCE7F5] sticky top-0 h-screen transition-all shadow-[4px_0_24px_rgba(91,141,239,0.02)]">
        {/* Brand Logo */}
        <div className="h-20 px-6 flex items-center border-b border-[#DCE7F5]">
          <AppLogo />
        </div>

        {/* Navigation links */}
        <nav className="flex-grow px-4 py-6 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = pathname === item.path;
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  active
                    ? "bg-[#5B8DEF]/10 text-[#5B8DEF]"
                    : "text-[#64748B] hover:bg-[#EEF4FA] hover:text-[#1E293B]"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* User Quick Info */}
        <div className="p-4 border-t border-[#DCE7F5] bg-[#EEF4FA]/50 flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-[#5B8DEF] to-[#B8D8FF] flex items-center justify-center text-white font-extrabold shadow-sm">
            {user?.displayName ? user.displayName.charAt(0).toUpperCase() : "U"}
          </div>
          <div className="flex-grow overflow-hidden">
            <span className="text-xs font-bold text-[#1E293B] block truncate">{user?.displayName}</span>
            <span className="text-[10px] text-[#64748B] uppercase tracking-wider block font-semibold">{user?.role}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-black z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
              className="fixed top-0 bottom-0 left-0 w-64 bg-[#ECF3FF] z-50 flex flex-col shadow-2xl border-r border-[#DCE7F5]"
            >
              <div className="h-20 px-6 flex items-center justify-between border-b border-[#DCE7F5]">
                <AppLogo />
                <button onClick={() => setSidebarOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                  ✕
                </button>
              </div>

              <nav className="flex-grow px-4 py-6 space-y-1.5 overflow-y-auto">
                {navItems.map((item) => {
                  const active = pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      href={item.path}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                        active
                          ? "bg-[#5B8DEF]/10 text-[#5B8DEF]"
                          : "text-[#64748B] hover:bg-[#EEF4FA] hover:text-[#1E293B]"
                      }`}
                    >
                      <span className="text-lg">{item.icon}</span>
                      {item.name}
                    </Link>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-[#DCE7F5] flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-slate-100 flex items-center justify-center font-bold">
                  {user?.displayName?.charAt(0)}
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">{user?.displayName}</span>
                  <button onClick={logout} className="text-[10px] text-red-500 font-bold hover:underline">
                    {t("nav.signOut")}
                  </button>
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Wrapper */}
      <div className="flex-grow flex flex-col min-w-0 min-h-screen">
        
        {/* Sticky Topbar */}
        <header className={`sticky top-0 z-30 transition-all duration-300 ${
          scrolled 
            ? "bg-[#F3F7FC]/80 backdrop-blur-md border-b border-[#DCE7F5] shadow-[0_2px_12px_rgba(91,141,239,0.02)]" 
            : "bg-transparent"
        }`}>
          <div className="h-20 px-6 flex items-center justify-between gap-4">
            
            {/* Left side: Hamburger (mobile) + Breadcrumbs */}
            <div className="flex items-center gap-4 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-[#DCE7F5] hover:bg-white text-[#64748B] active:scale-95 transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              {/* Breadcrumbs */}
              <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#64748B] min-w-0">
                {getBreadcrumbs().map((b, idx, arr) => (
                  <React.Fragment key={`${b.path}-${idx}`}>
                    <Link href={b.path} className="hover:text-[#5B8DEF] transition-colors truncate max-w-[120px]">
                      {b.name}
                    </Link>
                    {idx < arr.length - 1 && <span className="text-slate-300">/</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Right side: Language + Notifications + Profile Dropdown */}
            <div className="flex items-center gap-4">
              
              <LanguageSelector />

              {/* Notification Center */}
              <div className="relative">
                <button
                  onClick={() => {
                    setNotifOpen(!notifOpen);
                    setProfileOpen(false);
                  }}
                  className="relative p-2.5 rounded-xl border border-[#DCE7F5] bg-white hover:bg-[#F8FBFF] transition-all text-[#64748B] active:scale-95"
                >
                  🔔
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-[#F59A9A] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2.5 w-80 bg-white border border-[#DCE7F5] rounded-2xl shadow-xl z-50 overflow-hidden"
                      >
                        <div className="p-4 border-b border-[#DCE7F5] flex justify-between items-center bg-[#EEF4FA]/50">
                          <span className="text-xs font-bold text-slate-800">Notifications</span>
                          {unreadCount > 0 && (
                            <button onClick={markAllRead} className="text-[10px] text-[#5B8DEF] font-bold hover:underline">
                              Mark all as read
                            </button>
                          )}
                        </div>
                        <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                          {notifications.map((n) => (
                            <div key={n.id} className={`p-4 text-xs transition-colors hover:bg-slate-50 ${n.unread ? "bg-[#5B8DEF]/5" : ""}`}>
                              <p className="text-slate-700 leading-relaxed">{n.text}</p>
                              <span className="text-[10px] text-slate-400 mt-1 block font-semibold">{n.time}</span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  onClick={() => {
                    setProfileOpen(!profileOpen);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 p-1.5 pr-3 rounded-xl border border-[#DCE7F5] bg-white hover:bg-[#F8FBFF] transition-all text-left active:scale-95 cursor-pointer"
                >
                  <div className="h-8.5 w-8.5 rounded-lg bg-gradient-to-tr from-[#5B8DEF] to-[#8AB6F9] flex items-center justify-center text-white font-extrabold">
                    {user?.displayName ? user.displayName.charAt(0).toUpperCase() : "U"}
                  </div>
                  <div className="hidden md:block">
                    <span className="text-xs font-bold text-[#1E293B] block line-clamp-1">{user?.displayName}</span>
                    <span className="text-[9px] text-[#64748B] font-semibold block capitalize">{user?.role}</span>
                  </div>
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2.5 w-56 bg-white border border-[#DCE7F5] rounded-2xl shadow-xl z-50 p-2 space-y-1"
                      >
                        <div className="p-3 border-b border-[#DCE7F5] text-xs">
                          <span className="font-bold text-[#1E293B] block">{user?.displayName}</span>
                          <span className="text-[#64748B] block truncate font-medium mt-0.5">{user?.email}</span>
                        </div>
                        <Link
                          href="/dashboard"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 w-full px-3 py-2.5 text-xs text-slate-700 hover:bg-slate-50 rounded-lg transition-colors font-semibold"
                        >
                          👤 Profile
                        </Link>
                        <button
                          onClick={() => {
                            setProfileOpen(false);
                            logout();
                          }}
                          className="flex items-center gap-2.5 w-full px-3 py-2.5 text-xs text-red-500 hover:bg-red-50 rounded-lg transition-colors font-bold text-left"
                        >
                          🚪 {t("nav.signOut") || "Sign Out"}
                        </button>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

            </div>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-grow p-6 md:p-8 max-w-7xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </main>
      </div>

    </div>
  );
}
