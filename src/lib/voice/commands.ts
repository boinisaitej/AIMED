import { locales, localeMeta, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

// A voice command resolves to one of these actions.
export type VoiceCommand =
  | { type: "navigate"; href: string; label: string }
  | { type: "language"; locale: Locale; label: string }
  | { type: "stop" }
  | null;

// Route targets with English aliases. Native-language labels are added at
// runtime from the active dictionary so "ఆహారం" or "आहार" also navigate.
const ROUTES: { href: string; navKey: keyof ReturnType<typeof getDictionary>["nav"]; aliases: string[] }[] = [
  { href: "/dashboard", navKey: "dashboard", aliases: ["home", "dashboard", "main"] },
  { href: "/dashboard/symptom-analyzer", navKey: "symptomChecker", aliases: ["symptom", "symptoms", "checker", "triage"] },
  { href: "/dashboard/reports", navKey: "reports", aliases: ["report", "reports", "explain report", "blood report", "mri", "scan"] },
  { href: "/dashboard/diet-plan", navKey: "dietPlan", aliases: ["diet", "nutrition", "food", "meal plan", "diet plan"] },
  { href: "/dashboard/medication", navKey: "medication", aliases: ["medication", "medicine", "medicines", "tablet", "drug"] },
  { href: "/dashboard/timeline", navKey: "timeline", aliases: ["timeline", "history", "health timeline"] },
  { href: "/dashboard/appointments", navKey: "appointments", aliases: ["appointment", "appointments", "booking", "book"] },
  { href: "/dashboard/assistant", navKey: "assistant", aliases: ["assistant", "chat", "ai assistant", "help"] },
  { href: "/dashboard/family", navKey: "family", aliases: ["family", "members"] },
];

const NAV_VERBS = ["open", "go to", "show", "take me to", "navigate", "i want", "go"];
const STOP_WORDS = ["stop", "cancel", "quiet", "silence", "shut up", "నిలిపివేయి", "रुको", "நிறுத்து", "ನಿಲ್ಲಿಸಿ"];

function norm(s: string) {
  return s.toLowerCase().trim();
}

/**
 * Interpret a transcript as an app command. Returns null if it's a free-form
 * question (which the caller then sends to the AI assistant).
 */
export function parseCommand(transcriptRaw: string, locale: Locale): VoiceCommand {
  const t = norm(transcriptRaw);
  if (!t) return null;

  // Stop speaking
  if (STOP_WORDS.some((w) => t.includes(w))) return { type: "stop" };

  // Language switch: "switch to telugu", "telugu", "हिंदी में बदलो"
  for (const l of locales) {
    const meta = localeMeta[l];
    const names = [meta.label.toLowerCase(), meta.native.toLowerCase(), l];
    const mentioned = names.some((n) => t.includes(n));
    const switchIntent = /switch|change|language|భాష|भाषा|மொழி|ಭಾಷೆ|बदल/.test(t);
    if (mentioned && (switchIntent || t.split(/\s+/).length <= 3)) {
      return { type: "language", locale: l, label: meta.native };
    }
  }

  // Navigation: match route by native nav label or English alias.
  const nav = getDictionary(locale).nav;
  let best: { href: string; label: string; score: number } | null = null;
  for (const r of ROUTES) {
    const nativeLabel = norm(nav[r.navKey]);
    const keys = [nativeLabel, ...r.aliases.map(norm)];
    for (const k of keys) {
      if (k && t.includes(k)) {
        const score = k.length + (NAV_VERBS.some((v) => t.includes(v)) ? 5 : 0);
        if (!best || score > best.score) best = { href: r.href, label: nav[r.navKey], score };
      }
    }
  }
  if (best && (best.score > 4 || NAV_VERBS.some((v) => t.includes(v)))) {
    return { type: "navigate", href: best.href, label: best.label };
  }

  return null;
}

// Short localized confirmations spoken after a command.
export function confirmNavigation(label: string, locale: Locale): string {
  const map: Record<Locale, string> = {
    en: `Opening ${label}`,
    te: `${label} తెరుస్తున్నాను`,
    hi: `${label} खोल रहा हूँ`,
    ta: `${label} திறக்கிறேன்`,
    kn: `${label} ತೆರೆಯುತ್ತಿದ್ದೇನೆ`,
  };
  return map[locale];
}

export function confirmLanguage(locale: Locale): string {
  const map: Record<Locale, string> = {
    en: "Language changed to English",
    te: "భాష తెలుగుకు మార్చబడింది",
    hi: "भाषा हिन्दी में बदल दी गई",
    ta: "மொழி தமிழுக்கு மாற்றப்பட்டது",
    kn: "ಭಾಷೆ ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ",
  };
  return map[locale];
}
