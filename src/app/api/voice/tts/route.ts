import { NextResponse } from "next/server";
import { z } from "zod";
import { localeMeta, isLocale } from "@/lib/i18n/config";

export const runtime = "nodejs";

// Optional server-side high-quality TTS via Google Cloud Text-to-Speech.
// If GOOGLE_TTS_API_KEY is not configured, returns 501 and the client falls
// back to the free browser Web Speech API (speechSynthesis).
const Body = z.object({
  text: z.string().min(1),
  locale: z.string().default("en"),
});

export async function POST(req: Request) {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Server TTS not configured; use browser speech synthesis." },
      { status: 501 }
    );
  }

  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";
  const languageCode = localeMeta[locale].speech;

  try {
    const res = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: { text: parsed.data.text },
          voice: { languageCode, ssmlGender: "FEMALE" },
          audioConfig: { audioEncoding: "MP3" },
        }),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: json.error?.message ?? "TTS failed" }, { status: 502 });
    }
    // audioContent is base64 MP3
    return NextResponse.json({ audioContent: json.audioContent, mime: "audio/mpeg" });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "TTS failed" }, { status: 500 });
  }
}
