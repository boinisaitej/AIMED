"use client";

import Link from "next/link";
import { UserPlus, ListOrdered, CalendarPlus, Stethoscope } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth/provider";
import { demoQueue } from "@/lib/demo/data";

export function ReceptionHome() {
  const { user } = useAuth();
  const waiting = demoQueue.filter((q) => q.status === "waiting").length;

  const actions = [
    { href: "/dashboard/patients", icon: UserPlus, label: "Register patient", color: "bg-violet-100 text-violet-700" },
    { href: "/dashboard/queue", icon: ListOrdered, label: "Live queue", color: "bg-amber-100 text-amber-700" },
    { href: "/dashboard/appointments", icon: CalendarPlus, label: "Book appointment", color: "bg-blue-100 text-blue-700" },
    { href: "/dashboard/assistant", icon: Stethoscope, label: "AI: find doctor", color: "bg-emerald-100 text-emerald-700" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Front Desk · {user?.detail}</h1>
        <p className="text-muted-foreground">{waiting} patients waiting · {user?.hospital}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {actions.map((a) => (
          <Link key={a.href} href={a.href}>
            <Card className="h-full transition hover:shadow-md">
              <CardContent className="flex flex-col items-start gap-3 p-5">
                <div className={`grid h-11 w-11 place-items-center rounded-xl ${a.color}`}>
                  <a.icon className="h-5 w-5" />
                </div>
                <span className="text-sm font-medium">{a.label}</span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Live queue snapshot</CardTitle>
          <Link href="/dashboard/queue" className="text-sm text-primary">Manage →</Link>
        </CardHeader>
        <CardContent className="space-y-2">
          {demoQueue.map((q) => (
            <div key={q.token} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
              <span className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-secondary font-bold">{q.token}</span>
                <span>
                  <span className="font-medium">{q.name}</span>
                  <p className="text-xs text-muted-foreground">{q.dept}</p>
                </span>
              </span>
              <span className="flex items-center gap-3">
                {q.status === "waiting" && <span className="text-xs text-muted-foreground">~{q.wait} min</span>}
                <Badge tone={q.status === "serving" ? "routine" : "soon"}>{q.status}</Badge>
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
