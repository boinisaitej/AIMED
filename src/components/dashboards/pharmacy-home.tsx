"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth/provider";
import { demoPrescriptions } from "@/lib/demo/data";

export function PharmacyHome() {
  const { user } = useAuth();
  const pending = demoPrescriptions.filter((p) => p.status === "pending").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pharmacy · {user?.detail}</h1>
        <p className="text-muted-foreground">{pending} prescriptions to dispense · {user?.hospital}</p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Dispensing queue</CardTitle>
          <Link href="/dashboard/pharmacy-queue" className="text-sm text-primary">Open →</Link>
        </CardHeader>
        <CardContent className="space-y-2">
          {demoPrescriptions.map((p) => (
            <div key={p.id} className="rounded-lg border p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">{p.patient}</span>
                <Badge tone={p.status === "ready" ? "routine" : "soon"}>{p.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{p.id} · {p.items.join(" • ")}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center justify-between p-4">
          <p className="text-sm text-muted-foreground">
            💊 Use Medicine Info for AI guidance on purpose, timing, side effects & interactions before dispensing.
          </p>
          <Link href="/dashboard/medication" className="text-sm font-medium text-primary">Medicine info →</Link>
        </CardContent>
      </Card>
    </div>
  );
}
