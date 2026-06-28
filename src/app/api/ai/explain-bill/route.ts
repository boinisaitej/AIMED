import { NextResponse } from "next/server";
import { z } from "zod";
import { generateText, isAiConfigured } from "@/lib/ai/gemini";
import { BILL_SYSTEM, explainBillPrompt } from "@/lib/ai/prompts";
import { isLocale } from "@/lib/i18n/config";

export const runtime = "nodejs";

const Item = z.object({
  category: z.string(),
  description: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  gstPercent: z.number(),
  amount: z.number(),
});

const Body = z.object({
  locale: z.string().default("en"),
  bill: z.object({
    billNumber: z.string(),
    hospitalName: z.string(),
    items: z.array(Item),
    subtotal: z.number(),
    gst: z.number(),
    discount: z.number(),
    insuranceCovered: z.number(),
    total: z.number(),
    paid: z.number(),
    due: z.number(),
    currency: z.string().optional(),
  }),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";

  // Friendly message when the AI key isn't configured yet.
  if (!isAiConfigured()) {
    const notConfigured: Record<string, string> = {
      en: "The AI assistant is not configured yet. Please add a Google API key to explain bills.",
      te: "AI అసిస్టెంట్ ఇంకా సెటప్ కాలేదు. బిల్లులను వివరించడానికి Google API కీని జోడించండి.",
      hi: "AI सहायक अभी सेट नहीं है। बिल समझाने के लिए Google API कुंजी जोड़ें।",
      ta: "AI உதவியாளர் இன்னும் அமைக்கப்படவில்லை. பில்களை விளக்க Google API விசையைச் சேர்க்கவும்.",
      kn: "AI ಸಹಾಯಕ ಇನ್ನೂ ಸಿದ್ಧವಾಗಿಲ್ಲ. ಬಿಲ್‌ಗಳನ್ನು ವಿವರಿಸಲು Google API ಕೀ ಸೇರಿಸಿ.",
    };
    return NextResponse.json({ explanation: notConfigured[locale] ?? notConfigured.en });
  }

  try {
    const explanation = await generateText({
      system: BILL_SYSTEM,
      prompt: explainBillPrompt(parsed.data.bill, locale),
    });
    return NextResponse.json({ explanation });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Explain failed" }, { status: 500 });
  }
}
