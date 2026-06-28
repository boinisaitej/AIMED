import { NextResponse } from "next/server";
import { z } from "zod";
import { generateJSON } from "@/lib/ai/gemini";
import { MED_SYSTEM, medicationPrompt } from "@/lib/ai/prompts";
import { isLocale } from "@/lib/i18n/config";

export const runtime = "nodejs";

const Body = z.object({
  medicines: z.array(z.string().min(1)).min(1),
  locale: z.string().default("en"),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";

  try {
    const result = await generateJSON<any>({
      system: MED_SYSTEM,
      prompt: medicationPrompt(parsed.data.medicines, locale),
    });
    return NextResponse.json({ medicines: result });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "Medication explanation failed" },
      { status: 500 }
    );
  }
}
