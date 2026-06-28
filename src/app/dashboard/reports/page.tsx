"use client";

import { useState } from "react";
import { Loader2, Upload, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/provider";
import { speak } from "@/lib/voice/speech";

export default function ReportsPage() {
  const { t, locale } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function explain() {
    if (!file) return;
    setLoading(true);
    setResult(null);
    const form = new FormData();
    form.append("file", file);
    form.append("locale", locale);
    try {
      const res = await fetch("/api/ai/report", { method: "POST", body: form });
      setResult(await res.json());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.report.title}</h1>
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center hover:bg-secondary/50">
            <Upload className="h-6 w-6 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{t.report.drop}</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {file && <span className="text-xs font-medium">{file.name}</span>}
          </label>
          <Button onClick={explain} disabled={loading || !file}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t.report.explain}
          </Button>
        </CardContent>
      </Card>

      {result && !result.error && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>{t.report.summary}</span>
              <div className="flex items-center gap-2">
                {result.urgency && <Badge tone={result.urgency}>{result.urgency}</Badge>}
                <button onClick={() => speak(result.summary, locale)}>
                  <Volume2 className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p className="text-muted-foreground">{result.summary}</p>

            {result.emergency_flags?.length > 0 && (
              <div className="rounded-lg bg-red-50 p-3 text-red-800">
                <p className="font-semibold">⚠️ {result.emergency_flags.join(", ")}</p>
              </div>
            )}

            {result.extracted_values?.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th className="py-1 pr-3">Test</th>
                      <th className="py-1 pr-3">Value</th>
                      <th className="py-1 pr-3">Ref</th>
                      <th className="py-1">Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.extracted_values.map((v: any, i: number) => (
                      <tr key={i} className="border-t">
                        <td className="py-1 pr-3">{v.name}</td>
                        <td className="py-1 pr-3">{v.value} {v.unit}</td>
                        <td className="py-1 pr-3 text-muted-foreground">{v.reference}</td>
                        <td className="py-1">
                          <Badge tone={v.flag === "normal" ? "routine" : v.flag === "critical" ? "emergency" : "soon"}>
                            {v.flag}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {result.abnormalities?.length > 0 && (
              <div>
                <p className="font-medium">{t.report.abnormal}</p>
                <ul className="ml-4 list-disc text-muted-foreground">
                  {result.abnormalities.map((a: any, i: number) => (
                    <li key={i}><b>{a.name}:</b> {a.explanation}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.suggested_followups?.length > 0 && (
              <div>
                <p className="font-medium">{t.report.followups}</p>
                <ul className="ml-4 list-disc text-muted-foreground">
                  {result.suggested_followups.map((s: string, i: number) => <li key={i}>{s}</li>)}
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
