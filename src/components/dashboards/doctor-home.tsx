"use client";

import Link from "next/link";
import { Users, Clock, AlertTriangle, CalendarCheck, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth/provider";
import { useHospitalStore, ADMIN_HOSPITAL_ID } from "@/lib/store/hospital-store";
import { demoDoctorAppointments, demoPatients } from "@/lib/demo/data";
import { cn } from "@/lib/utils";

const statusTone: Record<string, string> = {
  checked_in: "routine",
  serving: "routine",
  waiting: "soon",
  scheduled: "",
};

export function DoctorHome() {
  const { user } = useAuth();
  const store = useHospitalStore();
  const next = demoDoctorAppointments.find((a) => a.status === "waiting") ?? demoDoctorAppointments[0];

  // Match the logged-in doctor to their directory record so they can toggle
  // their own availability — patients see this live in the hospital browser.
  const me =
    store.doctors.find((d) => d.name === user?.name) ??
    store.doctors.find((d) => d.hospitalId === ADMIN_HOSPITAL_ID);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Good morning, {user?.name}</h1>
          <p className="text-muted-foreground">{user?.detail} · {user?.hospital}</p>
        </div>
        {me && (
          <button
            onClick={() => store.toggleDoctor(me.id)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition",
              me.available
                ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "border-muted bg-muted text-muted-foreground hover:bg-secondary"
            )}
            title="Toggle your availability for new appointments"
          >
            {me.available ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {me.available ? "Available for appointments" : "Not available"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<CalendarCheck className="h-4 w-4" />} label="Appointments today" value={demoDoctorAppointments.length} />
        <Stat icon={<Users className="h-4 w-4" />} label="Active patients" value={demoPatients.length} />
        <Stat icon={<AlertTriangle className="h-4 w-4" />} label="High-risk" value={demoPatients.filter((p) => p.risk === "high").length} />
        <Stat icon={<Clock className="h-4 w-4" />} label="Next patient" value={next.time} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Today&apos;s schedule</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {demoDoctorAppointments.map((a, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                <div>
                  <span className="font-medium">{a.time}</span> · {a.patient}
                  <p className="text-xs text-muted-foreground">{a.reason}</p>
                </div>
                <Badge tone={statusTone[a.status]}>{a.status.replace(/_/g, " ")}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">My patients</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {demoPatients.map((p) => (
              <Link key={p.mrn} href="/dashboard/patients" className="block rounded-lg border p-2.5 text-sm hover:bg-secondary/60">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{p.name}</span>
                  <Badge tone={p.risk === "high" ? "emergency" : p.risk === "medium" ? "soon" : "routine"}>{p.risk} risk</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{p.mrn} · {p.conditions.join(", ")}</p>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex items-center justify-between p-4">
          <p className="text-sm text-muted-foreground">
            🧠 AI prepares a pre-visit summary (history, reports, meds, allergies, risks) before each patient enters.
          </p>
          <Link href="/dashboard/patients" className="text-sm font-medium text-primary">Open patients →</Link>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">{icon} {label}</div>
        <div className="mt-1 text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}
