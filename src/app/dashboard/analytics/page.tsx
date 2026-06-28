"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/provider";
import { demoMetrics, inr } from "@/lib/demo/data";

// Admin analytics (Module 30) with an AI-insights generator.
export default function AnalyticsPage() {
  const { locale } = useI18n();
  const m = demoMetrics;
  const [insight, setInsight] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    try {
      const message = `You are a hospital operations analyst. Given today's metrics — appointments ${m.appointmentsToday}, revenue ${inr(m.revenueToday)}, bed occupancy ${m.bedOccupancy}%, average wait ${m.avgWaitMin} min, doctor utilization ${m.doctorUtilization}%, satisfaction ${m.patientSatisfaction}/5, cancelled visits ${m.cancelledVisits} — give 3 concise, actionable insights to improve operations.`;
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, locale }),
      });
      const data = await res.json();
      setInsight(data.answer ?? data.error ?? "—");
    } finally {
      setLoading(false);
    }
  }

  const cards = [
    { label: "Appointments today", value: m.appointmentsToday },
    { label: "Revenue today", value: inr(m.revenueToday) },
    { label: "Bed occupancy", value: `${m.bedOccupancy}%` },
    { label: "Avg wait", value: `${m.avgWaitMin} min` },
    { label: "Doctor utilization", value: `${m.doctorUtilization}%` },
    { label: "Cancelled visits", value: m.cancelledVisits },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <Button onClick={generate} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          AI insights
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{c.label}</p>
              <p className="mt-1 text-xl font-bold">{c.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {insight && (
        <Card>
          <CardHeader><CardTitle className="text-base">AI insights</CardTitle></CardHeader>
          <CardContent className="whitespace-pre-line text-sm text-muted-foreground">{insight}</CardContent>
        </Card>
      )}
    </div>
  );
}
