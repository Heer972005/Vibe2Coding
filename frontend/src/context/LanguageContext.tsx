"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import en from "../locales/en.json";
import hi from "../locales/hi.json";
import gu from "../locales/gu.json";

export type Language = "en" | "hi" | "gu";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const translations: Record<Language, any> = { en, hi, gu };

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  tDefault: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    const saved = localStorage.getItem("preferred_language") as Language;
    if (saved && (saved === "en" || saved === "hi" || saved === "gu")) {
      setLanguageState(saved);
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("preferred_language", lang);
  };

  const getTranslation = (lang: Language, key: string): string => {
    const dict = translations[lang] || translations["en"];
    const parts = key.split(".");
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let current: any = dict;
    for (const part of parts) {
      if (current && typeof current === "object" && part in current) {
        current = current[part];
      } else {
        // Fallback to English
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let fallback: any = translations["en"];
        for (const fPart of parts) {
          if (fallback && typeof fallback === "object" && fPart in fallback) {
            fallback = fallback[fPart];
          } else {
            return key;
          }
        }
        return typeof fallback === "string" ? fallback : key;
      }
    }
    return typeof current === "string" ? current : key;
  };

  const t = (key: string): string => {
    return getTranslation(language, key);
  };

  const tDefault = (key: string): string => {
    return getTranslation("en", key);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, tDefault }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useTranslation must be used within a LanguageProvider");
  }

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const t = (key: string): string => {
    if (!mounted) {
      return context.tDefault(key);
    }
    return context.t(key);
  };

  return {
    language: context.language,
    setLanguage: context.setLanguage,
    t
  };
}
