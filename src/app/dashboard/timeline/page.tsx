"use client";

import { Activity } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/provider";

// Health Timeline (Module 23). Reads timeline_events for the active patient.
// Wire to Supabase once patient context/auth is connected; shown here as the
// chronological shell the auto-populating triggers feed into.
export default function TimelinePage() {
  const { t } = useI18n();
  const demo = [
    { date: "2024-01-12", title: "Blood Report", type: "report" },
    { date: "2024-03-04", title: "MRI Brain", type: "report" },
    { date: "2024-03-20", title: "Cardiology consult", type: "appointment" },
    { date: "2024-04-01", title: "Prescription updated", type: "prescription" },
  ];
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t.nav.timeline}</h1>
      <Card>
        <CardContent className="p-6">
          <ol className="relative border-l pl-6">
            {demo.map((e, i) => (
              <li key={i} className="mb-6 last:mb-0">
                <span className="absolute -left-2.5 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Activity className="h-3 w-3" />
                </span>
                <time className="text-xs text-muted-foreground">{e.date}</time>
                <p className="font-medium">{e.title}</p>
                <p className="text-xs capitalize text-muted-foreground">{e.type}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
