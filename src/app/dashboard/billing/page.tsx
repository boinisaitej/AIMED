"use client";

import { useMemo, useState } from "react";
import {
  Receipt,
  IndianRupee,
  CreditCard,
  Wallet,
  Sparkles,
  Loader2,
  Check,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/provider";
import { useAuth } from "@/lib/auth/provider";
import {
  useBillingStore,
  type Bill,
  type BillCategory,
  type PaymentMethod,
} from "@/lib/store/billing-store";
import { demoPatients, inr } from "@/lib/demo/data";
import { cn } from "@/lib/utils";

const STAFF_ROLES = ["receptionist", "billing_executive", "hospital_admin"];

// Role-aware: patients view & pay their own bills; staff run the cashier desk.
export default function BillingPage() {
  const { user } = useAuth();
  if (user && STAFF_ROLES.includes(user.role)) return <CashierDesk />;
  return <PatientBilling />;
}

function statusTone(status: Bill["status"]): string {
  if (status === "paid") return "routine"; // green
  if (status === "cancelled") return ""; // neutral
  return "soon"; // pending / partial → amber
}

// ---------------------------------------------------------------------------
// PATIENT — localized view of own bills, pay, and AI "explain my bill"
// ---------------------------------------------------------------------------
function PatientBilling() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const store = useBillingStore();

  const myBills = useMemo(
    () => store.forPatient(user?.name ?? "Ravi Kumar"),
    [store, user?.name]
  );
  const totalDue = myBills
    .filter((b) => b.status !== "cancelled")
    .reduce((s, b) => s + store.totals(b).due, 0);

  const [paidId, setPaidId] = useState<string | null>(null);

  function pay(bill: Bill) {
    const due = store.totals(bill).due;
    if (due <= 0) return;
    store.recordPayment(bill.id, { amount: due, method: "upi", reference: "UPI-DEMO" });
    setPaidId(bill.id);
    setTimeout(() => setPaidId((id) => (id === bill.id ? null : id)), 4000);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.billing.title}</h1>
        <p className="text-sm text-muted-foreground">{t.billing.subtitle}</p>
      </div>

      {/* Total due banner */}
      <Card>
        <CardContent className="flex items-center justify-between p-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.billing.totalDue}</p>
            <p className="flex items-center gap-1 text-2xl font-bold">
              <IndianRupee className="h-5 w-5" />
              {inr(totalDue).replace("₹", "")}
            </p>
          </div>
          {totalDue <= 0 && (
            <Badge tone="routine">
              <Check className="mr-1 h-3 w-3" />
              {t.billing.allPaid}
            </Badge>
          )}
        </CardContent>
      </Card>

      {myBills.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.billing.noBills}</p>
      ) : (
        <div className="space-y-4">
          {myBills.map((bill) => (
            <PatientBillCard
              key={bill.id}
              bill={bill}
              locale={locale}
              justPaid={paidId === bill.id}
              onPay={() => pay(bill)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PatientBillCard({
  bill,
  locale,
  justPaid,
  onPay,
}: {
  bill: Bill;
  locale: string;
  justPaid: boolean;
  onPay: () => void;
}) {
  const { t } = useI18n();
  const store = useBillingStore();
  const totals = store.totals(bill);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);

  async function explain() {
    setExplaining(true);
    setExplanation(null);
    try {
      const res = await fetch("/api/ai/explain-bill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          bill: {
            billNumber: bill.billNumber,
            hospitalName: bill.hospitalName,
            items: bill.items.map((i) => ({
              category: i.category,
              description: i.description,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              gstPercent: i.gstPercent,
              amount: i.amount,
            })),
            subtotal: totals.subtotal,
            gst: totals.gst,
            discount: totals.discount,
            insuranceCovered: totals.insuranceCovered,
            total: totals.total,
            paid: totals.paid,
            due: totals.due,
            currency: "INR",
          },
        }),
      });
      const data = await res.json();
      setExplanation(data.explanation ?? data.error ?? "—");
    } catch {
      setExplanation("—");
    } finally {
      setExplaining(false);
    }
  }

  const statusLabel: Record<Bill["status"], string> = {
    pending: t.billing.pending,
    partial: t.billing.partial,
    paid: t.billing.paid,
    cancelled: t.billing.cancelled,
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Receipt className="h-4 w-4 text-primary" />
          {t.billing.bill} {bill.billNumber}
        </CardTitle>
        <Badge tone={statusTone(bill.status)}>{statusLabel[bill.status]}</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {bill.note && <p className="text-xs text-muted-foreground">{bill.note}</p>}

        {/* Itemized table */}
        <div className="overflow-hidden rounded-lg border text-sm">
          <table className="w-full">
            <thead className="bg-secondary/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">{t.billing.item}</th>
                <th className="px-3 py-2 text-right font-medium">{t.billing.qty}</th>
                <th className="px-3 py-2 text-right font-medium">{t.billing.amount}</th>
              </tr>
            </thead>
            <tbody>
              {bill.items.map((it) => (
                <tr key={it.id} className="border-t">
                  <td className="px-3 py-2">{it.description}</td>
                  <td className="px-3 py-2 text-right text-muted-foreground">{it.quantity}</td>
                  <td className="px-3 py-2 text-right">{inr(it.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="space-y-1 text-sm">
          <Row label={t.billing.subtotal} value={inr(totals.subtotal)} />
          <Row label={t.billing.gst} value={inr(totals.gst)} />
          {totals.discount > 0 && <Row label={t.billing.discount} value={`−${inr(totals.discount)}`} />}
          {totals.insuranceCovered > 0 && (
            <Row label={t.billing.insurance} value={`−${inr(totals.insuranceCovered)}`} />
          )}
          <Row label={t.billing.total} value={inr(totals.total)} bold />
          {totals.paid > 0 && <Row label={t.billing.amountPaid} value={inr(totals.paid)} />}
          <Row label={t.billing.due} value={inr(totals.due)} bold accent />
        </div>

        {justPaid && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-sm text-emerald-800">
            <Check className="h-4 w-4" /> {t.billing.paySuccess}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          {totals.due > 0 && bill.status !== "cancelled" && (
            <Button onClick={onPay}>
              <CreditCard className="h-4 w-4" /> {t.billing.pay} {inr(totals.due)}
            </Button>
          )}
          <Button variant="outline" onClick={explain} disabled={explaining}>
            {explaining ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {explaining ? t.billing.explaining : t.billing.explain}
          </Button>
        </div>

        {explanation && (
          <div className="rounded-lg border bg-secondary/40 p-3 text-sm">
            <p className="mb-1 flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> {t.billing.explanation}
            </p>
            <p className="whitespace-pre-wrap text-muted-foreground">{explanation}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Row({ label, value, bold, accent }: { label: string; value: string; bold?: boolean; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={cn("text-muted-foreground", bold && "font-medium text-foreground")}>{label}</span>
      <span className={cn(bold && "font-semibold", accent && "text-primary")}>{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// STAFF — cashier desk: create bills, record payments (English, like other
// staff screens in this app)
// ---------------------------------------------------------------------------
const CATEGORIES: BillCategory[] = ["consultation", "lab", "medicine", "radiology", "room", "procedure", "other"];

type DraftItem = { category: BillCategory; description: string; quantity: number; unitPrice: number; gstPercent: number };

const emptyItem = (): DraftItem => ({ category: "consultation", description: "", quantity: 1, unitPrice: 0, gstPercent: 0 });

function CashierDesk() {
  const { user } = useAuth();
  const store = useBillingStore();

  const [patientIdx, setPatientIdx] = useState(0);
  const [items, setItems] = useState<DraftItem[]>([emptyItem()]);
  const [discount, setDiscount] = useState(0);
  const [insurance, setInsurance] = useState(0);
  const [created, setCreated] = useState<string | null>(null);

  const patient = demoPatients[patientIdx];
  const hospitalName = user?.hospital ?? "Apollo Gachibowli";

  const subtotal = items.reduce((s, it) => s + Math.max(0, it.quantity) * Math.max(0, it.unitPrice), 0);
  const gst = items.reduce((s, it) => s + (Math.max(0, it.quantity) * Math.max(0, it.unitPrice) * it.gstPercent) / 100, 0);
  const total = Math.max(0, subtotal + gst - discount - insurance);
  const canCreate = patient && items.some((it) => it.description.trim() && it.unitPrice > 0);

  function setItem(idx: number, patch: Partial<DraftItem>) {
    setItems((arr) => arr.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function generate() {
    if (!canCreate) return;
    const bill = store.createBill({
      patientId: patient.mrn,
      patientName: patient.name,
      hospitalName,
      note: `Raised at ${hospitalName}`,
      items: items
        .filter((it) => it.description.trim() && it.unitPrice > 0)
        .map((it) => ({
          category: it.category,
          description: it.description.trim(),
          quantity: Math.max(1, it.quantity),
          unitPrice: it.unitPrice,
          gstPercent: it.gstPercent,
        })),
      discount,
      insuranceCovered: insurance,
    });
    setCreated(bill.billNumber);
    setItems([emptyItem()]);
    setDiscount(0);
    setInsurance(0);
    setTimeout(() => setCreated(null), 5000);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Billing Desk</h1>
        <p className="text-sm text-muted-foreground">
          Raise a patient bill, add line items, and record payments. {hospitalName}.
        </p>
      </div>

      {created && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">
          <Check className="h-4 w-4" /> Bill {created} created.
        </div>
      )}

      {/* New bill */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">New bill</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Patient">
            <Select value={String(patientIdx)} onChange={(v) => setPatientIdx(Number(v))}>
              {demoPatients.map((p, i) => (
                <option key={p.mrn} value={i}>
                  {p.name} · {p.mrn}
                </option>
              ))}
            </Select>
          </Field>

          {/* Line items */}
          <div className="space-y-2">
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 items-end gap-2">
                <div className="col-span-3">
                  <label className="text-xs text-muted-foreground">Category</label>
                  <Select value={it.category} onChange={(v) => setItem(idx, { category: v as BillCategory })}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-4">
                  <label className="text-xs text-muted-foreground">Description</label>
                  <Input value={it.description} onChange={(e) => setItem(idx, { description: e.target.value })} placeholder="e.g. Consultation — Cardiology" />
                </div>
                <div className="col-span-1">
                  <label className="text-xs text-muted-foreground">Qty</label>
                  <Input type="number" min={1} value={it.quantity} onChange={(e) => setItem(idx, { quantity: Number(e.target.value) })} />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-muted-foreground">Unit ₹</label>
                  <Input type="number" min={0} value={it.unitPrice} onChange={(e) => setItem(idx, { unitPrice: Number(e.target.value) })} />
                </div>
                <div className="col-span-1">
                  <label className="text-xs text-muted-foreground">GST %</label>
                  <Input type="number" min={0} value={it.gstPercent} onChange={(e) => setItem(idx, { gstPercent: Number(e.target.value) })} />
                </div>
                <div className="col-span-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setItems((arr) => (arr.length > 1 ? arr.filter((_, i) => i !== idx) : arr))}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setItems((arr) => [...arr, emptyItem()])}>
              <Plus className="h-4 w-4" /> Add item
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Discount ₹">
              <Input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />
            </Field>
            <Field label="Insurance covered ₹">
              <Input type="number" min={0} value={insurance} onChange={(e) => setInsurance(Number(e.target.value))} />
            </Field>
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-secondary/40 p-3 text-sm">
            <span className="text-muted-foreground">
              Subtotal {inr(subtotal)} · GST {inr(gst)}
            </span>
            <span className="text-base font-semibold">Total {inr(total)}</span>
          </div>

          <Button onClick={generate} disabled={!canCreate}>
            <Receipt className="h-4 w-4" /> Generate bill
          </Button>
        </CardContent>
      </Card>

      {/* Existing bills */}
      <div>
        <h2 className="mb-2 text-lg font-semibold">All bills</h2>
        <div className="space-y-2">
          {store.bills.map((bill) => (
            <CashierBillRow key={bill.id} bill={bill} />
          ))}
        </div>
      </div>
    </div>
  );
}

function CashierBillRow({ bill }: { bill: Bill }) {
  const store = useBillingStore();
  const totals = store.totals(bill);
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [amount, setAmount] = useState(totals.due);

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="text-sm">
            <div className="flex items-center gap-2 font-semibold">
              <Receipt className="h-4 w-4 text-primary" /> {bill.billNumber}
              <Badge tone={statusTone(bill.status)}>{bill.status}</Badge>
            </div>
            <div className="text-muted-foreground">
              {bill.patientName} · {bill.patientId}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              Total {inr(totals.total)} · Paid {inr(totals.paid)} · Due {inr(totals.due)}
            </div>
          </div>
          {totals.due > 0 && bill.status !== "cancelled" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setAmount(totals.due);
                setOpen((o) => !o);
              }}
            >
              <Wallet className="h-4 w-4" /> Record payment
            </Button>
          )}
        </div>

        {open && (
          <div className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
            <div>
              <label className="text-xs text-muted-foreground">Method</label>
              <Select value={method} onChange={(v) => setMethod(v as PaymentMethod)}>
                {(["cash", "card", "upi", "insurance"] as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Amount ₹</label>
              <Input type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-32" />
            </div>
            <Button
              size="sm"
              onClick={() => {
                store.recordPayment(bill.id, { amount, method });
                setOpen(false);
              }}
            >
              <Check className="h-4 w-4" /> Save
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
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
