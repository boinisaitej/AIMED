"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { localeMeta, type Locale } from "@/lib/i18n/config";

// ============================================================================
// SPEECH-TO-TEXT (mic input)
// ============================================================================

type SpeechRecognitionType = any;

function getRecognitionCtor(): SpeechRecognitionType | null {
  if (typeof window === "undefined") return null;
  return (
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition ||
    null
  );
}

export function isSpeechSupported(): boolean {
  return !!getRecognitionCtor();
}

/** Recognize speech in the given locale; returns transcript. */
export function useSpeechToText(locale: Locale) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [supported, setSupported] = useState(true);
  const recRef = useRef<any>(null);

  useEffect(() => {
    setSupported(isSpeechSupported());
    return () => {
      try {
        recRef.current?.stop();
      } catch {}
    };
  }, []);

  const start = useCallback(
    (onFinal?: (text: string) => void) => {
      const Ctor = getRecognitionCtor();
      if (!Ctor) {
        setSupported(false);
        return;
      }
      // Stop any current TTS so the mic doesn't hear the assistant.
      stopSpeaking();

      const rec = new Ctor();
      rec.lang = localeMeta[locale].speech;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onresult = (e: any) => {
        let text = "";
        for (let i = 0; i < e.results.length; i++) {
          text += e.results[i][0].transcript;
        }
        setTranscript(text);
        if (e.results[e.results.length - 1].isFinal) {
          onFinal?.(text.trim());
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);

      recRef.current = rec;
      setTranscript("");
      setListening(true);
      try {
        rec.start();
      } catch {
        setListening(false);
      }
    },
    [locale]
  );

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {}
    setListening(false);
  }, []);

  return { listening, transcript, supported, start, stop, setTranscript };
}

// ============================================================================
// TEXT-TO-SPEECH (spoken output) — robust + multilingual
// ============================================================================

let currentAudio: HTMLAudioElement | null = null;
let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;

// Browser voices load asynchronously; resolve once they're available.
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return Promise.resolve([]);
  }
  if (voicesReady) return voicesReady;
  voicesReady = new Promise((resolve) => {
    const existing = window.speechSynthesis.getVoices();
    if (existing.length) return resolve(existing);
    const handler = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.onvoiceschanged = handler;
    // Safety timeout in case the event never fires.
    setTimeout(() => resolve(window.speechSynthesis.getVoices()), 1200);
  });
  return voicesReady;
}

async function browserSpeak(text: string, locale: Locale, onEnd?: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const voices = await loadVoices();

  const target = localeMeta[locale].speech; // e.g. te-IN
  const base = target.split("-")[0]; // te
  const match =
    voices.find((v) => v.lang === target) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(base)) ||
    // Fall back to any Indian-English voice so something is always spoken.
    voices.find((v) => v.lang === "en-IN") ||
    voices.find((v) => v.lang?.startsWith("en"));

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = match?.lang ?? target;
  if (match) utter.voice = match;
  utter.rate = 1;
  utter.pitch = 1;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  synth.speak(utter);
}

/**
 * Speak `text` in `locale`. Strategy:
 *  1. Try server-side Google Cloud TTS (correct voice for ALL 5 languages in
 *     production when GOOGLE_TTS_API_KEY is set) and play the returned MP3.
 *  2. Fall back to the browser Web Speech API.
 * Returns when playback STARTS; `onEnd` fires when it finishes.
 */
export async function speak(text: string, locale: Locale, onEnd?: () => void) {
  if (!text?.trim()) {
    onEnd?.();
    return;
  }
  stopSpeaking();

  // 1) Server TTS (high quality, reliable multilingual)
  try {
    const res = await fetch("/api/voice/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, locale }),
    });
    if (res.ok) {
      const { audioContent, mime } = await res.json();
      if (audioContent) {
        const audio = new Audio(`data:${mime ?? "audio/mpeg"};base64,${audioContent}`);
        currentAudio = audio;
        audio.onended = () => {
          currentAudio = null;
          onEnd?.();
        };
        audio.onerror = () => {
          currentAudio = null;
          browserSpeak(text, locale, onEnd);
        };
        await audio.play();
        return;
      }
    }
    // 501 / not configured → fall through to browser speech.
  } catch {
    /* network/parse error → browser fallback */
  }

  // 2) Browser fallback
  await browserSpeak(text, locale, onEnd);
}

export function stopSpeaking() {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {}
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

// Some browsers require speech to be "unlocked" by a user gesture. Call this
// from the first click/tap so later programmatic speech is allowed.
export function primeSpeech() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  loadVoices();
  try {
    const u = new SpeechSynthesisUtterance("");
    window.speechSynthesis.speak(u);
    window.speechSynthesis.cancel();
  } catch {}
}
