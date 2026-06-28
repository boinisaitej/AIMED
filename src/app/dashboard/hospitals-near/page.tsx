"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, Phone, Stethoscope, FlaskConical, Pill, Users, CheckCircle2, XCircle, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useHospitalStore } from "@/lib/store/hospital-store";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

// Patient: browse hospitals by address; see doctors (available/not), labs,
// pharmacies and departments for the selected hospital. Reflects whatever the
// hospital admin has created.
export default function HospitalsNearPage() {
  const store = useHospitalStore();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string>(store.hospitals[0]?.id ?? "");

  const hospitals = store.hospitals.filter(
    (h) =>
      h.name.toLowerCase().includes(query.toLowerCase()) ||
      h.city.toLowerCase().includes(query.toLowerCase()) ||
      h.address.toLowerCase().includes(query.toLowerCase())
  );

  const data = selected ? store.byHospital(selected) : null;
  const availableDoctors = data?.doctors.filter((d) => d.available).length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Find Hospitals</h1>
          <p className="text-sm text-muted-foreground">Search by city or area to see doctors, labs and pharmacy availability.</p>
        </div>
        <Link
          href="/dashboard/appointments"
          className="inline-flex shrink-0 items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Calendar className="h-4 w-4" /> {t.book.title}
        </Link>
      </div>

      <Input placeholder="Search by hospital, area or city…" value={query} onChange={(e) => setQuery(e.target.value)} />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Hospital list */}
        <div className="space-y-2">
          {hospitals.map((h) => {
            const d = store.byHospital(h.id);
            const avail = d.doctors.filter((x) => x.available).length;
            return (
              <button
                key={h.id}
                onClick={() => setSelected(h.id)}
                className={cn(
                  "w-full rounded-xl border bg-card p-4 text-left transition hover:shadow-md",
                  selected === h.id && "border-primary ring-1 ring-primary"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{h.name}</span>
                  <Badge tone={avail > 0 ? "routine" : "soon"}>{avail} doctors available</Badge>
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" /> {h.address}, {h.city}
                </p>
                <a
                  href={`tel:${h.phone}`}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-0.5 flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <Phone className="h-3 w-3" /> {h.phone}
                </a>
                <div className="mt-2 flex gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Stethoscope className="h-3 w-3" /> {d.doctors.length} doctors</span>
                  <span className="flex items-center gap-1"><FlaskConical className="h-3 w-3" /> {d.labs.length} labs</span>
                  <span className="flex items-center gap-1"><Pill className="h-3 w-3" /> {d.pharmacies.length} pharmacy</span>
                  <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {d.departments.length} depts</span>
                </div>
              </button>
            );
          })}
          {hospitals.length === 0 && <p className="text-sm text-muted-foreground">No hospitals match your search.</p>}
        </div>

        {/* Selected hospital detail */}
        {data && (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between">
                  Doctors
                  <span className="text-sm font-normal text-muted-foreground">{availableDoctors}/{data.doctors.length} available</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.doctors.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                    <div>
                      <span className="font-medium">{doc.name}</span>
                      <p className="text-xs text-muted-foreground">{doc.specialization || doc.department} · {doc.experience} yrs · ₹{doc.fee}</p>
                    </div>
                    {doc.available ? (
                      <Link
                        href="/dashboard/appointments"
                        className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                      >
                        <Calendar className="h-3.5 w-3.5" /> {t.book.confirm}
                      </Link>
                    ) : (
                      <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground"><XCircle className="h-4 w-4" /> {t.book.unavailable}</span>
                    )}
                  </div>
                ))}
                {data.doctors.length === 0 && <p className="text-sm text-muted-foreground">No doctors listed.</p>}
              </CardContent>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Labs</CardTitle></CardHeader>
                <CardContent className="space-y-1 text-sm">
                  {data.labs.map((l) => (
                    <p key={l.id} className="text-muted-foreground">• {l.name} <span className="text-xs">({l.floor})</span></p>
                  ))}
                  {data.labs.length === 0 && <p className="text-muted-foreground">—</p>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Pharmacy</CardTitle></CardHeader>
                <CardContent className="space-y-1 text-sm">
                  {data.pharmacies.map((p) => (
                    <p key={p.id} className="flex items-center gap-2 text-muted-foreground">
                      • {p.name}
                      <Badge tone={p.open ? "routine" : "emergency"}>{p.open ? "Open" : "Closed"}</Badge>
                    </p>
                  ))}
                  {data.pharmacies.length === 0 && <p className="text-muted-foreground">—</p>}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Departments</CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {data.departments.map((d) => (
                    <span key={d.id} className="rounded-full bg-secondary px-3 py-1 text-sm">{d.name}</span>
                  ))}
                  {data.departments.length === 0 && <p className="text-sm text-muted-foreground">—</p>}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
