"use client";

import { useState } from "react";
import { Send, Check } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { demoLabOrders } from "@/lib/demo/data";
import { usePatientStore } from "@/lib/store/patient-store";

const FLOW = ["sample_collected", "processing", "testing", "ready"];
const LAB_NAME = "Blood & Biochemistry Lab";
const LAB_PHONE = "+91-40-1234-5601";

// Lab technician worklist (Modules 18-19): advance each order through stages,
// then release the report to the patient (detailed notification + record).
export default function LabWorklistPage() {
  const patient = usePatientStore();
  const [orders, setOrders] = useState(demoLabOrders.map((o) => ({ ...o })));
  const [sent, setSent] = useState<Record<string, boolean>>({});

  function advance(id: string) {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== id) return o;
        const idx = FLOW.indexOf(o.status);
        return { ...o, status: idx < FLOW.length - 1 ? FLOW[idx + 1] : o.status };
      })
    );
  }

  function sendToPatient(o: (typeof orders)[number]) {
    patient.notify({
      title: `Lab report ready · ${o.test}`,
      body: `${o.test} report for ${o.patient} is ready at ${LAB_NAME}, Apollo Gachibowli (Ground floor). Open Reports to view, or call the lab.`,
      type: "report_ready",
      lab: LAB_NAME,
      actionPhone: LAB_PHONE,
    });
    patient.addRecord({
      forName: o.patient,
      kind: "lab_report",
      title: `${o.test} — result available`,
      detail: `${LAB_NAME} · ${o.id}`,
      dateISO: new Date().toISOString(),
    });
    setSent((s) => ({ ...s, [o.id]: true }));
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Sample Worklist</h1>
      <div className="space-y-2">
        {orders.map((o) => (
          <Card key={o.id}>
            <CardContent className="flex items-center justify-between p-4 text-sm">
              <div>
                <span className="font-medium">{o.test}</span> · {o.patient}
                <p className="text-xs text-muted-foreground">{o.id} · {o.sample}</p>
              </div>
              <div className="flex items-center gap-3">
                {o.priority === "urgent" && <Badge tone="emergency">urgent</Badge>}
                <Badge tone={o.status === "ready" ? "routine" : "soon"}>{o.status.replace(/_/g, " ")}</Badge>
                {o.status === "ready" ? (
                  sent[o.id] ? (
                    <Badge tone="routine"><Check className="mr-1 h-3 w-3" />sent to patient</Badge>
                  ) : (
                    <Button size="sm" onClick={() => sendToPatient(o)}>
                      <Send className="h-4 w-4" /> Send to patient
                    </Button>
                  )
                ) : (
                  <Button size="sm" variant="outline" onClick={() => advance(o.id)}>
                    {o.status === "testing" ? "Mark ready" : "Advance"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
