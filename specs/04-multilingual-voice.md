# Spec 04 — Multilingual & Voice

## Languages
`en, te, hi, ta, kn` (English, Telugu, Hindi, Tamil, Kannada). Config in
`src/lib/i18n/config.ts`; each has a `speech` BCP-47 tag (e.g. `te-IN`).

## How "everything in the selected language" works
1. **Static UI** — `dictionaries.ts` holds translated strings; `useI18n().t`
   returns the active dictionary. Switching language re-renders instantly and
   persists to `localStorage`.
2. **Dynamic AI content** — every API call passes `locale`; prompts include
   `languageDirective(locale)`, so summaries, diet items, advice etc. come back
   already in that language.
3. **Anything left in English** — `POST /api/ai/translate` localizes it.

## Voice (Module 26)
- **Input (mic):** `useSpeechToText(locale)` wraps the Web Speech API
  `SpeechRecognition` with `lang = localeMeta[locale].speech`.
- **Output (spoken):** `speak(text, locale)` is the robust path:
  1. Tries server **Google Cloud TTS** (`POST /api/voice/tts`) and plays the
     returned MP3 — reliable, correct voice for ALL 5 languages in production
     (needs `GOOGLE_TTS_API_KEY`).
  2. Falls back to the browser `speechSynthesis`, waiting for voices to load
     (`onvoiceschanged`) and choosing the best matching/Indian voice so audio
     is never silently dropped.
  - `primeSpeech()` is called on the first mic tap to unlock audio autoplay.
  - `stopSpeaking()` halts both the MP3 and synthesis.

## Global voice control (operate the WHOLE app by voice)
`src/components/global-voice.tsx` mounts a floating mic on **every dashboard
page**. A spoken utterance is interpreted by `parseCommand()`:
- **Navigation** — "open diet plan", "go to reports", or the native nav label →
  routes there and speaks a localized confirmation.
- **Language** — "switch to Telugu" / "हिंदी" → changes the whole app language
  and speaks confirmation.
- **Stop** — "stop"/"నిలిపివేయి" → halts speech.
- **Anything else** — sent to `/api/ai/chat`; the answer is shown *and* read
  aloud in the active language ("doubts" get a spoken + visible response).

Navigation and language commands work **with no backend keys**, so voice output
is demonstrable offline; AI answers need `GOOGLE_API_KEY`.

## UX rules
- Mic button shows a pulsing ring while listening.
- Voice assistant: user speaks → transcript → AI answers in same language →
  answer is read aloud automatically; a speaker icon replays any message.
- Language switcher is always reachable (sidebar + header + login).

## Browser support
Web Speech STT is best in Chrome/Edge. If unsupported, the UI shows
`t.voice.notSupported` and falls back to typed input.
