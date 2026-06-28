import { NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai/gemini";
import { SYMPTOM_SYSTEM, symptomPrompt } from "@/lib/ai/prompts";
import { isLocale } from "@/lib/i18n/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const Body = z.object({
  complaint: z.string().min(2),
  locale: z.string().default("en"),
  history: z.string().optional(),
  patientId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const { complaint, history, patientId } = parsed.data;
  const locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";

  try {
    const result = await generateJSON<any>({
      system: SYMPTOM_SYSTEM,
      prompt: symptomPrompt(complaint, locale, history),
    });

    // Persist the analysis (best-effort; respects RLS as the logged-in user).
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("symptom_analyses").insert({
          user_id: user.id,
          patient_id: patientId ?? null,
          locale,
          complaint,
          followup_qa: result.followup_questions ?? [],
          possible_causes: result.possible_causes ?? [],
          recommended_department: result.recommended_department ?? null,
          urgency: result.urgency ?? "routine",
          advice: result.advice ?? null,
        });
      }
    } catch {
      /* storage is non-fatal */
    }

    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "AI request failed" },
      { status: 500 }
    );
  }
}
