"use client";

import { createContext, useContext, useEffect, useState } from "react";

// ---- Entity shapes (mirror the Supabase schema so swapping to real queries
// later is a drop-in change) -------------------------------------------------
export type Hospital = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
};
export type Doctor = {
  id: string;
  hospitalId: string;
  name: string;
  department: string;
  specialization: string;
  experience: number;
  fee: number;
  available: boolean;
};
export type Lab = {
  id: string;
  hospitalId: string;
  name: string;
  type: string;
  floor: string;
  address?: string;
  phone?: string;
  tests?: string[];
};
export type Pharmacy = {
  id: string;
  hospitalId: string;
  name: string;
  floor: string;
  counter: string;
  open: boolean;
};
export type Department = { id: string; hospitalId: string; name: string };
// e-Prescription routed from a doctor to the pharmacy dispensing queue.
export type RxOrder = {
  id: string;
  patient: string;
  doctor: string;
  items: string[];
  note?: string;
  status: "pending" | "dispensed";
  createdAt: string;
};

type State = {
  hospitals: Hospital[];
  doctors: Doctor[];
  labs: Lab[];
  pharmacies: Pharmacy[];
  departments: Department[];
  pharmacyQueue: RxOrder[];
};

const STORAGE_KEY = "medflow.hospital-store.v1";
const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

// ---- Seed data -------------------------------------------------------------
const SEED: State = {
  hospitals: [
    { id: "h1", name: "Apollo Gachibowli", address: "Plot 251, Gachibowli", city: "Hyderabad", phone: "+91-40-1234-5678" },
    { id: "h2", name: "Apollo Jubilee Hills", address: "Road No 72, Jubilee Hills", city: "Hyderabad", phone: "+91-40-2345-6789" },
    { id: "h3", name: "Fortis Bannerghatta", address: "Bannerghatta Road", city: "Bengaluru", phone: "+91-80-3456-7890" },
  ],
  doctors: [
    { id: uid(), hospitalId: "h1", name: "Dr. Ananya Sharma", department: "Cardiology", specialization: "Cardiologist", experience: 14, fee: 800, available: true },
    { id: uid(), hospitalId: "h1", name: "Dr. Rahul Verma", department: "Neurology", specialization: "Neurologist", experience: 11, fee: 900, available: false },
    { id: uid(), hospitalId: "h1", name: "Dr. Kavya Nair", department: "Endocrinology", specialization: "Diabetologist", experience: 9, fee: 700, available: true },
    { id: uid(), hospitalId: "h2", name: "Dr. Sanjay Gupta", department: "Orthopedics", specialization: "Orthopedic Surgeon", experience: 16, fee: 850, available: true },
    { id: uid(), hospitalId: "h3", name: "Dr. Meera Reddy", department: "General Medicine", specialization: "Physician", experience: 8, fee: 600, available: true },
  ],
  labs: [
    { id: uid(), hospitalId: "h1", name: "Blood & Biochemistry Lab", type: "Blood", floor: "Ground", address: "Apollo Gachibowli, Plot 251, Gachibowli, Hyderabad", phone: "+91-40-1234-5601", tests: ["CBC", "Lipid Profile", "HbA1c", "Vitamin D", "LFT", "KFT", "Thyroid"] },
    { id: uid(), hospitalId: "h1", name: "Radiology (MRI/CT)", type: "Radiology", floor: "1st", address: "Apollo Gachibowli, Plot 251, Gachibowli, Hyderabad", phone: "+91-40-1234-5602", tests: ["MRI", "CT Scan", "X-Ray", "Ultrasound", "ECG"] },
    { id: uid(), hospitalId: "h2", name: "Pathology Lab", type: "Pathology", floor: "Ground", address: "Apollo Jubilee Hills, Road No 72, Hyderabad", phone: "+91-40-2345-6701", tests: ["CBC", "Biopsy", "Culture", "Urine Routine"] },
    { id: uid(), hospitalId: "h3", name: "SRL Diagnostics", type: "Blood", floor: "Ground", address: "Bannerghatta Road, Bengaluru", phone: "+91-80-3456-7801", tests: ["CBC", "Lipid Profile", "HbA1c", "Dengue NS1", "COVID RT-PCR"] },
  ],
  pharmacies: [
    { id: uid(), hospitalId: "h1", name: "Apollo Pharmacy (Main)", floor: "Ground", counter: "P1", open: true },
    { id: uid(), hospitalId: "h2", name: "Apollo Pharmacy", floor: "Ground", counter: "P1", open: true },
    { id: uid(), hospitalId: "h3", name: "Fortis Medical Hall", floor: "Ground", counter: "M2", open: false },
  ],
  departments: [
    { id: uid(), hospitalId: "h1", name: "Cardiology" },
    { id: uid(), hospitalId: "h1", name: "Neurology" },
    { id: uid(), hospitalId: "h1", name: "Endocrinology" },
    { id: uid(), hospitalId: "h2", name: "Orthopedics" },
    { id: uid(), hospitalId: "h3", name: "General Medicine" },
  ],
  pharmacyQueue: [],
};

