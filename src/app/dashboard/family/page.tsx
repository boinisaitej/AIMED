"use client";

import { useState } from "react";
import { UserPlus, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/provider";
import { usePatientStore } from "@/lib/store/patient-store";

const RELATIONSHIPS = ["spouse", "child", "father", "mother", "grandparent", "sibling", "other"];

// Family Dashboard (Module 24): add & manage family members. These profiles
// power the "Who is this appointment for?" selector on the booking page.
export default function FamilyPage() {
  const { t } = useI18n();
  const patient = usePatientStore();

  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("child");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");

  function add() {
    if (!name.trim()) return;
    patient.addFamilyMember({
      name: name.trim(),
      relationship,
      age: age ? Number(age) : undefined,
      gender: gender || undefined,
    });
    setName(""); setAge(""); setGender("");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.fam.title}</h1>
        <p className="text-sm text-muted-foreground">{t.fam.subtitle}</p>
      </div>

      {/* Add a member */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <UserPlus className="h-4 w-4" /> {t.book.addMember}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{t.fam.name}</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{t.fam.relationship}</label>
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm capitalize focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{t.fam.age}</label>
              <Input type="number" value={age} onChange={(e) => setAge(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{t.fam.gender}</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">—</option>
                <option value="male">male</option>
                <option value="female">female</option>
                <option value="other">other</option>
              </select>
            </div>
          </div>
          <Button onClick={add} disabled={!name.trim()}>
            <UserPlus className="h-4 w-4" /> {t.fam.add}
          </Button>
        </CardContent>
      </Card>

      {/* Members */}
      <div>
        <h2 className="mb-2 text-lg font-semibold">{t.fam.members}</h2>
        <div className="space-y-2">
          {patient.family.map((m) => (
            <Card key={m.id}>
              <CardContent className="flex items-center justify-between p-4 text-sm">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-blue-100 text-blue-700">
                    <User className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2 font-medium">
                      {m.name}
                      {m.isSelf && <Badge tone="routine">{t.fam.you}</Badge>}
                    </div>
                    <p className="text-xs capitalize text-muted-foreground">
                      {m.relationship}{m.age ? ` · ${m.age}` : ""}{m.gender ? ` · ${m.gender}` : ""}
                    </p>
                  </div>
                </div>
                {!m.isSelf && (
                  <Button size="icon" variant="ghost" onClick={() => patient.removeFamilyMember(m.id)} title={t.fam.remove}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
