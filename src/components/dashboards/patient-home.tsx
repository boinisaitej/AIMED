"use client";

import Link from "next/link";
import { Stethoscope, FileText, Apple, Pill, Mic, Activity, Calendar, Users, FlaskConical, Phone, Clock, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/provider";
import { useAuth } from "@/lib/auth/provider";
import { usePatientStore } from "@/lib/store/patient-store";

export function PatientHome() {
  const { t } = useI18n();
  const { user } = useAuth();
  const patient = usePatientStore();

  const tiles = [
    { href: "/dashboard/symptom-analyzer", icon: Stethoscope, label: t.nav.symptomChecker, color: "bg-rose-100 text-rose-700" },
    { href: "/dashboard/reports", icon: FileText, label: t.nav.reports, color: "bg-blue-100 text-blue-700" },
    { href: "/dashboard/diet-plan", icon: Apple, label: t.nav.dietPlan, color: "bg-emerald-100 text-emerald-700" },
    { href: "/dashboard/medication", icon: Pill, label: t.nav.medication, color: "bg-amber-100 text-amber-700" },
    { href: "/dashboard/assistant", icon: Mic, label: t.nav.assistant, color: "bg-violet-100 text-violet-700" },
    { href: "/dashboard/timeline", icon: Activity, label: t.nav.timeline, color: "bg-cyan-100 text-cyan-700" },
    { href: "/dashboard/appointments", icon: Calendar, label: t.nav.appointments, color: "bg-indigo-100 text-indigo-700" },
    { href: "/dashboard/family", icon: Users, label: t.nav.family, color: "bg-pink-100 text-pink-700" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t.app.name}</h1>
        <p className="text-muted-foreground">
          {user?.name} · {t.app.tagline}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Link key={tile.href} href={tile.href}>
            <Card className="h-full transition hover:shadow-md">
              <CardContent className="flex flex-col items-start gap-3 p-5">
                <div className={`grid h-11 w-11 place-items-center rounded-xl ${tile.color}`}>
                  <tile.icon className="h-5 w-5" />
                </div>
                <span className="text-sm font-medium">{tile.label}</span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Reports & their accurate ready-by time */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4" /> {t.rep.title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {patient.labOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.rep.none}</p>
          ) : (
            patient.labOrders.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
                <div>
                  <div className="font-medium">{o.test}</div>
                  <p className="text-xs text-muted-foreground">{o.lab}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" /> {patient.readyBy(o)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={o.status === "ready" ? "routine" : "soon"}>
                    {o.status === "ready" ? <><CheckCircle2 className="mr-1 h-3 w-3" />{t.rep.ready}</> : t.rep.processing}
                  </Badge>
                  {o.phone && (
                    <a href={`tel:${o.phone}`} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-secondary">
                      <Phone className="h-3 w-3" /> {t.labsDir.call}
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
          <Link href="/dashboard/reports" className="inline-block text-sm font-medium text-primary">{t.rep.view} →</Link>
        </CardContent>
      </Card>
    </div>
  );
}
