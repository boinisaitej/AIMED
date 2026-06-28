import { NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai/gemini";
import { DIET_SYSTEM, dietPrompt } from "@/lib/ai/prompts";
import { isLocale } from "@/lib/i18n/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const Body = z.object({
  locale: z.string().default("en"),
  conditions: z.array(z.string()).default([]),
  deficiencies: z.array(z.string()).default([]),
  allergies: z.array(z.string()).default([]),
  age: z.number().optional(),
  gender: z.string().optional(),
  weightKg: z.number().optional(),
  heightCm: z.number().optional(),
  goal: z.string().optional(),
  patientId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const d = parsed.data;
  const locale = isLocale(d.locale) ? d.locale : "en";

  const bmi =
    d.weightKg && d.heightCm
      ? Math.round((d.weightKg / Math.pow(d.heightCm / 100, 2)) * 10) / 10
      : null;

  const supabase = await createClient();

  // Pull clinical nutrient guidance for the patient's conditions so the plan is
  // grounded in our nutrient_reference table (not just free-form generation).
  let nutrientGuidance = "";
  try {
    const conds = [...d.conditions, ...d.deficiencies];
    if (conds.length) {
      const { data } = await supabase
        .from("nutrient_reference")
        .select("condition,nutrient,guidance,target_value")
        .in("condition", conds);
      nutrientGuidance = (data ?? [])
        .map((r) => `${r.condition}/${r.nutrient}: ${r.guidance} (${r.target_value ?? ""})`)
        .join("; ");
    }
  } catch {
    /* optional grounding */
  }

  try {
    const plan = await generateJSON<any>({
      system: DIET_SYSTEM,
      prompt: dietPrompt(
        {
          conditions: d.conditions,
          deficiencies: d.deficiencies,
          allergies: d.allergies,
          age: d.age,
          gender: d.gender,
          weightKg: d.weightKg,
          heightCm: d.heightCm,
          bmi,
          goal: d.goal,
          nutrientGuidance,
        },
        locale
      ),
    });

    // Persist the plan to the patient's record.
    if (d.patientId) {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        await supabase.from("diet_plans").insert({
          patient_id: d.patientId,
          created_by: user?.id ?? null,
          locale,
          based_on: { conditions: d.conditions, deficiencies: d.deficiencies, allergies: d.allergies, bmi, age: d.age },
          allergies: d.allergies,
          goal: plan.goal,
          daily_calories: plan.daily_calories,
          macros: plan.macros,
          water_goal_ml: plan.water_goal_ml,
          sleep_hours: plan.sleep_hours,
          meals: plan.meals,
          exercise_plan: plan.exercise_plan,
          foods_to_avoid: plan.foods_to_avoid,
          foods_to_prefer: plan.foods_to_prefer,
          supplements: plan.supplements,
          notes: plan.notes,
        });
      } catch {
        /* non-fatal */
      }
    }

    return NextResponse.json({ ...plan, bmi });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "Diet generation failed" },
      { status: 500 }
    );
  }
}
