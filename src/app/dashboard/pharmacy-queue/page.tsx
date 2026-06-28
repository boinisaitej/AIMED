"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { demoPrescriptions } from "@/lib/demo/data";
import { useHospitalStore } from "@/lib/store/hospital-store";

// Pharmacist dispensing queue (Module 21). Shows live e-prescriptions routed
// from doctors (top) plus the standing demo queue.
export default function PharmacyQueuePage() {
  const store = useHospitalStore();
  const [rx, setRx] = useState(demoPrescriptions.map((p) => ({ ...p })));

  function dispense(id: string) {
    setRx((prev) => prev.map((p) => (p.id === id ? { ...p, status: "dispensed" } : p)));
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Dispensing Queue</h1>
      <div className="space-y-2">
        {/* Live e-prescriptions from doctors */}
        {store.pharmacyQueue.map((p) => (
          <Card key={p.id} className="border-primary/40">
            <CardContent className="flex items-center justify-between gap-4 p-4 text-sm">
              <div>
                <span className="font-medium">{p.patient}</span>
                <Badge tone="routine"><Sparkles className="mr-1 h-3 w-3" />e-Rx</Badge>
                <p className="text-xs text-muted-foreground">{p.doctor} · {p.items.join(" • ")}{p.note ? ` · ${p.note}` : ""}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={p.status === "dispensed" ? "routine" : "soon"}>{p.status}</Badge>
                <Button size="sm" variant="outline" disabled={p.status === "dispensed"} onClick={() => store.dispensePharmacy(p.id)}>
                  Dispense
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {rx.map((p) => (
          <Card key={p.id}>
            <CardContent className="flex items-center justify-between gap-4 p-4 text-sm">
              <div>
                <span className="font-medium">{p.patient}</span>
                <p className="text-xs text-muted-foreground">{p.id} · {p.items.join(" • ")}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={p.status === "dispensed" ? "routine" : p.status === "ready" ? "routine" : "soon"}>
                  {p.status}
                </Badge>
                <Button size="sm" variant="outline" disabled={p.status === "dispensed"} onClick={() => dispense(p.id)}>
                  Dispense
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
