"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { demoHospitals } from "@/lib/demo/data";

// Super admin: manage hospitals across the network (Module 1).
export default function HospitalsPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Hospitals</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        {demoHospitals.map((h) => (
          <Card key={h.name}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{h.name}</span>
                <Badge tone={h.status === "active" ? "routine" : "soon"}>{h.status}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{h.city}</p>
              <div className="mt-3 flex gap-4 text-sm">
                <span><b>{h.doctors}</b> <span className="text-muted-foreground">doctors</span></span>
                <span><b>{h.beds}</b> <span className="text-muted-foreground">beds</span></span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
