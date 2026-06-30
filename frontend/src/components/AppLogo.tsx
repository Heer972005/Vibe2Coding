"use client";

import React from "react";
import Image from "next/image";

interface AppLogoProps {
  collapsed?: boolean;
  className?: string;
}

export default function AppLogo({ collapsed = false, className = "" }: AppLogoProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative flex-shrink-0 h-9 w-9 flex items-center justify-center">
        <Image
          src="/community-hero-logo.png"
          alt="Community Hero Logo"
          width={36}
          height={36}
          className="object-contain"
          priority
        />
      </div>
      {!collapsed && (
        <span className="font-extrabold text-base tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-[#1E293B] to-[#475569]">
          Community Hero AI
        </span>
      )}
    </div>
  );
}
