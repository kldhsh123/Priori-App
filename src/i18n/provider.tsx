import React, { createContext, useContext, useEffect, useState } from "react";
import * as Localization from "expo-localization";
import { getStoredLocale, setStoredLocale } from "@/lib/storage";
import en from "./locales/en.json";
import zhCN from "./locales/zh-CN.json";

export const dictionaries = { en, "zh-CN": zhCN };
export type Locale = keyof typeof dictionaries;

function detectSystemLocale(): Locale {
  const locales = Localization.getLocales();
  const primary = (locales[0]?.languageTag ?? locales[0]?.languageCode ?? "").toLowerCase();
  if (primary === "zh" || primary.startsWith("zh-")) {
    return "zh-CN";
  }
  return "en";
}

type I18nValue = {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  formatDate: (iso: string) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, updateLocale] = useState<Locale>("en");

  useEffect(() => {
    void getStoredLocale().then((stored) => {
      if (stored && stored in dictionaries) updateLocale(stored as Locale);
      else updateLocale(detectSystemLocale());
    });
  }, []);

  function setLocale(next: Locale) {
    updateLocale(next);
    void setStoredLocale(next);
  }

  function t(key: string, params?: Record<string, string | number>): string {
    const dict = dictionaries[locale] as Record<string, string>;
    const fallback = en as Record<string, string>;
    let text =
      dict[key] ??
      fallback[key] ??
      (key.startsWith("error.") ? dict["error.unknown"] ?? fallback["error.unknown"] ?? key : key);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.split(`{${k}}`).join(String(v));
      }
    }
    return text;
  }

  function formatDate(iso: string): string {
    const utc = /(?:Z|[+-]\d{2}:\d{2})$/.test(iso) ? iso : `${iso}Z`;
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(utc));
  }

  return (
    <I18nContext.Provider value={{ locale, setLocale, t, formatDate }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("I18nProvider required");
  return ctx;
}
