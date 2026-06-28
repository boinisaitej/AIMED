"use client";

import { useMemo, useState } from "react";
import { Calendar, Clock, MapPin, Check, X, BellRing, Stethoscope, IndianRupee } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/provider";
import { useAuth } from "@/lib/auth/provider";
import { useHospitalStore } from "@/lib/store/hospital-store";
import { usePatientStore } from "@/lib/store/patient-store";
import { DoctorSchedule } from "@/components/doctor-schedule";
import { cn } from "@/lib/utils";

const SLOTS = ["09:00 AM", "09:30 AM", "10:00 AM", "11:00 AM", "12:00 PM", "04:00 PM", "05:30 PM"];

// Role-aware: doctors/receptionists manage their schedule; patients/family book.
export default function AppointmentsPage() {
  const { user } = useAuth();
  if (user?.role === "doctor" || user?.role === "receptionist") return <DoctorSchedule />;
  return <PatientBooking />;
}

function PatientBooking() {
  const { t } = useI18n();
  const { user } = useAuth();
  const store = useHospitalStore();
  const patient = usePatientStore();

  const [forId, setForId] = useState("self");
  const [hospitalId, setHospitalId] = useState(store.hospitals[0]?.id ?? "");
  const [department, setDepartment] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [reason, setReason] = useState("");
  const [done, setDone] = useState(false);

  const hospital = store.hospitals.find((h) => h.id === hospitalId);
  const doctors = useMemo(
    () => store.doctors.filter((d) => d.hospitalId === hospitalId && (!department || d.department === department)),
    [store.doctors, hospitalId, department]
  );
  const departments = useMemo(
    () => Array.from(new Set(store.doctors.filter((d) => d.hospitalId === hospitalId).map((d) => d.department))),
    [store.doctors, hospitalId]
  );
  const doctor = doctors.find((d) => d.id === doctorId);
  const member = patient.family.find((m) => m.id === forId);

  const canBook = member && hospital && doctor && date && slot;

  function confirm() {
    if (!canBook || !member || !hospital || !doctor) return;
    patient.book({
      forId: member.id,
      forName: member.name,
      relationship: member.relationship,
      hospitalId: hospital.id,
      hospitalName: hospital.name,
      department: doctor.department,
      doctorName: doctor.name,
      doctorAddress: `${hospital.address}, ${hospital.city}`,
      fee: doctor.fee,
      dateISO: new Date(`${date}T09:00:00`).toISOString(),
      slot,
      reason: reason || undefined,
    });

    // Best-effort confirmation email (only actually sends if Brevo SMTP env is
    // configured in .env.local; failures are ignored and never block booking).
    if (user?.email) {
      fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: user.email,
          template: "appointment_confirmed",
          data: {
            patientName: member.name,
            doctorName: doctor.name,
            when: `${new Date(date).toLocaleDateString()} ${slot}`,
            hospital: hospital.name,
          },
        }),
      }).catch(() => {});
    }

    setDone(true);
    setDoctorId(""); setDate(""); setSlot(""); setReason("");
    setTimeout(() => setDone(false), 4000);
  }

  const upcoming = patient.upcoming();
  const past = patient.past();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.book.title}</h1>
        <p className="text-sm text-muted-foreground">{t.book.subtitle}</p>
      </div>

      {done && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">
          <Check className="h-4 w-4" /> {t.book.booked}
        </div>
      )}

      {/* Booking form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.book.forWhom}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* For whom — family profiles */}
          <div className="flex flex-wrap gap-2">
            {patient.family.map((m) => (
              <button
                key={m.id}
                onClick={() => setForId(m.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition",
                  forId === m.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-secondary"
                )}
              >
                {m.name}
                <span className={cn("ml-1 text-xs", forId === m.id ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  · {m.relationship}{m.age ? ` · ${m.age}` : ""}
                </span>
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.book.hospital}>
              <Select value={hospitalId} onChange={(v) => { setHospitalId(v); setDepartment(""); setDoctorId(""); }}>
                {store.hospitals.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </Select>
            </Field>
            <Field label={t.book.department}>
              <Select value={department} onChange={(v) => { setDepartment(v); setDoctorId(""); }}>
                <option value="">—</option>
                {departments.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
          </div>

          {hospital && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" /> {hospital.address}, {hospital.city} · {hospital.phone}
            </p>
          )}

          {/* Doctors */}
          <div className="space-y-2">
            {doctors.map((d) => (
              <button
                key={d.id}
                disabled={!d.available}
                onClick={() => setDoctorId(d.id)}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm transition disabled:opacity-50",
                  doctorId === d.id ? "border-primary ring-1 ring-primary" : "hover:bg-secondary"
                )}
              >
                <div>
                  <div className="flex items-center gap-2 font-medium">
                    <Stethoscope className="h-4 w-4 text-primary" /> {d.name}
                  </div>
                  <p className="text-xs text-muted-foreground">{d.specialization} · {d.experience}y exp</p>
                </div>
                <div className="text-right">
                  <span className="flex items-center gap-0.5 font-semibold"><IndianRupee className="h-3 w-3" />{d.fee}</span>
                  {!d.available && <Badge tone="soon">{t.book.unavailable}</Badge>}
                </div>
              </button>
            ))}
          </div>

          {/* Date + slot */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.book.date}>
              <Input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label={t.book.reason}>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </div>
          <Field label={t.book.slot}>
            <div className="flex flex-wrap gap-2">
              {SLOTS.map((s) => (
                <button
                  key={s}
                  onClick={() => setSlot(s)}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-sm transition",
                    slot === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-secondary"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </Field>

          <Button onClick={confirm} disabled={!canBook}>
            <Calendar className="h-4 w-4" /> {canBook ? t.book.confirm : t.book.chooseDoctor}
          </Button>
        </CardContent>
      </Card>

      {/* Upcoming */}
      <div>
        <h2 className="mb-2 text-lg font-semibold">{t.book.upcoming}</h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.book.noUpcoming}</p>
        ) : (
          <div className="space-y-2">
            {upcoming.map((a) => (
              <Card key={a.id}>
                <CardContent className="flex items-start justify-between p-4">
                  <div className="space-y-1 text-sm">
                    <div className="font-semibold">{a.doctorName} · {a.department}</div>
                    <div className="text-muted-foreground">{a.forName} ({a.relationship}) · {a.hospitalName}</div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(a.dateISO).toLocaleDateString()}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{a.slot}</span>
                    </div>
                    <Badge tone="routine"><BellRing className="mr-1 h-3 w-3" />{t.book.reminder}</Badge>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => patient.cancelAppointment(a.id)}>
                    <X className="h-4 w-4 text-destructive" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* History */}
      {past.length > 0 && (
        <div>
          <h2 className="mb-2 text-lg font-semibold">{t.book.history}</h2>
          <div className="space-y-2">
            {past.map((a) => (
              <Card key={a.id} className="opacity-80">
                <CardContent className="flex items-center justify-between p-4 text-sm">
                  <div>
                    <div className="font-medium">{a.doctorName} · {a.department}</div>
                    <div className="text-xs text-muted-foreground">
                      {a.forName} · {new Date(a.dateISO).toLocaleDateString()} · {a.reason ?? "—"}
                    </div>
                  </div>
                  <Badge tone={a.status === "cancelled" ? "soon" : "routine"}>{a.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}

function Select({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {children}
    </select>
  );
}
