"use client";

import { useMemo, useState } from "react";
import { FlaskConical, MapPin, Phone, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/provider";
import { useHospitalStore } from "@/lib/store/hospital-store";

// Find Labs (Modules 16-18): search labs by name/test, with address & contact.
// Surfaced to patients and doctors so when a test is ordered you can locate a lab.
export default function LabsPage() {
  const { t } = useI18n();
  const store = useHospitalStore();
  const [q, setQ] = useState("");

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return store.labs;
    return store.labs.filter(
      (l) =>
        l.name.toLowerCase().includes(term) ||
        l.type.toLowerCase().includes(term) ||
        (l.address ?? "").toLowerCase().includes(term) ||
        (l.tests ?? []).some((tst) => tst.toLowerCase().includes(term))
    );
  }, [store.labs, q]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.labsDir.title}</h1>
        <p className="text-sm text-muted-foreground">{t.labsDir.subtitle}</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder={t.labsDir.search} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {results.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.labsDir.noResults}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {results.map((l) => {
            const hospital = store.hospitals.find((h) => h.id === l.hospitalId);
            return (
              <Card key={l.id}>
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-semibold">
                      <FlaskConical className="h-4 w-4 text-primary" /> {l.name}
                    </span>
                    <Badge tone="routine">{l.type}</Badge>
                  </div>
                  {l.address && (
                    <p className="flex items-start gap-1 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {l.address}
                    </p>
                  )}
                  {l.phone && (
                    <a href={`tel:${l.phone}`} className="flex items-center gap-1 text-sm text-primary">
                      <Phone className="h-3.5 w-3.5" /> {l.phone}
                    </a>
                  )}
                  {l.tests && l.tests.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">{t.labsDir.tests}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {l.tests.map((tst) => (
                          <span key={tst} className="rounded-full bg-secondary px-2 py-0.5 text-xs">{tst}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {hospital && <p className="text-xs text-muted-foreground">· {hospital.name}</p>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
