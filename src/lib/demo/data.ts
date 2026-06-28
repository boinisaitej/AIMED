// In-memory demo datasets that power the role dashboards. Mirrors the Supabase
// schema shapes so swapping to real queries later is a drop-in change.

export const demoDoctorAppointments = [
  { time: "09:00", patient: "Ravi Kumar", reason: "Follow-up · Hypertension", status: "checked_in" },
  { time: "09:20", patient: "Lakshmi Devi", reason: "Chest discomfort", status: "waiting" },
  { time: "09:40", patient: "Imran Khan", reason: "ECG review", status: "waiting" },
  { time: "10:10", patient: "Sneha Patel", reason: "New · Palpitations", status: "scheduled" },
  { time: "10:40", patient: "Arjun Mehta", reason: "Post-angioplasty", status: "scheduled" },
];

export const demoPatients = [
  { mrn: "APL-10231", name: "Ravi Kumar", age: 60, conditions: ["Diabetes", "Hypertension"], lastVisit: "2026-06-12", risk: "high" },
  { mrn: "APL-10288", name: "Lakshmi Devi", age: 61, conditions: ["CAD"], lastVisit: "2026-06-20", risk: "high" },
  { mrn: "APL-10301", name: "Sneha Patel", age: 34, conditions: ["Anemia"], lastVisit: "2026-05-30", risk: "low" },
  { mrn: "APL-10312", name: "Imran Khan", age: 45, conditions: ["Arrhythmia"], lastVisit: "2026-06-24", risk: "medium" },
];

// Lab turnaround times (hours) — mirrors lab_tests.normal_tat_hours. Used to
// tell patients accurately WHEN their report will be ready.
export const TEST_TAT_HOURS: Record<string, number> = {
  CBC: 6, "Lipid Profile": 12, HbA1c: 12, "Vitamin D": 24, LFT: 12, KFT: 12,
  Thyroid: 24, "Troponin I": 2, MRI: 24, "CT Scan": 24, "X-Ray": 4,
  Ultrasound: 6, ECG: 1, "Dengue NS1": 6, "COVID RT-PCR": 24, Biopsy: 72,
  Culture: 48, "Urine Routine": 4,
};
export const DEFAULT_TAT_HOURS = 12;

export function tatHoursFor(test: string): number {
  const key = Object.keys(TEST_TAT_HOURS).find((k) => test.toLowerCase().includes(k.toLowerCase()));
  return key ? TEST_TAT_HOURS[key] : DEFAULT_TAT_HOURS;
}

// "ready by 29 Jun, 9:00 PM (~10h)" — accurate, human-readable ETA.
export function formatReadyEta(orderedAtISO: string, tatHours: number): string {
  const ready = new Date(new Date(orderedAtISO).getTime() + tatHours * 3600_000);
  const hoursLeft = Math.max(0, Math.round((ready.getTime() - Date.now()) / 3600_000));
  const when = ready.toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  return hoursLeft <= 0 ? `ready now (${when})` : `ready by ${when} (~${hoursLeft}h)`;
}

// Full clinical chart per patient (keyed by MRN). Powers the doctor workspace:
// allergies, vitals, current meds, lab results, prescriptions, visits, notes.
export type Chart = {
  gender: string;
  bloodGroup: string;
  allergies: string[];
  vitals: { bp: string; hr: number; spo2: number; glucose?: number; weightKg: number; recordedAt: string };
  medications: { name: string; dose: string; freq: string }[];
  labReports: { name: string; value: string; flag: "normal" | "high" | "low" | "critical"; date: string }[];
  prescriptions: { id: string; items: string[]; note?: string; date: string }[];
  visits: { date: string; reason: string; doctor: string }[];
  notes: { date: string; text: string }[];
};

