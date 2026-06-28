"use client";

import { useState } from "react";
import { Loader2, Pill, Plus, X, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/provider";
import { speak } from "@/lib/voice/speech";

export default function MedicationPage() {
  const { t, locale } = useI18n();
  const [meds, setMeds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  function add() {
    const m = draft.trim();
    if (m && !meds.includes(m)) setMeds([...meds, m]);
    setDraft("");
  }

  async function explain() {
    if (!meds.length) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/ai/medication", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medicines: meds, locale }),
      });
      setResult(await res.json());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t.nav.medication}</h1>

      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex gap-2">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
              placeholder="Paracetamol 500mg, Metformin…"
            />
            <Button variant="outline" onClick={add}><Plus className="h-4 w-4" /></Button>
          </div>
          {meds.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {meds.map((m) => (
                <span key={m} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm">
                  {m}
                  <button onClick={() => setMeds(meds.filter((x) => x !== m))}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <Button onClick={explain} disabled={loading || !meds.length}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pill className="h-4 w-4" />}
            {t.common.generate}
          </Button>
        </CardContent>
      </Card>

      {result?.medicines?.map((m: any, i: number) => (
        <Card key={i}>
          <CardHeader className="flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">{m.medicine}</CardTitle>
            <div className="flex items-center gap-2">
              <Badge>{m.food_timing?.replace(/_/g, " ")}</Badge>
              <button onClick={() => speak(`${m.medicine}. ${m.purpose}. ${m.how_to_take}`, locale)}>
                <Volume2 className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><b>Purpose:</b> {m.purpose}</p>
            <p><b>How to take:</b> {m.how_to_take}</p>
            {m.common_side_effects?.length > 0 && (
              <p><b>Side effects:</b> {m.common_side_effects.join(", ")}</p>
            )}
            {m.drug_interactions?.length > 0 && (
              <p><b>Interactions:</b> {m.drug_interactions.join(", ")}</p>
            )}
            {m.missed_dose && <p><b>Missed dose:</b> {m.missed_dose}</p>}
          </CardContent>
        </Card>
      ))}
      {result?.error && <p className="text-sm text-destructive">{result.error}</p>}
    </div>
  );
}
