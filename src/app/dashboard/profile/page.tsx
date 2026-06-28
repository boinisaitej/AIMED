"use client";

import { useEffect, useState } from "react";
import { Save, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DobInput } from "@/components/dob-input";
import { useI18n } from "@/lib/i18n/provider";
import { useAuth } from "@/lib/auth/provider";

const KEY = "medflow.profile";
const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Patient profile. Entering DOB auto-shows age (years / months / days).
export default function ProfilePage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [dob, setDob] = useState("");
  const [ageYears, setAgeYears] = useState<number | null>(null);
  const [blood, setBlood] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        setName(p.name ?? user?.name ?? "");
        setDob(p.dob ?? "");
        setBlood(p.blood ?? "");
        setHeight(p.height ?? "");
        setWeight(p.weight ?? "");
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bmi =
    weight && height
      ? Math.round((Number(weight) / Math.pow(Number(height) / 100, 2)) * 10) / 10
      : null;

  function save() {
    localStorage.setItem(KEY, JSON.stringify({ name, dob, blood, height, weight }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t.nav.profile}</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.app.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          {/* DOB → auto age in years / months / days */}
          <DobInput value={dob} onChange={setDob} onAgeYears={setAgeYears} />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Blood group</label>
              <select
                value={blood}
                onChange={(e) => setBlood(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">—</option>
                {BLOOD.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Height (cm)</label>
              <Input value={height} onChange={(e) => setHeight(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Weight (kg)</label>
              <Input value={weight} onChange={(e) => setWeight(e.target.value)} />
            </div>
          </div>

          {(ageYears != null || bmi != null) && (
            <div className="flex flex-wrap gap-3 text-sm">
              {ageYears != null && (
                <span className="rounded-lg bg-secondary px-3 py-1.5">Age: <b>{ageYears}</b> yrs</span>
              )}
              {bmi != null && (
                <span className="rounded-lg bg-secondary px-3 py-1.5">BMI: <b>{bmi}</b></span>
              )}
            </div>
          )}

          <Button onClick={save}>
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {saved ? "Saved" : t.common.save}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
