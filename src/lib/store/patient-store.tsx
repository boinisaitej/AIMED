"use client";

import { createContext, useContext, useEffect, useState } from "react";

// ---- Entity shapes (mirror the Supabase schema: appointments, notifications,
// documents/report_analyses/prescriptions, family_members) -------------------
export type FamilyMember = {
  id: string;
  name: string;
  relationship: string; // self, spouse, child, father, mother...
  age?: number;
  gender?: string;
  isSelf?: boolean;
};

export type Appointment = {
  id: string;
  forId: string; // family member id (the subject — "for whom")
  forName: string;
  relationship: string;
  hospitalId: string;
  hospitalName: string;
  department: string;
  doctorName: string;
  doctorAddress?: string;
  fee?: number;
  dateISO: string; // scheduled date+time
  slot: string;
  reason?: string;
  status: "upcoming" | "completed" | "cancelled";
  createdAt: string;
};

export type Notification = {
  id: string;
  title: string;
  body?: string;
  type: "appointment" | "report_ready" | "reminder" | "prescription" | "general";
  lab?: string;          // lab name for context
  actionPhone?: string;  // tap-to-call number shown as a "Call" button
  createdAt: string;
  read: boolean;
};

// A test ordered for the patient, with an accurate ready-by ETA.
export type LabOrder = {
  id: string;
  test: string;
  lab: string;
  phone?: string;
  orderedAt: string;
  tatHours: number;
  status: "processing" | "ready";
};

export type HealthRecord = {
  id: string;
  forName: string;
  kind: "prescription" | "lab_report" | "report" | "medicine";
  title: string;
  detail?: string;
  dateISO: string;
};

type State = {
  family: FamilyMember[];
  appointments: Appointment[];
  notifications: Notification[];
  records: HealthRecord[];
  labOrders: LabOrder[];
};

const STORAGE_KEY = "navassist.patient-store.v1";
const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const iso = (d: Date) => d.toISOString();
const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};
const hoursAgo = (n: number) => new Date(Date.now() - n * 3600_000);
const readyByText = (orderedAtISO: string, tatHours: number) => {
  const ready = new Date(new Date(orderedAtISO).getTime() + tatHours * 3600_000);
  const left = Math.max(0, Math.round((ready.getTime() - Date.now()) / 3600_000));
  const when = ready.toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  return left <= 0 ? `ready now (${when})` : `expected by ${when} (~${left}h)`;
};

// ---- Seed: Ravi Kumar (age 60) + his family, history, records, notices ------
const SEED: State = {
  family: [
    { id: "self", name: "Ravi Kumar", relationship: "self", age: 60, gender: "male", isSelf: true },
    { id: "fm-spouse", name: "Sita Kumar", relationship: "spouse", age: 56, gender: "female" },
    { id: "fm-child", name: "Arjun Kumar", relationship: "child", age: 12, gender: "male" },
  ],
  appointments: [
    {
      id: uid(), forId: "self", forName: "Ravi Kumar", relationship: "self",
      hospitalId: "h1", hospitalName: "Apollo Gachibowli", department: "Cardiology",
      doctorName: "Dr. Ananya Sharma", doctorAddress: "Plot 251, Gachibowli, Hyderabad",
      fee: 800, dateISO: iso(daysFromNow(-21)), slot: "09:00 AM",
      reason: "Follow-up · Hypertension", status: "completed", createdAt: iso(daysFromNow(-28)),
    },
  ],
  notifications: [
    {
      id: uid(), title: "Lab report ready · HbA1c",
      body: "Your HbA1c report (7.8%, high) has been shared by Blood & Biochemistry Lab, Apollo Gachibowli (Ground floor). View it in Reports, or call the lab for help.",
      type: "report_ready", lab: "Blood & Biochemistry Lab", actionPhone: "+91-40-1234-5601",
      createdAt: iso(daysFromNow(-2)), read: false,
    },
    {
      id: uid(), title: "Prescription updated",
      body: "Dr. Ananya Sharma (Cardiology) updated your prescription: Metformin 500mg, Telmisartan 40mg. Collect at Apollo Pharmacy (Main), Ground floor.",
      type: "prescription", actionPhone: "+91-40-1234-5678",
      createdAt: iso(daysFromNow(-21)), read: true,
    },
  ],
  records: [
    { id: uid(), forName: "Ravi Kumar", kind: "prescription", title: "Metformin 500mg, Telmisartan 40mg", detail: "Dr. Ananya Sharma · Cardiology", dateISO: iso(daysFromNow(-21)) },
    { id: uid(), forName: "Ravi Kumar", kind: "lab_report", title: "HbA1c — 7.8% (high)", detail: "Blood & Biochemistry Lab", dateISO: iso(daysFromNow(-2)) },
    { id: uid(), forName: "Ravi Kumar", kind: "lab_report", title: "Lipid Profile — LDL 142 mg/dL (high)", detail: "Blood & Biochemistry Lab", dateISO: iso(daysFromNow(-21)) },
    { id: uid(), forName: "Ravi Kumar", kind: "medicine", title: "Metformin 500mg — twice daily", detail: "After food", dateISO: iso(daysFromNow(-21)) },
  ],
  labOrders: [
    { id: uid(), test: "Lipid Profile", lab: "Blood & Biochemistry Lab", phone: "+91-40-1234-5601", orderedAt: iso(hoursAgo(2)), tatHours: 12, status: "processing" },
    { id: uid(), test: "Thyroid (TSH)", lab: "Blood & Biochemistry Lab", phone: "+91-40-1234-5601", orderedAt: iso(hoursAgo(1)), tatHours: 24, status: "processing" },
  ],
};

