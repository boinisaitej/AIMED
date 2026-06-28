"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth/provider";
import { demoLabOrders } from "@/lib/demo/data";

const STAGES = ["sample_collected", "processing", "testing", "ready"] as const;

export function LabHome() {
  const { user } = useAuth();
  const count = (s: string) => demoLabOrders.filter((o) => o.status === s).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Lab Worklist · {user?.detail}</h1>
        <p className="text-muted-foreground">{demoLabOrders.length} active orders · {user?.hospital}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STAGES.map((s) => (
          <Card key={s}>
            <CardContent className="p-4">
              <p className="text-xs capitalize text-muted-foreground">{s.replace(/_/g, " ")}</p>
              <p className="mt-1 text-2xl font-bold">{count(s)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Pending samples</CardTitle>
          <Link href="/dashboard/lab-worklist" className="text-sm text-primary">Open worklist →</Link>
        </CardHeader>
        <CardContent className="space-y-2">
          {demoLabOrders.map((o) => (
            <div key={o.id} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
              <div>
                <span className="font-medium">{o.test}</span> · {o.patient}
                <p className="text-xs text-muted-foreground">{o.id} · {o.sample}</p>
              </div>
              <div className="flex items-center gap-2">
                {o.priority === "urgent" && <Badge tone="emergency">urgent</Badge>}
                <Badge tone={o.status === "ready" ? "routine" : "soon"}>{o.status.replace(/_/g, " ")}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
