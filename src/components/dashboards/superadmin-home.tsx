"use client";

import Link from "next/link";
import { Hospital, Stethoscope, BedDouble, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { demoHospitals } from "@/lib/demo/data";

export function SuperAdminHome() {
  const totalDoctors = demoHospitals.reduce((s, h) => s + h.doctors, 0);
  const totalBeds = demoHospitals.reduce((s, h) => s + h.beds, 0);
  const active = demoHospitals.filter((h) => h.status === "active").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Network Control</h1>
        <p className="text-muted-foreground">MedFlow multi-hospital platform</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={<Hospital className="h-4 w-4" />} label="Hospitals" value={demoHospitals.length} />
        <Kpi icon={<Activity className="h-4 w-4" />} label="Active" value={active} />
        <Kpi icon={<Stethoscope className="h-4 w-4" />} label="Doctors" value={totalDoctors} />
        <Kpi icon={<BedDouble className="h-4 w-4" />} label="Beds" value={totalBeds} />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Hospitals</CardTitle>
          <Link href="/dashboard/hospitals" className="text-sm text-primary">Manage →</Link>
        </CardHeader>
        <CardContent className="space-y-2">
          {demoHospitals.map((h) => (
            <div key={h.name} className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <div>
                <span className="font-medium">{h.name}</span>
                <p className="text-xs text-muted-foreground">{h.city} · {h.doctors} doctors · {h.beds} beds</p>
              </div>
              <Badge tone={h.status === "active" ? "routine" : "soon"}>{h.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">{icon} {label}</div>
        <div className="mt-1 text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}