export const demoCharts: Record<string, Chart> = {
  "APL-10231": {
    gender: "Male",
    bloodGroup: "B+",
    allergies: ["Penicillin", "Sulfa drugs"],
    vitals: { bp: "148/92", hr: 84, spo2: 97, glucose: 168, weightKg: 78, recordedAt: "2026-06-28 09:05" },
    medications: [
      { name: "Metformin", dose: "500mg", freq: "Twice daily, after food" },
      { name: "Telmisartan", dose: "40mg", freq: "Once daily, morning" },
    ],
    labReports: [
      { name: "HbA1c", value: "7.8 %", flag: "high", date: "2026-06-26" },
      { name: "LDL Cholesterol", value: "142 mg/dL", flag: "high", date: "2026-06-12" },
      { name: "Serum Creatinine", value: "1.0 mg/dL", flag: "normal", date: "2026-06-12" },
    ],
    prescriptions: [
      { id: "RX-5521", items: ["Metformin 500mg", "Telmisartan 40mg"], note: "Continue, review in 4 weeks", date: "2026-06-12" },
    ],
    visits: [
      { date: "2026-06-12", reason: "Follow-up · Hypertension + Diabetes", doctor: "Dr. Ananya Sharma" },
      { date: "2026-03-04", reason: "Routine review", doctor: "Dr. Ananya Sharma" },
    ],
    notes: [{ date: "2026-06-12", text: "BP trending high; reinforce salt restriction and adherence." }],
  },
  "APL-10288": {
    gender: "Female",
    bloodGroup: "O+",
    allergies: [],
    vitals: { bp: "138/86", hr: 78, spo2: 96, weightKg: 64, recordedAt: "2026-06-28 08:50" },
    medications: [
      { name: "Atorvastatin", dose: "20mg", freq: "Once daily, night" },
      { name: "Aspirin", dose: "75mg", freq: "Once daily" },
      { name: "Clopidogrel", dose: "75mg", freq: "Once daily" },
    ],
    labReports: [
      { name: "Troponin I", value: "0.02 ng/mL", flag: "normal", date: "2026-06-20" },
      { name: "Lipid Profile (LDL)", value: "118 mg/dL", flag: "high", date: "2026-06-20" },
    ],
    prescriptions: [
      { id: "RX-5522", items: ["Atorvastatin 20mg", "Aspirin 75mg", "Clopidogrel 75mg"], date: "2026-06-20" },
    ],
    visits: [{ date: "2026-06-20", reason: "CAD review", doctor: "Dr. Ananya Sharma" }],
    notes: [],
  },
  "APL-10301": {
    gender: "Female",
    bloodGroup: "A+",
    allergies: ["Dust"],
    vitals: { bp: "110/70", hr: 88, spo2: 99, weightKg: 52, recordedAt: "2026-06-28 09:15" },
    medications: [{ name: "Ferrous sulfate", dose: "200mg", freq: "Once daily" }],
    labReports: [
      { name: "Hemoglobin", value: "9.8 g/dL", flag: "low", date: "2026-05-30" },
      { name: "CBC", value: "Microcytic", flag: "low", date: "2026-05-30" },
    ],
    prescriptions: [{ id: "RX-5523", items: ["Ferrous sulfate", "Vitamin C"], date: "2026-05-30" }],
    visits: [{ date: "2026-05-30", reason: "Anemia evaluation", doctor: "Dr. Kavya Nair" }],
    notes: [],
  },
  "APL-10312": {
    gender: "Male",
    bloodGroup: "AB+",
    allergies: ["Iodine contrast"],
    vitals: { bp: "126/80", hr: 102, spo2: 98, weightKg: 71, recordedAt: "2026-06-28 09:20" },
    medications: [{ name: "Bisoprolol", dose: "2.5mg", freq: "Once daily" }],
    labReports: [{ name: "ECG", value: "Atrial fibrillation", flag: "critical", date: "2026-06-24" }],
    prescriptions: [],
    visits: [{ date: "2026-06-24", reason: "Arrhythmia · ECG review", doctor: "Dr. Ananya Sharma" }],
    notes: [{ date: "2026-06-24", text: "New-onset AF; consider anticoagulation, avoid iodine contrast (allergy)." }],
  },
};

export const demoQueue = [
  { token: 41, name: "Ravi Kumar", dept: "Cardiology", status: "serving", wait: 0 },
  { token: 42, name: "Lakshmi Devi", dept: "Cardiology", status: "waiting", wait: 8 },
  { token: 43, name: "Gita Rao", dept: "General Medicine", status: "waiting", wait: 15 },
  { token: 44, name: "Imran Khan", dept: "Cardiology", status: "waiting", wait: 22 },
  { token: 45, name: "Sneha Patel", dept: "Endocrinology", status: "waiting", wait: 30 },
];

export const demoLabOrders = [
  { id: "LAB-7781", patient: "Ravi Kumar", test: "HbA1c", sample: "Blood", status: "processing", priority: "routine" },
  { id: "LAB-7782", patient: "Lakshmi Devi", test: "Lipid Profile", sample: "Blood (fasting)", status: "sample_collected", priority: "routine" },
  { id: "LAB-7783", patient: "Imran Khan", test: "Troponin I", sample: "Blood", status: "testing", priority: "urgent" },
  { id: "LAB-7784", patient: "Sneha Patel", test: "CBC", sample: "Blood", status: "ready", priority: "routine" },
];

export const demoPrescriptions = [
  { id: "RX-5521", patient: "Ravi Kumar", items: ["Metformin 500mg", "Telmisartan 40mg"], status: "pending" },
  { id: "RX-5522", patient: "Lakshmi Devi", items: ["Atorvastatin 20mg", "Aspirin 75mg", "Clopidogrel 75mg"], status: "pending" },
  { id: "RX-5523", patient: "Sneha Patel", items: ["Ferrous sulfate", "Vitamin C"], status: "ready" },
];

export const demoMetrics = {
  appointmentsToday: 248,
  revenueToday: 1840000,
  bedOccupancy: 78,
  avgWaitMin: 18,
  doctorUtilization: 84,
  patientSatisfaction: 4.5,
  cancelledVisits: 11,
  topTests: [
    { name: "CBC", count: 64 },
    { name: "Lipid Profile", count: 41 },
    { name: "HbA1c", count: 33 },
    { name: "Vitamin D", count: 27 },
  ],
};

export const demoHospitals = [
  { name: "Apollo Gachibowli", city: "Hyderabad", doctors: 142, beds: 600, status: "active" },
  { name: "Apollo Jubilee Hills", city: "Hyderabad", doctors: 98, beds: 420, status: "active" },
  { name: "Fortis Bannerghatta", city: "Bengaluru", doctors: 110, beds: 510, status: "active" },
  { name: "KIMS Secunderabad", city: "Hyderabad", doctors: 87, beds: 380, status: "onboarding" },
];

export const demoManagedDoctors = [
  { name: "Dr. Ananya Sharma", dept: "Cardiology", patientsToday: 18, rating: 4.7, status: "available" },
  { name: "Dr. Rahul Verma", dept: "Neurology", patientsToday: 12, rating: 4.5, status: "in_consult" },
  { name: "Dr. Kavya Nair", dept: "Endocrinology", patientsToday: 9, rating: 4.8, status: "available" },
  { name: "Dr. Sanjay Gupta", dept: "Orthopedics", patientsToday: 14, rating: 4.4, status: "on_leave" },
];

export function inr(n: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}
