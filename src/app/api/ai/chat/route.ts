import { NextResponse } from "next/server";
import { z } from "zod";
import { embed, generateText, isAiConfigured } from "@/lib/ai/gemini";
import { CHAT_SYSTEM, chatPrompt } from "@/lib/ai/prompts";
import { isLocale } from "@/lib/i18n/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const Body = z.object({
  message: z.string().min(1),
  locale: z.string().default("en"),
  hospitalId: z.string().uuid().optional(),
  sessionId: z.string().uuid().optional(),
  channel: z.enum(["chat", "voice"]).default("chat"),
  // Live, client-side facts (doctor availability, addresses, etc.) so the AI can
  // answer accurately in ANY language even without RAG data configured.
  context: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const { message, hospitalId, channel, context } = parsed.data;
  const locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";
  let sessionId = parsed.data.sessionId;

  // Friendly, speakable message when the AI key isn't configured yet.
  if (!isAiConfigured()) {
    const notConfigured: Record<string, string> = {
      en: "The AI assistant is not configured yet. Please add a Google API key to enable answers.",
      te: "AI అసిస్టెంట్ ఇంకా సెటప్ కాలేదు. సమాధానాల కోసం Google API కీని జోడించండి.",
      hi: "AI सहायक अभी सेट नहीं है। उत्तर पाने के लिए Google API कुंजी जोड़ें।",
      ta: "AI உதவியாளர் இன்னும் அமைக்கப்படவில்லை. பதில்களுக்கு Google API விசையைச் சேர்க்கவும்.",
      kn: "AI ಸಹಾಯಕ ಇನ್ನೂ ಸಿದ್ಧವಾಗಿಲ್ಲ. ಉತ್ತರಗಳಿಗಾಗಿ Google API ಕೀ ಸೇರಿಸಿ.",
    };
    return NextResponse.json({ answer: notConfigured[locale] ?? notConfigured.en });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // --- RAG: retrieve hospital-specific context (Module 33) ---
  let ragContext = "";
  if (hospitalId) {
    try {
      const queryEmbedding = await embed(message);
      const { data: chunks } = await supabase.rpc("match_kb_chunks", {
        p_hospital: hospitalId,
        p_query_embedding: queryEmbedding as unknown as string,
        p_match_count: 6,
      });
      ragContext = (chunks ?? []).map((c: any) => c.content).join("\n---\n");
    } catch {
      /* RAG optional */
    }
  }

  try {
    // Merge live client facts with any RAG context.
    const mergedContext = [context, ragContext].filter(Boolean).join("\n---\n");
    const answer = await generateText({
      system: CHAT_SYSTEM,
      prompt: chatPrompt(message, locale, mergedContext || undefined),
    });

    // Persist conversation (best-effort).
    if (user) {
      try {
        if (!sessionId) {
          const { data: s } = await supabase
            .from("ai_chat_sessions")
            .insert({
              user_id: user.id,
              hospital_id: hospitalId ?? null,
              title: message.slice(0, 60),
              locale,
              channel,
            })
            .select("id")
            .single();
          sessionId = s?.id;
        }
        if (sessionId) {
          await supabase.from("ai_chat_messages").insert([
            { session_id: sessionId, role: "user", content: message, locale },
            { session_id: sessionId, role: "assistant", content: answer, locale },
          ]);
        }
      } catch {
        /* non-fatal */
      }
    }

    return NextResponse.json({ answer, sessionId, usedRag: !!ragContext });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "Chat failed" },
      { status: 500 }
    );
  }
}
