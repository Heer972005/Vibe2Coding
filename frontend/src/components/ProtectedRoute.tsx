"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-zinc-100 font-sans">
        {/* Sleek, premium loader */}
        <div className="relative flex items-center justify-center mb-6">
          <div className="h-16 w-16 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin"></div>
          <div className="absolute h-10 w-10 rounded-full border-4 border-violet-500/20 border-b-violet-500 animate-spin-reverse"></div>
        </div>
        <p className="text-zinc-400 text-sm tracking-widest uppercase animate-pulse">
          Securing Session...
        </p>
        
        {/* Custom tailwind keyframe inline for reverse spin */}
        <style jsx global>{`
          @keyframes spin-reverse {
            from {
              transform: rotate(360deg);
            }
            to {
              transform: rotate(0deg);
            }
          }
          .animate-spin-reverse {
            animation: spin-reverse 1.5s linear infinite;
          }
        `}</style>
      </div>
    );
  }

  // If user is authenticated, render children
  return user ? <>{children}</> : null;
};
