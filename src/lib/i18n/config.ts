// Supported locales for UI + voice (demo Module 26).
export const locales = ["en", "te", "hi", "ta", "kn"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

// Display metadata. `speech` is the BCP-47 tag used by the Web Speech API
// (SpeechRecognition + SpeechSynthesis) and by Google STT/TTS.
export const localeMeta: Record<
  Locale,
  { label: string; native: string; flag: string; speech: string }
> = {
  en: { label: "English", native: "English", flag: "🇬🇧", speech: "en-IN" },
  te: { label: "Telugu", native: "తెలుగు", flag: "🇮🇳", speech: "te-IN" },
  hi: { label: "Hindi", native: "हिन्दी", flag: "🇮🇳", speech: "hi-IN" },
  ta: { label: "Tamil", native: "தமிழ்", flag: "🇮🇳", speech: "ta-IN" },
  kn: { label: "Kannada", native: "ಕನ್ನಡ", flag: "🇮🇳", speech: "kn-IN" },
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
