"use client";

import { useMemo, useState } from "react";
import {
  Loader2, Sparkles, Volume2, AlertTriangle, Activity, Pill, FlaskConical,
  FileText, StickyNote, Plus, ClipboardList, Droplet, HeartPulse,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/provider";
import { speak } from "@/lib/voice/speech";
import { useHospitalStore, ADMIN_HOSPITAL_ID } from "@/lib/store/hospital-store";
import { usePatientStore } from "@/lib/store/patient-store";
import { useAuth } from "@/lib/auth/provider";
import { demoPatients, demoCharts, tatHoursFor, formatReadyEta, type Chart } from "@/lib/demo/data";
import { cn } from "@/lib/utils";

const flagTone: Record<string, "routine" | "soon" | "emergency"> = {
  normal: "routine", high: "soon", low: "soon", critical: "emergency",
};
const today = () => new Date().toISOString().slice(0, 10);

// Doctor clinical workspace: patient list + full chart (allergies, vitals,
// meds, labs, prescriptions, visits, notes) and clinical actions
// (write prescription, order lab test, add consultation note) + AI pre-visit.
export default function PatientsPage() {
  const { locale } = useI18n();
  const store = useHospitalStore();
  const patientStore = usePatientStore();
  const { user } = useAuth();
  const [selected, setSelected] = useState(demoPatients[0]?.mrn ?? "");
  const [charts, setCharts] = useState<Record<string, Chart>>(demoCharts);
  const [orders, setOrders] = useState<Record<string, { test: string; lab: string; orderedAt: string; tatHours: number }[]>>({});
  const [summary, setSummary] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const patient = demoPatients.find((p) => p.mrn === selected);
  const chart = charts[selected];
  const labs = store.labs.filter((l) => l.hospitalId === ADMIN_HOSPITAL_ID);

  // action inputs
  const [rx, setRx] = useState("");
  const [rxNote, setRxNote] = useState("");
  const [testName, setTestName] = useState("");
  const [labName, setLabName] = useState(labs[0]?.name ?? "");
  const [note, setNote] = useState("");

  const allTests = useMemo(() => Array.from(new Set(labs.flatMap((l) => l.tests ?? []))), [labs]);

  async function summarize() {
    if (!patient) return;
    setLoadingId(patient.mrn);
    try {
      const message = `Prepare a concise pre-visit summary for a doctor about patient ${patient.name}, age ${patient.age}, conditions: ${patient.conditions.join(", ")}, allergies: ${chart?.allergies.join(", ") || "none"}, latest vitals BP ${chart?.vitals.bp}. Include focus areas, what to review, and red flags.`;
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, locale }),
      });
      const data = await res.json();
      setSummary((s) => ({ ...s, [patient.mrn]: data.answer ?? data.error ?? "—" }));
    } finally {
      setLoadingId(null);
    }
  }

  function addPrescription() {
    const items = rx.split(",").map((x) => x.trim()).filter(Boolean);
    if (!items.length || !patient) return;
    const doctorName = user?.name ?? "Doctor";
    setCharts((c) => ({
      ...c,
      [selected]: {
        ...c[selected],
        prescriptions: [
          { id: `RX-${Math.floor(1000 + Math.random() * 9000)}`, items, note: rxNote || undefined, date: today() },
          ...c[selected].prescriptions,
        ],
      },
    }));

    // e-Prescription: route to the pharmacy dispensing queue...
    store.addPharmacyOrder({ patient: patient.name, doctor: doctorName, items, note: rxNote || undefined });

    // ...and notify the patient + add to their records (demo patient = Ravi).
    patientStore.notify({
      title: "New prescription",
      body: `${doctorName} prescribed: ${items.join(", ")}. Collect at Apollo Pharmacy (Main), Ground floor.`,
      type: "prescription",
      actionPhone: "+91-40-1234-5678",
    });
    patientStore.addRecord({
      forName: patient.name, kind: "prescription", title: items.join(" · "),
      detail: `${doctorName}${rxNote ? ` · ${rxNote}` : ""}`, dateISO: new Date().toISOString(),
    });

    setRx(""); setRxNote("");
  }

  function orderTest() {
    if (!testName.trim()) return;
    const t = testName.trim();
    setOrders((o) => ({
      ...o,
      [selected]: [{ test: t, lab: labName, orderedAt: new Date().toISOString(), tatHours: tatHoursFor(t) }, ...(o[selected] ?? [])],
    }));
    setTestName("");
  }

  function addNote() {
    if (!note.trim()) return;
    setCharts((c) => ({
      ...c,
      [selected]: { ...c[selected], notes: [{ date: today(), text: note.trim() }, ...c[selected].notes] },
    }));
    setNote("");
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Patients</h1>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        {/* List */}
        <div className="space-y-2">
          {demoPatients.map((p) => (
            <button
              key={p.mrn}
              onClick={() => setSelected(p.mrn)}
              className={cn(
                "w-full rounded-xl border bg-card p-3 text-left text-sm transition hover:shadow-sm",
                selected === p.mrn && "border-primary ring-1 ring-primary"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{p.name}</span>
                <Badge tone={p.risk === "high" ? "emergency" : p.risk === "medium" ? "soon" : "routine"}>{p.risk}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{p.mrn} · Age {p.age}</p>
            </button>
          ))}
        </div>

        {/* Chart */}
        {patient && chart && (
          <div className="space-y-4">
            {/* Header + allergies */}
            <Card>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">{patient.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      {patient.mrn} · {chart.gender} · Age {patient.age} · <Droplet className="inline h-3 w-3" /> {chart.bloodGroup}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={summarize} disabled={loadingId === patient.mrn}>
                    {loadingId === patient.mrn ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    AI pre-visit summary
                  </Button>
                </div>
                {chart.allergies.length > 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span><b>Allergies:</b> {chart.allergies.join(", ")}</span>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No known allergies.</p>
                )}
                {summary[patient.mrn] && (
                  <div className="rounded-lg bg-primary/10 p-3 text-sm">
                    <button onClick={() => speak(summary[patient.mrn], locale)} className="float-right text-primary">
                      <Volume2 className="h-4 w-4" />
                    </button>
                    {summary[patient.mrn]}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Vitals */}
            <Section icon={<HeartPulse className="h-4 w-4" />} title={`Vitals · ${chart.vitals.recordedAt}`}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <Vital label="BP" value={chart.vitals.bp} />
                <Vital label="HR" value={`${chart.vitals.hr}`} />
                <Vital label="SpO₂" value={`${chart.vitals.spo2}%`} />
                <Vital label="Glucose" value={chart.vitals.glucose ? `${chart.vitals.glucose}` : "—"} />
                <Vital label="Weight" value={`${chart.vitals.weightKg}kg`} />
              </div>
            </Section>

            {/* Problem list */}
            <Section icon={<Activity className="h-4 w-4" />} title="Problem list">
              <div className="flex flex-wrap gap-2">
                {patient.conditions.map((c) => (
                  <span key={c} className="rounded-full bg-secondary px-3 py-1 text-sm">{c}</span>
                ))}
              </div>
            </Section>

            {/* Medications */}
            <Section icon={<Pill className="h-4 w-4" />} title="Current medications">
              <ul className="space-y-1 text-sm">
                {chart.medications.map((m, i) => (
                  <li key={i}>• <b>{m.name}</b> {m.dose} — <span className="text-muted-foreground">{m.freq}</span></li>
                ))}
                {chart.medications.length === 0 && <li className="text-muted-foreground">—</li>}
              </ul>
            </Section>

            {/* Lab results */}
            <Section icon={<FlaskConical className="h-4 w-4" />} title="Lab & imaging results">
              <div className="space-y-1.5">
                {chart.labReports.map((r, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg border p-2 text-sm">
                    <span>{r.name} <span className="text-xs text-muted-foreground">· {r.date}</span></span>
                    <span className="flex items-center gap-2">
                      <b>{r.value}</b><Badge tone={flagTone[r.flag]}>{r.flag}</Badge>
                    </span>
                  </div>
                ))}
              </div>
            </Section>

            {/* Order a lab test */}
            <Section icon={<ClipboardList className="h-4 w-4" />} title="Order a lab test">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  list="tests" value={testName} onChange={(e) => setTestName(e.target.value)}
                  placeholder="Test (e.g. HbA1c, MRI)"
                  className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <datalist id="tests">{allTests.map((tn) => <option key={tn} value={tn} />)}</datalist>
                <select
                  value={labName} onChange={(e) => setLabName(e.target.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {labs.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
                </select>
                <Button onClick={orderTest}><Plus className="h-4 w-4" /> Order</Button>
              </div>
              {(orders[selected]?.length ?? 0) > 0 && (
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {orders[selected].map((o, i) => (
                    <li key={i}>• {o.test} → {o.lab} <Badge tone="soon">{formatReadyEta(o.orderedAt, o.tatHours)}</Badge></li>
                  ))}
                </ul>
              )}
            </Section>

            {/* Prescriptions */}
            <Section icon={<FileText className="h-4 w-4" />} title="Prescriptions">
              <div className="space-y-2">
                <Input placeholder="Medicines, comma-separated (e.g. Metformin 500mg, Aspirin 75mg)" value={rx} onChange={(e) => setRx(e.target.value)} />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input placeholder="Note (optional)" value={rxNote} onChange={(e) => setRxNote(e.target.value)} />
                  <Button onClick={addPrescription}><Plus className="h-4 w-4" /> Write prescription</Button>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {chart.prescriptions.map((p) => (
                  <div key={p.id} className="rounded-lg border p-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{p.id}</span>
                      <span className="text-xs text-muted-foreground">{p.date}</span>
                    </div>
                    <p className="text-muted-foreground">{p.items.join(" · ")}</p>
                    {p.note && <p className="text-xs italic text-muted-foreground">{p.note}</p>}
                  </div>
                ))}
              </div>
            </Section>

            {/* Consultation notes */}
            <Section icon={<StickyNote className="h-4 w-4" />} title="Consultation notes">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input placeholder="Add a note…" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addNote()} />
                <Button onClick={addNote}><Plus className="h-4 w-4" /> Add</Button>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {chart.notes.map((n, i) => (
                  <li key={i} className="text-muted-foreground">• <span className="text-xs">{n.date}</span> — {n.text}</li>
                ))}
                {chart.notes.length === 0 && <li className="text-muted-foreground">—</li>}
              </ul>
            </Section>

            {/* Visit history */}
            <Section icon={<ClipboardList className="h-4 w-4" />} title="Visit history">
              <ul className="space-y-1 text-sm">
                {chart.visits.map((v, i) => (
                  <li key={i}><b>{v.date}</b> — {v.reason} <span className="text-xs text-muted-foreground">({v.doctor})</span></li>
                ))}
              </ul>
            </Section>
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">{icon} {title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Vital({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-2 text-center">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}
