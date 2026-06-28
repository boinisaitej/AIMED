"use client";

import Link from "next/link";
import { CalendarCheck, IndianRupee, BedDouble, Clock, Star, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/provider";
import { demoMetrics, demoManagedDoctors, inr } from "@/lib/demo/data";

export function AdminHome() {
  const { user } = useAuth();
  const m = demoMetrics;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hospital Overview</h1>
        <p className="text-muted-foreground">{user?.hospital} · today</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Kpi icon={<CalendarCheck className="h-4 w-4" />} label="Appointments" value={m.appointmentsToday} />
        <Kpi icon={<IndianRupee className="h-4 w-4" />} label="Revenue" value={inr(m.revenueToday)} />
        <Kpi icon={<BedDouble className="h-4 w-4" />} label="Bed occupancy" value={`${m.bedOccupancy}%`} />
        <Kpi icon={<Clock className="h-4 w-4" />} label="Avg wait" value={`${m.avgWaitMin} min`} />
        <Kpi icon={<TrendingUp className="h-4 w-4" />} label="Doctor utilization" value={`${m.doctorUtilization}%`} />
        <Kpi icon={<Star className="h-4 w-4" />} label="Satisfaction" value={`${m.patientSatisfaction}/5`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Most requested tests</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {m.topTests.map((t) => (
              <div key={t.name} className="text-sm">
                <div className="flex justify-between"><span>{t.name}</span><span className="text-muted-foreground">{t.count}</span></div>
                <div className="mt-1 h-2 rounded-full bg-secondary">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${(t.count / m.topTests[0].count) * 100}%` }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Doctors on duty</CardTitle>
            <Link href="/dashboard/manage-doctors" className="text-sm text-primary">Manage →</Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {demoManagedDoctors.map((d) => (
              <div key={d.name} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                <div>
                  <span className="font-medium">{d.name}</span>
                  <p className="text-xs text-muted-foreground">{d.dept} · {d.patientsToday} patients today</p>
                </div>
                <span className="text-xs capitalize text-muted-foreground">{d.status.replace(/_/g, " ")}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex items-center justify-between p-4">
          <p className="text-sm text-muted-foreground">📊 Generate AI insights on utilization, wait-time and revenue trends.</p>
          <Link href="/dashboard/analytics" className="text-sm font-medium text-primary">Open analytics →</Link>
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
        <div className="mt-1 text-xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}
