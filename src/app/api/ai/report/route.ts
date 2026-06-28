import { NextResponse } from "next/server";
import { generateJSON, type InlineImage } from "@/lib/ai/gemini";
import { REPORT_SYSTEM, reportPrompt } from "@/lib/ai/prompts";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

// Accepts multipart/form-data: file (image/pdf), locale, optional documentId/patientId/context.
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const localeRaw = String(form.get("locale") ?? "en");
    const locale: Locale = isLocale(localeRaw) ? localeRaw : "en";
    const context = (form.get("context") as string) || undefined;
    const documentId = (form.get("documentId") as string) || undefined;
    const patientId = (form.get("patientId") as string) || undefined;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const image: InlineImage = {
      mimeType: file.type || "image/jpeg",
      dataBase64: buf.toString("base64"),
    };

    const result = await generateJSON<any>({
      system: REPORT_SYSTEM,
      prompt: reportPrompt(locale, context),
      images: [image],
    });

    // Persist the analysis if we know which document/patient it belongs to.
    if (documentId && patientId) {
      try {
        const supabase = await createClient();
        await supabase.from("report_analyses").insert({
          document_id: documentId,
          patient_id: patientId,
          locale,
          summary: result.summary,
          extracted_values: result.extracted_values ?? [],
          abnormalities: result.abnormalities ?? [],
          explained_terms: result.explained_terms ?? [],
          possible_risks: result.possible_risks ?? [],
          suggested_followups: result.suggested_followups ?? [],
          questions_for_doctor: result.questions_to_ask_doctor ?? [],
          urgency: result.urgency ?? "routine",
          emergency_flags: result.emergency_flags ?? [],
          model: "gemini",
        });
      } catch {
        /* non-fatal */
      }
    }

    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "Report analysis failed" },
      { status: 500 }
    );
  }
}
