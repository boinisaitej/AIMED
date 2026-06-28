"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/provider";
import { localeMeta } from "@/lib/i18n/config";
import { useSpeechToText, speak, stopSpeaking, primeSpeech } from "@/lib/voice/speech";
import { cn } from "@/lib/utils";

type Turn = { role: "user" | "assistant"; text: string };

// Full multilingual voice assistant:
//  - Tap mic -> speech-to-text in the selected language
//  - Sends to /api/ai/chat with the locale -> AI answers in that language
//  - Speaks the answer back via text-to-speech in the same language
export function VoiceAssistant({ hospitalId }: { hospitalId?: string }) {
  const { t, locale } = useI18n();
  const { listening, transcript, supported, start, stop, setTranscript } =
    useSpeechToText(locale);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [turns, thinking]);

  // When STT produces a final transcript, immediately ask the assistant.
  async function ask(text: string) {
    const q = text.trim();
    if (!q) return;
    setTranscript("");
    setDraft("");
    setTurns((p) => [...p, { role: "user", text: q }]);
    setThinking(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q, locale, hospitalId, sessionId, channel: "voice" }),
      });
      const data = await res.json();
      const answer = data.answer ?? data.error ?? "—";
      setSessionId(data.sessionId ?? sessionId);
      setTurns((p) => [...p, { role: "assistant", text: answer }]);
      // Speak the reply back in the selected language.
      setSpeaking(true);
      speak(answer, locale, () => setSpeaking(false));
    } catch {
      setTurns((p) => [...p, { role: "assistant", text: "⚠️" }]);
    } finally {
      setThinking(false);
    }
  }

  function toggleMic() {
    primeSpeech(); // unlock audio playback on user gesture
    if (listening) {
      stop();
    } else {
      stopSpeaking();
      setSpeaking(false);
      start((finalText) => ask(finalText));
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="border-b bg-secondary/50 p-4">
          <h2 className="text-lg font-semibold">{t.voice.title}</h2>
          <p className="text-sm text-muted-foreground">{t.voice.subtitle}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {localeMeta[locale].flag} {localeMeta[locale].native} · {localeMeta[locale].speech}
          </p>
        </div>

        {/* Conversation */}
        <div ref={scrollRef} className="h-72 space-y-3 overflow-y-auto p-4">
          {turns.length === 0 && (
            <p className="pt-16 text-center text-sm text-muted-foreground">
              {t.voice.tapToSpeak} 🎙️
            </p>
          )}
          {turns.map((turn, i) => (
            <div
              key={i}
              className={cn(
                "flex",
                turn.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-2 text-sm",
                  turn.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary"
                )}
              >
                {turn.role === "assistant" && (
                  <button
                    onClick={() => {
                      stopSpeaking();
                      setSpeaking(true);
                      speak(turn.text, locale, () => setSpeaking(false));
                    }}
                    className="float-right ml-2 text-muted-foreground hover:text-foreground"
                    title={t.common.speak}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
                {turn.text}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> {t.common.thinking}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 border-t p-3">
          <div className="relative">
            <button
              onClick={toggleMic}
              disabled={!supported}
              className={cn(
                "relative flex h-12 w-12 items-center justify-center rounded-full text-primary-foreground transition",
                listening ? "bg-red-500 mic-ring" : "bg-primary hover:bg-primary/90",
                !supported && "opacity-40"
              )}
              aria-label={t.voice.tapToSpeak}
            >
              {listening ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          </div>

          <input
            value={listening ? transcript : draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ask(draft)}
            placeholder={listening ? t.common.listening : t.common.askPlaceholder}
            className="h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />

          {speaking ? (
            <Button variant="outline" size="icon" onClick={() => { stopSpeaking(); setSpeaking(false); }}>
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button size="icon" onClick={() => ask(draft)} disabled={!draft.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>

        {!supported && (
          <p className="px-4 pb-3 text-xs text-destructive">{t.voice.notSupported}</p>
        )}
      </CardContent>
    </Card>
  );
}
