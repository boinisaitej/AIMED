"use client";

import { useState } from "react";
import { Plus, Trash2, FlaskConical, Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useHospitalStore, ADMIN_HOSPITAL_ID } from "@/lib/store/hospital-store";

// Hospital admin: manage labs AND departments (Modules 8, 16).
export default function ManageLabsPage() {
  const store = useHospitalStore();
  const hid = ADMIN_HOSPITAL_ID;
  const labs = store.labs.filter((l) => l.hospitalId === hid);
  const departments = store.departments.filter((d) => d.hospitalId === hid);

  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [floor, setFloor] = useState("");
  const [dept, setDept] = useState("");

  function addLab() {
    if (!name.trim()) return;
    store.addLab({ hospitalId: hid, name: name.trim(), type: type.trim() || "General", floor: floor.trim() || "Ground" });
    setName(""); setType(""); setFloor("");
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Labs & Departments</h1>

      {/* Departments */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Building2 className="h-4 w-4" /> Departments</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input placeholder="New department (e.g. Dermatology)" value={dept} onChange={(e) => setDept(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (store.addDepartment(dept.trim(), hid), setDept(""))} />
            <Button variant="outline" onClick={() => { if (dept.trim()) { store.addDepartment(dept.trim(), hid); setDept(""); } }}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {departments.map((d) => (
              <span key={d.id} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm">
                {d.name}
                <button onClick={() => store.removeDepartment(d.id)}><Trash2 className="h-3 w-3 text-destructive" /></button>
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Labs */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><FlaskConical className="h-4 w-4" /> Add a lab</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Lab name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="Type (Blood, Radiology…)" value={type} onChange={(e) => setType(e.target.value)} />
            <Input placeholder="Floor" value={floor} onChange={(e) => setFloor(e.target.value)} />
          </div>
          <Button onClick={addLab}><Plus className="h-4 w-4" /> Add lab</Button>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {labs.map((l) => (
          <Card key={l.id}>
            <CardContent className="flex items-center justify-between p-4 text-sm">
              <div>
                <span className="font-medium">{l.name}</span>
                <p className="text-xs text-muted-foreground">{l.type} · {l.floor} floor</p>
              </div>
              <Button size="icon" variant="ghost" onClick={() => store.removeLab(l.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