type StoreValue = State & {
  ready: boolean;
  upcoming: () => Appointment[];
  past: () => Appointment[];
  unreadCount: () => number;
  book: (a: Omit<Appointment, "id" | "status" | "createdAt">) => Appointment;
  cancelAppointment: (id: string) => void;
  notify: (n: Omit<Notification, "id" | "createdAt" | "read">) => void;
  markAllRead: () => void;
  addFamilyMember: (m: Omit<FamilyMember, "id">) => void;
  removeFamilyMember: (id: string) => void;
  addRecord: (r: Omit<HealthRecord, "id">) => void;
  orderLabTest: (o: { test: string; lab: string; phone?: string; tatHours: number }) => void;
  markReportReady: (id: string) => void;
  readyBy: (o: LabOrder) => string;
};

const Ctx = createContext<StoreValue | null>(null);

export function PatientStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(SEED);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setState({ ...SEED, ...JSON.parse(raw) });
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [state, ready]);

  const value: StoreValue = {
    ...state,
    ready,
    upcoming: () =>
      state.appointments
        .filter((a) => a.status === "upcoming")
        .sort((a, b) => +new Date(a.dateISO) - +new Date(b.dateISO)),
    past: () =>
      state.appointments
        .filter((a) => a.status !== "upcoming")
        .sort((a, b) => +new Date(b.dateISO) - +new Date(a.dateISO)),
    unreadCount: () => state.notifications.filter((n) => !n.read).length,
    book: (a) => {
      const appt: Appointment = { ...a, id: uid(), status: "upcoming", createdAt: iso(new Date()) };
      const when = new Date(appt.dateISO);
      const note: Notification = {
        id: uid(),
        title: "Appointment booked",
        body: `${appt.forName} with ${appt.doctorName} · ${when.toLocaleDateString()} ${appt.slot}. Reminder set.`,
        type: "appointment",
        createdAt: iso(new Date()),
        read: false,
      };
      setState((s) => ({ ...s, appointments: [appt, ...s.appointments], notifications: [note, ...s.notifications] }));
      return appt;
    },
    cancelAppointment: (id) =>
      setState((s) => ({
        ...s,
        appointments: s.appointments.map((x) => (x.id === id ? { ...x, status: "cancelled" } : x)),
        notifications: [
          { id: uid(), title: "Appointment cancelled", type: "appointment", createdAt: iso(new Date()), read: false },
          ...s.notifications,
        ],
      })),
    notify: (n) =>
      setState((s) => ({
        ...s,
        notifications: [{ ...n, id: uid(), createdAt: iso(new Date()), read: false }, ...s.notifications],
      })),
    markAllRead: () => setState((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
    addFamilyMember: (m) =>
      setState((s) => ({
        ...s,
        family: [...s.family, { ...m, id: uid() }],
        notifications: [
          { id: uid(), title: "Family member added", body: `${m.name} (${m.relationship}) was added to your family.`, type: "general", createdAt: iso(new Date()), read: false },
          ...s.notifications,
        ],
      })),
    removeFamilyMember: (id) =>
      setState((s) => ({ ...s, family: s.family.filter((m) => m.id !== id || m.isSelf) })),
    addRecord: (r) => setState((s) => ({ ...s, records: [{ ...r, id: uid() }, ...s.records] })),
    orderLabTest: (o) => {
      const orderedAt = iso(new Date());
      const order: LabOrder = { ...o, id: uid(), orderedAt, status: "processing" };
      const note: Notification = {
        id: uid(),
        title: `Test ordered · ${o.test}`,
        body: `${o.test} ordered at ${o.lab}. Report ${readyByText(orderedAt, o.tatHours)}. We'll notify you when it's ready.`,
        type: "reminder",
        lab: o.lab,
        actionPhone: o.phone,
        createdAt: orderedAt,
        read: false,
      };
      setState((s) => ({ ...s, labOrders: [order, ...s.labOrders], notifications: [note, ...s.notifications] }));
    },
    markReportReady: (id) =>
      setState((s) => {
        const o = s.labOrders.find((x) => x.id === id);
        if (!o) return s;
        const note: Notification = {
          id: uid(),
          title: `Lab report ready · ${o.test}`,
          body: `Your ${o.test} report from ${o.lab} is ready. Open Reports to view, or call the lab.`,
          type: "report_ready",
          lab: o.lab,
          actionPhone: o.phone,
          createdAt: iso(new Date()),
          read: false,
        };
        return {
          ...s,
          labOrders: s.labOrders.map((x) => (x.id === id ? { ...x, status: "ready" } : x)),
          records: [{ id: uid(), forName: "Ravi Kumar", kind: "lab_report", title: `${o.test} — result available`, detail: o.lab, dateISO: iso(new Date()) }, ...s.records],
          notifications: [note, ...s.notifications],
        };
      }),
    readyBy: (o) => readyByText(o.orderedAt, o.tatHours),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePatientStore(): StoreValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePatientStore must be used within <PatientStoreProvider>");
  return ctx;
}