type StoreValue = State & {
  ready: boolean;
  byHospital: (hid: string) => {
    doctors: Doctor[];
    labs: Lab[];
    pharmacies: Pharmacy[];
    departments: Department[];
  };
  addDoctor: (d: Omit<Doctor, "id">) => void;
  removeDoctor: (id: string) => void;
  toggleDoctor: (id: string) => void;
  addLab: (l: Omit<Lab, "id">) => void;
  removeLab: (id: string) => void;
  addPharmacy: (p: Omit<Pharmacy, "id">) => void;
  removePharmacy: (id: string) => void;
  togglePharmacy: (id: string) => void;
  addDepartment: (name: string, hospitalId: string) => void;
  removeDepartment: (id: string) => void;
  addPharmacyOrder: (o: Omit<RxOrder, "id" | "status" | "createdAt">) => void;
  dispensePharmacy: (id: string) => void;
};

const StoreContext = createContext<StoreValue | null>(null);

export function HospitalStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(SEED);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setState({ ...SEED, ...JSON.parse(raw) });
    } catch {}
    setReady(true);
  }, []);

  // Persist on every change (after initial load).
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [state, ready]);

  const value: StoreValue = {
    ...state,
    ready,
    byHospital: (hid) => ({
      doctors: state.doctors.filter((d) => d.hospitalId === hid),
      labs: state.labs.filter((l) => l.hospitalId === hid),
      pharmacies: state.pharmacies.filter((p) => p.hospitalId === hid),
      departments: state.departments.filter((d) => d.hospitalId === hid),
    }),
    addDoctor: (d) => setState((s) => ({ ...s, doctors: [{ ...d, id: uid() }, ...s.doctors] })),
    removeDoctor: (id) => setState((s) => ({ ...s, doctors: s.doctors.filter((x) => x.id !== id) })),
    toggleDoctor: (id) =>
      setState((s) => ({ ...s, doctors: s.doctors.map((x) => (x.id === id ? { ...x, available: !x.available } : x)) })),
    addLab: (l) => setState((s) => ({ ...s, labs: [{ ...l, id: uid() }, ...s.labs] })),
    removeLab: (id) => setState((s) => ({ ...s, labs: s.labs.filter((x) => x.id !== id) })),
    addPharmacy: (p) => setState((s) => ({ ...s, pharmacies: [{ ...p, id: uid() }, ...s.pharmacies] })),
    removePharmacy: (id) => setState((s) => ({ ...s, pharmacies: s.pharmacies.filter((x) => x.id !== id) })),
    togglePharmacy: (id) =>
      setState((s) => ({ ...s, pharmacies: s.pharmacies.map((x) => (x.id === id ? { ...x, open: !x.open } : x)) })),
    addDepartment: (name, hospitalId) =>
      setState((s) => ({ ...s, departments: [{ id: uid(), name, hospitalId }, ...s.departments] })),
    removeDepartment: (id) => setState((s) => ({ ...s, departments: s.departments.filter((x) => x.id !== id) })),
    addPharmacyOrder: (o) =>
      setState((s) => ({
        ...s,
        pharmacyQueue: [{ ...o, id: uid(), status: "pending", createdAt: new Date().toISOString() }, ...s.pharmacyQueue],
      })),
    dispensePharmacy: (id) =>
      setState((s) => ({
        ...s,
        pharmacyQueue: s.pharmacyQueue.map((x) => (x.id === id ? { ...x, status: "dispensed" } : x)),
      })),
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useHospitalStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useHospitalStore must be used within <HospitalStoreProvider>");
  return ctx;
}

// The hospital a staff member manages (demo: admin runs Apollo Gachibowli).
export const ADMIN_HOSPITAL_ID = "h1";
