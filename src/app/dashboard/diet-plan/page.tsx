"use client";

import { useState } from "react";
import { Loader2, Apple, Clock, Volume2, Droplets, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/provider";
import { speak } from "@/lib/voice/speech";
import { DobInput } from "@/components/dob-input";
import { cn } from "@/lib/utils";

const CONDITION_OPTIONS = [
  "diabetes",
  "hypertension",
  "cholesterol",
  "anemia",
  "vit_d_deficiency",
  "obesity",
  "thyroid",
  "pcos",
];

export default function DietPlanPage() {
  const { t, locale } = useI18n();
  const [conditions, setConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState("");
  const [dob, setDob] = useState("");
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [goal, setGoal] = useState("");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<any>(null);

  function toggle(c: string) {
    setConditions((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  }

  async function generate() {
    setLoading(true);
    setPlan(null);
    try {
      const res = await fetch("/api/ai/diet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          conditions,
          deficiencies: conditions.filter((c) => c.includes("deficiency")),
          allergies: allergies
            .split(",")
            .map((a) => a.trim())
            .filter(Boolean),
          age: age ? Number(age) : undefined,
          weightKg: weight ? Number(weight) : undefined,
          heightCm: height ? Number(height) : undefined,
          goal: goal || undefined,
        }),
      });
      setPlan(await res.json());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.diet.title}</h1>
        <p className="text-sm text-muted-foreground">{t.diet.subtitle}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.diet.conditions}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {CONDITION_OPTIONS.map((c) => (
              <button
                key={c}
                onClick={() => toggle(c)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm capitalize transition",
                  conditions.includes(c)
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:bg-secondary"
                )}
              >
                {c.replace(/_/g, " ")}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">{t.diet.allergies}</label>
            <Input
              placeholder="peanuts, shellfish, lactose…"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
            />
          </div>
          <DobInput
            value={dob}
            onChange={setDob}
            onAgeYears={(y) => setAge(y != null ? String(y) : "")}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input placeholder="Weight (kg)" value={weight} onChange={(e) => setWeight(e.target.value)} />
            <Input placeholder="Height (cm)" value={height} onChange={(e) => setHeight(e.target.value)} />
            <Input placeholder="Goal" value={goal} onChange={(e) => setGoal(e.target.value)} />
          </div>
          <Button onClick={generate} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Apple className="h-4 w-4" />}
            {t.diet.generate}
          </Button>
        </CardContent>
      </Card>

      {plan && !plan.error && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard icon={<Flame className="h-4 w-4" />} label={t.diet.calories} value={`${plan.daily_calories ?? "—"} kcal`} />
            <StatCard icon={<Droplets className="h-4 w-4" />} label={t.diet.water} value={`${plan.water_goal_ml ?? "—"} ml`} />
            <StatCard label="BMI" value={plan.bmi ?? "—"} />
            <StatCard label="Sleep" value={`${plan.sleep_hours ?? "—"} h`} />
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-base">{t.diet.meals}</CardTitle>
              <button
                onClick={() =>
                  speak(
                    (plan.meals ?? [])
                      .map((m: any) => `${m.meal} ${m.time}: ${m.items?.map((i: any) => i.food).join(", ")}`)
                      .join(". "),
                    locale
                  )
                }
              >
                <Volume2 className="h-4 w-4 text-muted-foreground" />
              </button>
            </CardHeader>
            <CardContent className="space-y-3">
              {(plan.meals ?? []).map((m: any, i: number) => (
                <div key={i} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium capitalize">{m.meal?.replace(/_/g, " ")}</span>
                    <Badge>
                      <Clock className="mr-1 h-3 w-3" /> {m.time}
                    </Badge>
                  </div>
                  <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                    {(m.items ?? []).map((it: any, j: number) => (
                      <li key={j}>
                        • {it.food} — {it.quantity}
                        {it.calories ? ` (${it.calories} kcal)` : ""}
                        {it.key_nutrients ? ` · ${it.key_nutrients}` : ""}
                      </li>
                    ))}
                  </ul>
                  {m.notes && <p className="mt-1 text-xs italic text-muted-foreground">{m.notes}</p>}
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <ListCard title={t.diet.prefer} items={plan.foods_to_prefer} tone="emerald" />
            <ListCard title={t.diet.avoid} items={plan.foods_to_avoid} tone="red" />
          </div>
        </div>
      )}
      {plan?.error && <p className="text-sm text-destructive">{plan.error}</p>}
    </div>
  );
}

function StatCard({ icon, label, value }: { icon?: React.ReactNode; label: string; value: any }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">{icon} {label}</div>
        <div className="mt-1 text-lg font-semibold">{value}</div>
      </CardContent>
    </Card>
  );
}

function ListCard({ title, items, tone }: { title: string; items?: string[]; tone: "emerald" | "red" }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className={cn("text-base", tone === "emerald" ? "text-emerald-700" : "text-red-700")}>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-1 text-sm text-muted-foreground">
          {(items ?? []).map((f, i) => <li key={i}>• {f}</li>)}
        </ul>
      </CardContent>
    </Card>
  );
}
