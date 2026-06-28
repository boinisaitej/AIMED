"use client";

import { useState } from "react";
import { Plus, Trash2, Pill } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useHospitalStore, ADMIN_HOSPITAL_ID } from "@/lib/store/hospital-store";

// Hospital admin: manage pharmacies / medical halls (Module 21).
export default function ManagePharmacyPage() {
  const store = useHospitalStore();
  const hid = ADMIN_HOSPITAL_ID;
  const pharmacies = store.pharmacies.filter((p) => p.hospitalId === hid);

  const [name, setName] = useState("");
  const [floor, setFloor] = useState("");
  const [counter, setCounter] = useState("");

  function add() {
    if (!name.trim()) return;
    store.addPharmacy({ hospitalId: hid, name: name.trim(), floor: floor.trim() || "Ground", counter: counter.trim() || "P1", open: true });
    setName(""); setFloor(""); setCounter("");
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Pharmacy / Medical Halls</h1>

      <Card>
        <CardHeader><CardTitle className="text-base">Add a medical hall</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="Floor" value={floor} onChange={(e) => setFloor(e.target.value)} />
            <Input placeholder="Counter" value={counter} onChange={(e) => setCounter(e.target.value)} />
          </div>
          <Button onClick={add}><Plus className="h-4 w-4" /> Add</Button>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {pharmacies.map((p) => (
          <Card key={p.id}>
            <CardContent className="flex items-center justify-between p-4 text-sm">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-rose-100 text-rose-700">
                  <Pill className="h-5 w-5" />
                </span>
                <div>
                  <span className="font-medium">{p.name}</span>
                  <p className="text-xs text-muted-foreground">{p.floor} floor · Counter {p.counter}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => store.togglePharmacy(p.id)}>
                  <Badge tone={p.open ? "routine" : "emergency"}>{p.open ? "Open" : "Closed"}</Badge>
                </button>
                <Button size="icon" variant="ghost" onClick={() => store.removePharmacy(p.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
