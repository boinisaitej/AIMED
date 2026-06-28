import { NextResponse } from "next/server";
import { z } from "zod";
import { generateText } from "@/lib/ai/gemini";
import { translatePrompt } from "@/lib/ai/prompts";
import { isLocale } from "@/lib/i18n/config";

export const runtime = "nodejs";

// Translate arbitrary text into the active locale. Used to localize any
// dynamic content that wasn't generated in the target language directly.
const Body = z.object({
  text: z.string().min(1),
  locale: z.string().default("en"),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";
  if (locale === "en") return NextResponse.json({ text: parsed.data.text });

  try {
    const text = await generateText({ prompt: translatePrompt(parsed.data.text, locale) });
    return NextResponse.json({ text: text.trim() });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Translate failed" }, { status: 500 });
  }
}
