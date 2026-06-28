"use client";

import { createContext, useContext, useEffect, useState } from "react";

// In-memory billing store. Mirrors the Supabase schema shapes (bills,
// bill_items, payments — migration 10_billing_insurance.sql) so swapping to
// real queries later is a drop-in change. Shared between the cashier desk
// (creates bills, records payments) and the patient billing page (views & pays).

export type BillCategory =
  | "consultation"
  | "lab"
  | "medicine"
  | "radiology"
  | "room"
  | "procedure"
  | "other";

export type BillItem = {
  id: string;
  category: BillCategory;
  description: string;
  quantity: number;
  unitPrice: number;
  gstPercent: number;
  amount: number; // quantity * unitPrice (pre-GST)
};

export type PaymentMethod = "cash" | "card" | "upi" | "insurance";

export type Payment = {
  id: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paidAt: string;
};

export type BillStatus = "pending" | "partial" | "paid" | "cancelled";

export type Bill = {
  id: string;
  billNumber: string;
  patientId: string; // MRN
  patientName: string;
  hospitalName: string;
  note?: string;
  items: BillItem[];
  discount: number;
  insuranceCovered: number;
  payments: Payment[];
  status: BillStatus;
  createdAt: string;
};

export type BillTotals = {
  subtotal: number;
  gst: number;
  discount: number;
  insuranceCovered: number;
  total: number;
  paid: number;
  due: number;
};

const STORAGE_KEY = "navassist.billing-store.v1";
const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
const iso = (d: Date) => d.toISOString();
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

// Derive line amount and a running bill number.
const lineAmount = (quantity: number, unitPrice: number) =>
  Math.max(0, quantity) * Math.max(0, unitPrice);

let billSeq = 2231;
const nextBillNumber = () => `APL-INV-${billSeq++}`;

export function billTotals(bill: Bill): BillTotals {
  const subtotal = bill.items.reduce((s, it) => s + it.amount, 0);
  const gst = bill.items.reduce((s, it) => s + (it.amount * it.gstPercent) / 100, 0);
  const total = Math.max(0, subtotal + gst - bill.discount - bill.insuranceCovered);
  const paid = bill.payments.reduce((s, p) => s + p.amount, 0);
  const due = Math.max(0, total - paid);
  return {
    subtotal: round(subtotal),
    gst: round(gst),
    discount: round(bill.discount),
    insuranceCovered: round(bill.insuranceCovered),
    total: round(total),
    paid: round(paid),
    due: round(due),
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

// Status derived from payments vs. total due.
function deriveStatus(bill: Bill): BillStatus {
  if (bill.status === "cancelled") return "cancelled";
  const { total, paid } = billTotals(bill);
  if (paid <= 0) return "pending";
  if (paid >= total) return "paid";
  return "partial";
}

function mkItem(
  category: BillCategory,
  description: string,
  unitPrice: number,
  gstPercent = 0,
  quantity = 1
): BillItem {
  return {
    id: uid(),
    category,
    description,
    quantity,
    unitPrice,
    gstPercent,
    amount: lineAmount(quantity, unitPrice),
  };
}

// ---- Seed: bills for the patient persona (Ravi Kumar, MRN APL-10231) --------
const SEED: Bill[] = [
  {
    id: uid(),
    billNumber: nextBillNumber(),
    patientId: "APL-10231",
    patientName: "Ravi Kumar",
    hospitalName: "Apollo Gachibowli",
    note: "Cardiology follow-up · 12 Jun",
    items: [
      mkItem("consultation", "Consultation — Cardiology (Dr. Ananya Sharma)", 800, 0),
      mkItem("lab", "HbA1c", 450, 0),
      mkItem("lab", "Lipid Profile", 700, 0),
      mkItem("medicine", "Metformin 500mg + Telmisartan 40mg (30 days)", 1640, 12),
    ],
    discount: 0,
    insuranceCovered: 0,
    payments: [],
    status: "pending",
    createdAt: iso(daysAgo(16)),
  },
  {
    id: uid(),
    billNumber: nextBillNumber(),
    patientId: "APL-10231",
    patientName: "Ravi Kumar",
    hospitalName: "Apollo Gachibowli",
    note: "Routine review · 4 Mar",
    items: [
      mkItem("consultation", "Consultation — Cardiology", 800, 0),
      mkItem("lab", "Serum Creatinine (KFT)", 600, 0),
    ],
    discount: 100,
    insuranceCovered: 0,
    payments: [{ id: uid(), amount: 1300, method: "upi", reference: "UPI-8841", paidAt: iso(daysAgo(116)) }],
    status: "paid",
    createdAt: iso(daysAgo(116)),
  },
];

type NewBillInput = {
  patientId: string;
  patientName: string;
  hospitalName: string;
  note?: string;
  items: Array<Omit<BillItem, "id" | "amount">>;
  discount?: number;
  insuranceCovered?: number;
};

type StoreValue = {
  ready: boolean;
  bills: Bill[];
  forPatient: (patientName: string) => Bill[];
  totals: (bill: Bill) => BillTotals;
  createBill: (input: NewBillInput) => Bill;
  recordPayment: (billId: string, p: { amount: number; method: PaymentMethod; reference?: string }) => void;
  cancelBill: (billId: string) => void;
};

const Ctx = createContext<StoreValue | null>(null);

export function BillingStoreProvider({ children }: { children: React.ReactNode }) {
  const [bills, setBills] = useState<Bill[]>(SEED);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Bill[];
        if (Array.isArray(parsed) && parsed.length) setBills(parsed);
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bills));
    } catch {}
  }, [bills, ready]);

  const value: StoreValue = {
    ready,
    bills,
    forPatient: (patientName) =>
      bills
        .filter((b) => b.patientName.toLowerCase() === patientName.toLowerCase())
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    totals: billTotals,
    createBill: (input) => {
      const bill: Bill = {
        id: uid(),
        billNumber: nextBillNumber(),
        patientId: input.patientId,
        patientName: input.patientName,
        hospitalName: input.hospitalName,
        note: input.note,
        items: input.items.map((it) => ({
          ...it,
          id: uid(),
          amount: lineAmount(it.quantity, it.unitPrice),
        })),
        discount: input.discount ?? 0,
        insuranceCovered: input.insuranceCovered ?? 0,
        payments: [],
        status: "pending",
        createdAt: iso(new Date()),
      };
      setBills((s) => [bill, ...s]);
      return bill;
    },
    recordPayment: (billId, p) =>
      setBills((s) =>
        s.map((b) => {
          if (b.id !== billId) return b;
          const payment: Payment = {
            id: uid(),
            amount: round(Math.max(0, p.amount)),
            method: p.method,
            reference: p.reference,
            paidAt: iso(new Date()),
          };
          const updated = { ...b, payments: [...b.payments, payment] };
          return { ...updated, status: deriveStatus(updated) };
        })
      ),
    cancelBill: (billId) =>
      setBills((s) => s.map((b) => (b.id === billId ? { ...b, status: "cancelled" } : b))),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBillingStore(): StoreValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useBillingStore must be used within <BillingStoreProvider>");
  return ctx;
}
