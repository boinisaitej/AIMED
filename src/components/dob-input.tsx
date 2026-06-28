"use client";

import { useEffect } from "react";
import { CalendarDays } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/provider";
import type { Locale } from "@/lib/i18n/config";
import { calcAge, type AgeBreakdown } from "@/lib/utils/age";

// Localized "years / months / days" words.
const UNITS: Record<Locale, { y: string; m: string; d: string; label: string }> = {
  en: { y: "years", m: "months", d: "days", label: "Date of birth" },
  te: { y: "సంవత్సరాలు", m: "నెలలు", d: "రోజులు", label: "పుట్టిన తేదీ" },
  hi: { y: "वर्ष", m: "महीने", d: "दिन", label: "जन्म तिथि" },
  ta: { y: "ஆண்டுகள்", m: "மாதங்கள்", d: "நாட்கள்", label: "பிறந்த தேதி" },
  kn: { y: "ವರ್ಷಗಳು", m: "ತಿಂಗಳುಗಳು", d: "ದಿನಗಳು", label: "ಹುಟ್ಟಿದ ದಿನಾಂಕ" },
};

function localizedAge(a: AgeBreakdown, locale: Locale): string {
  const u = UNITS[locale] ?? UNITS.en;
  return `${a.years} ${u.y} · ${a.months} ${u.m} · ${a.days} ${u.d}`;
}

// DOB picker that auto-computes age (years/months/days) as the user types.
// Reports the date string and the whole-year age to the parent.
export function DobInput({
  value,
  onChange,
  onAgeYears,
}: {
  value: string;
  onChange: (dob: string) => void;
  onAgeYears?: (years: number | null) => void;
}) {
  const { locale } = useI18n();
  const u = UNITS[locale] ?? UNITS.en;
  const age = value ? calcAge(new Date(value)) : null;

  // Keep parent's numeric age in sync with the DOB.
  useEffect(() => {
    onAgeYears?.(age ? age.years : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-sm font-medium">
        <CalendarDays className="h-4 w-4" /> {u.label}
      </label>
      <Input
        type="date"
        value={value}
        max={new Date().toISOString().slice(0, 10)}
        onChange={(e) => onChange(e.target.value)}
      />
      {age && (
        <p className="rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium text-primary">
          {localizedAge(age, locale)}
        </p>
      )}
      {value && !age && (
        <p className="text-sm text-destructive">Invalid date.</p>
      )}
    </div>
  );
}
