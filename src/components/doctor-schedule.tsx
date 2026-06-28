"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, PhoneCall, Play, Check, CalendarCheck, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { demoDoctorAppointments } from "@/lib/demo/data";

type Status = "scheduled" | "waiting" | "checked_in" | "called" | "serving" | "done";

const tone: Record<Status, "routine" | "soon" | "emergency" | ""> = {
  scheduled: "", waiting: "soon", checked_in: "routine", called: "soon", serving: "routine", done: "routine",
};

// Doctor / receptionist schedule: today's appointments with live status control.
export function DoctorSchedule() {
  const [rows, setRows] = useState(
    demoDoctorAppointments.map((a, i) => ({ id: i, ...a, status: a.status as Status }))
  );

  function advance(id: number) {
    setRows((rs) =>
      rs.map((r) => {
        if (r.id !== id) return r;
        const next: Record<Status, Status> = {
          scheduled: "called", waiting: "called", checked_in: "called",
          called: "serving", serving: "done", done: "done",
        };
        return { ...r, status: next[r.status] };
      })
    );
  }

  const action: Record<Status, { label: string; icon: React.ReactNode } | null> = {
    scheduled: { label: "Call", icon: <PhoneCall className="h-4 w-4" /> },
    waiting: { label: "Call", icon: <PhoneCall className="h-4 w-4" /> },
    checked_in: { label: "Call", icon: <PhoneCall className="h-4 w-4" /> },
    called: { label: "Start", icon: <Play className="h-4 w-4" /> },
    serving: { label: "Complete", icon: <Check className="h-4 w-4" /> },
    done: null,
  };

  const seen = rows.filter((r) => r.status === "done").length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Schedule</h1>
          <p className="text-sm text-muted-foreground">{new Date().toLocaleDateString()} · today&apos;s appointments</p>
        </div>
        <Badge tone="routine"><CalendarCheck className="mr-1 h-3 w-3" />{seen}/{rows.length} seen</Badge>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Appointments</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {rows.map((r) => {
            const act = action[r.status];
            return (
              <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 font-medium text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />{r.time}
                  </span>
                  <div>
                    <Link href="/dashboard/patients" className="font-medium hover:text-primary">
                      {r.patient} <ChevronRight className="inline h-3 w-3" />
                    </Link>
                    <p className="text-xs text-muted-foreground">{r.reason}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={tone[r.status]}>{r.status.replace(/_/g, " ")}</Badge>
                  {act && (
                    <Button size="sm" variant="outline" onClick={() => advance(r.id)}>
                      {act.icon} {act.label}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
