"use client";

import { useState } from "react";
import { Plus, Trash2, Stethoscope } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useHospitalStore, ADMIN_HOSPITAL_ID } from "@/lib/store/hospital-store";

// Hospital admin: create / manage doctors (Module 7). Changes are instantly
// visible to patients browsing this hospital's directory.
export default function ManageDoctorsPage() {
  const store = useHospitalStore();
  const hid = ADMIN_HOSPITAL_ID;
  const doctors = store.doctors.filter((d) => d.hospitalId === hid);
  const departments = store.departments.filter((d) => d.hospitalId === hid);

  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [experience, setExperience] = useState("");
  const [fee, setFee] = useState("");

  function add() {
    if (!name.trim()) return;
    store.addDoctor({
      hospitalId: hid,
      name: name.trim(),
      department: department || departments[0]?.name || "General Medicine",
      specialization: specialization.trim(),
      experience: Number(experience) || 0,
      fee: Number(fee) || 0,
      available: true,
    });
    setName(""); setSpecialization(""); setExperience(""); setFee("");
  }

  const availableCount = doctors.filter((d) => d.available).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Doctors</h1>
        <span className="text-sm text-muted-foreground">
          {availableCount} available · {doctors.length} total
        </span>
      </div>

      {/* Add doctor */}
      <Card>
        <CardHeader><CardTitle className="text-base">Add a doctor</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Select department</option>
              {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
            </select>
            <Input placeholder="Specialization" value={specialization} onChange={(e) => setSpecialization(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="Experience (yrs)" value={experience} onChange={(e) => setExperience(e.target.value)} />
              <Input placeholder="Fee (₹)" value={fee} onChange={(e) => setFee(e.target.value)} />
            </div>
          </div>
          <Button onClick={add}><Plus className="h-4 w-4" /> Add doctor</Button>
        </CardContent>
      </Card>

      {/* List */}
      <div className="space-y-2">
        {doctors.map((d) => (
          <Card key={d.id}>
            <CardContent className="flex items-center justify-between gap-3 p-4 text-sm">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                  <Stethoscope className="h-5 w-5" />
                </span>
                <div>
                  <span className="font-medium">{d.name}</span>
                  <p className="text-xs text-muted-foreground">
                    {d.specialization || d.department} · {d.experience} yrs · ₹{d.fee}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => store.toggleDoctor(d.id)}>
                  <Badge tone={d.available ? "routine" : "emergency"}>
                    {d.available ? "Available" : "Not available"}
                  </Badge>
                </button>
                <Button size="icon" variant="ghost" onClick={() => store.removeDoctor(d.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {doctors.length === 0 && <p className="text-sm text-muted-foreground">No doctors yet. Add one above.</p>}
      </div>
    </div>
  );
}
