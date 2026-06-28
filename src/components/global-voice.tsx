"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, Square, Volume2, X, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { localeMeta } from "@/lib/i18n/config";
import {
  useSpeechToText,
  speak,
  stopSpeaking,
  primeSpeech,
} from "@/lib/voice/speech";
import {
  parseCommand,
  confirmNavigation,
  confirmLanguage,
} from "@/lib/voice/commands";
import { answerHelpQuery } from "@/lib/voice/helpdesk";
import { useHospitalStore } from "@/lib/store/hospital-store";
import { usePatientStore } from "@/lib/store/patient-store";
import { cn } from "@/lib/utils";

// Floating, always-on voice control. Available on every page:
//  - "open diet plan" / "go to reports"  -> navigates + speaks confirmation
//  - "switch to Telugu"                  -> changes language + speaks
//  - any other question                  -> AI answers, shown + spoken aloud
export function GlobalVoice({ hospitalId }: { hospitalId?: string }) {
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const store = useHospitalStore();
  const patient = usePatientStore();
  const { listening, transcript, supported, start, stop } = useSpeechToText(locale);
  const [open, setOpen] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [answer, setAnswer] = useState("");
  const [lastQuestion, setLastQuestion] = useState("");
  const sessionRef = useRef<string | undefined>(undefined);

  useEffect(() => () => stopSpeaking(), []);

  // Live in-app facts handed to the AI so it answers accurately in any language.
  function buildFacts(): string {
    const docs = store.doctors
      .map((d) => `${d.name} — ${d.department}, ${d.available ? "AVAILABLE" : "NOT available"} today, fee ₹${d.fee}`)
      .join("; ");
    const hosps = store.hospitals
      .map((h) => `${h.name}: ${h.address}, ${h.city}, phone ${h.phone}`)
      .join("; ");
    const labs = store.labs
      .map((l) => `${l.name}: ${l.address ?? "-"}, phone ${l.phone ?? "-"}, tests ${(l.tests ?? []).join("/")}`)
      .join("; ");
    const appt = patient.upcoming()[0];
    const apptStr = appt
      ? `Next appointment: ${appt.doctorName} (${appt.department}) on ${new Date(appt.dateISO).toLocaleDateString()} at ${appt.slot}, ${appt.hospitalName}`
      : "No upcoming appointments";
    return `HOSPITAL FACTS — answer the user's question strictly and concisely from this data:
Doctors: ${docs}
Hospitals: ${hosps}
Labs: ${labs}
${apptStr}`;
  }

  async function handleFinal(text: string) {
    const q = text.trim();
    if (!q) return;
    setLastQuestion(q);

    // 1) Stop / language switch always win.
    const cmd = parseCommand(q, locale);
    if (cmd?.type === "stop") {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (cmd?.type === "language") {
      setLocale(cmd.locale);
      const msg = confirmLanguage(cmd.locale);
      setAnswer(msg);
      speakNow(msg, cmd.locale);
      return;
    }

    // 2) Help-desk: answer doctor availability / address / appointment
    //    instantly from in-app data (fast offline path; English-strong).
    const help = answerHelpQuery(q, locale, {
      doctors: store.doctors,
      hospitals: store.hospitals,
      labs: store.labs,
      appointments: patient.upcoming(),
    });
    if (help) {
      setAnswer(help);
      speakNow(help, locale);
      return;
    }

    // 3) Navigation — but NEVER hijack a question. "Where is the MRI?" must be
    //    answered, not navigated. Only navigate when it's clearly a command.
    const isQuestion =
      /[?？]|\b(where|which|what|when|who|whose|how|is|are|does|can|available|address|phone|number|contact|fee|cost|timing|open)\b/i.test(q) ||
      /ఎక్కడ|ఎవరు|ఎప్పుడు|ఏది|అందుబాటు|చిరునామా|ఫోన్|कहाँ|कौन|कब|कैसे|उपलब्ध|पता|फ़ोन|எங்கே|யார்|எப்போது|எது|கிடைக்க|முகவரி|ಎಲ್ಲಿ|ಯಾರು|ಯಾವಾಗ|ಲಭ್ಯ|ವಿಳಾಸ/.test(q);
    if (cmd?.type === "navigate" && !isQuestion) {
      const msg = confirmNavigation(cmd.label, locale);
      setAnswer(msg);
      router.push(cmd.href);
      speakNow(msg, locale);
      return;
    }

    // 4) Free-form question -> AI assistant WITH live facts, so it answers
    //    accurately in the user's language even without RAG configured.
    setThinking(true);
    setAnswer("");
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: q,
          locale,
          hospitalId,
          sessionId: sessionRef.current,
          channel: "voice",
          context: buildFacts(),
        }),
      });
      const data = await res.json();
      const reply = data.answer ?? data.error ?? "—";
      sessionRef.current = data.sessionId ?? sessionRef.current;
      setAnswer(reply);
      speakNow(reply, locale);
    } catch {
      const msg = t.voice.notSupported;
      setAnswer(msg);
    } finally {
      setThinking(false);
    }
  }

  function speakNow(text: string, l = locale) {
    setSpeaking(true);
    speak(text, l, () => setSpeaking(false));
  }

  function toggleMic() {
    primeSpeech(); // unlock audio on user gesture
    if (listening) {
      stop();
    } else {
      setOpen(true);
      stopSpeaking();
      setSpeaking(false);
      start((finalText) => handleFinal(finalText));
    }
  }

  return (
    <>
      {/* Conversation popover */}
      {open && (
        <div className="fixed bottom-24 right-5 z-50 w-80 rounded-2xl border bg-card p-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{t.voice.title}</span>
            <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {localeMeta[locale].flag} {localeMeta[locale].native}
          </p>

          <div className="mt-3 space-y-2 text-sm">
            {(listening || transcript) && (
              <div className="rounded-lg bg-secondary px-3 py-2">
                <span className="text-xs text-muted-foreground">{t.voice.youSaid}: </span>
                {transcript || t.common.listening}
              </div>
            )}
            {!listening && lastQuestion && !transcript && (
              <div className="rounded-lg bg-secondary px-3 py-2">
                <span className="text-xs text-muted-foreground">{t.voice.youSaid}: </span>
                {lastQuestion}
              </div>
            )}
            {thinking && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> {t.common.thinking}
              </div>
            )}
            {answer && (
              <div className="rounded-lg bg-primary/10 px-3 py-2">
                <button
                  onClick={() => speakNow(answer)}
                  className="float-right ml-2 text-primary"
                  title={t.common.speak}
                >
                  <Volume2 className="h-4 w-4" />
                </button>
                {answer}
              </div>
            )}
            {!supported && (
              <p className="text-xs text-destructive">{t.voice.notSupported}</p>
            )}
          </div>
        </div>
      )}

      {/* Floating mic button */}
      <button
        onClick={toggleMic}
        className={cn(
          "fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full text-primary-foreground shadow-xl transition",
          listening ? "bg-red-500 mic-ring" : speaking ? "bg-accent" : "bg-primary hover:bg-primary/90"
        )}
        aria-label={t.voice.tapToSpeak}
        title={t.voice.tapToSpeak}
      >
        {listening ? (
          <Square className="h-6 w-6" />
        ) : speaking ? (
          <Volume2 className="h-6 w-6" />
        ) : (
          <Mic className="h-6 w-6" />
        )}
      </button>
    </>
  );
}
