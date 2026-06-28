"use client";

import { useState } from "react";
import { Globe, Check } from "lucide-react";
import { locales, localeMeta, type Locale } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

// Language selector. Changing it re-renders the whole app in the chosen
// language (UI strings via dictionary; AI responses via locale passed to APIs).
export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 h-10 text-sm hover:bg-secondary"
        aria-label={t.common.language}
      >
        <Globe className="h-4 w-4" />
        {!compact && <span>{localeMeta[locale].native}</span>}
        <span className="text-base leading-none">{localeMeta[locale].flag}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-44 rounded-lg border bg-card p-1 shadow-lg">
            {locales.map((l: Locale) => (
              <button
                key={l}
                onClick={() => {
                  setLocale(l);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-secondary",
                  l === locale && "font-semibold"
                )}
              >
                <span className="flex items-center gap-2">
                  <span>{localeMeta[l].flag}</span>
                  {localeMeta[l].native}
                </span>
                {l === locale && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
