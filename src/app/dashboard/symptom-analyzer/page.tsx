"use client";

import { useState } from "react";
import { Loader2, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n/provider";
import { useSpeechToText, speak } from "@/lib/voice/speech";

export default function SymptomAnalyzerPage() {
  const { t, locale } = useI18n();
  const { listening, start, stop, supported } = useSpeechToText(locale);
  const [complaint, setComplaint] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function analyze() {
    if (!complaint.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/ai/symptom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ complaint, locale }),
      });
      const data = await res.json();
      setResult(data);
      if (data.advice) speak(data.advice, locale);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.symptom.title}</h1>
        <p className="text-sm text-muted-foreground">{t.symptom.disclaimer}</p>
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          <Textarea
            value={complaint}
            onChange={(e) => setComplaint(e.target.value)}
            placeholder={t.symptom.placeholder}
            rows={3}
          />
          <div className="flex gap-2">
            <Button onClick={analyze} disabled={loading || !complaint.trim()}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.symptom.analyze}
            </Button>
            {supported && (
              <Button
                variant={listening ? "destructive" : "outline"}
                onClick={() =>
                  listening ? stop() : start((tx) => setComplaint(tx))
                }
              >
                <Mic className="h-4 w-4" />
                {listening ? t.common.listening : t.common.speak}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {result && !result.error && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              {t.symptom.department}: {result.recommended_department}
              <Badge tone={result.urgency}>
                {t.symptom.urgency}: {result.urgency}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {result.advice && (
              <div>
                <p className="font-medium">{t.symptom.advice}</p>
                <p className="text-muted-foreground">{result.advice}</p>
              </div>
            )}
            {result.possible_causes?.length > 0 && (
              <div>
                <p className="font-medium">{t.symptom.causes}</p>
                <ul className="mt-1 space-y-1">
                  {result.possible_causes.map((c: any, i: number) => (
                    <li key={i} className="flex items-center gap-2">
                      <Badge>{c.likelihood}</Badge> {c.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {result.followup_questions?.length > 0 && (
              <div>
                <p className="font-medium">?</p>
                <ul className="ml-4 list-disc text-muted-foreground">
                  {result.followup_questions.map((q: string, i: number) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      {result?.error && <p className="text-sm text-destructive">{result.error}</p>}
    </div>
  );
}
