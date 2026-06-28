import {
  GoogleGenerativeAI,
  type GenerationConfig,
} from "@google/generative-ai";

// Single shared Gemini client (server-only — never import in client components).
const apiKey = process.env.GOOGLE_API_KEY;
if (!apiKey && process.env.NODE_ENV !== "production") {
  // Soft warning so local dev without a key still boots.
  console.warn("[gemini] GOOGLE_API_KEY is not set — AI routes will fail.");
}

const genAI = new GoogleGenerativeAI(apiKey ?? "");

/** True when a Gemini API key is configured. */
export function isAiConfigured(): boolean {
  return !!apiKey;
}

const TEXT_MODEL = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
const EMBED_MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? "text-embedding-004";

export type InlineImage = { mimeType: string; dataBase64: string };

/** Plain text generation. Optionally attach images (for report/prescription OCR). */
export async function generateText(opts: {
  system?: string;
  prompt: string;
  images?: InlineImage[];
  config?: GenerationConfig;
}): Promise<string> {
  const model = genAI.getGenerativeModel({
    model: TEXT_MODEL,
    systemInstruction: opts.system,
  });

  const parts: any[] = [{ text: opts.prompt }];
  for (const img of opts.images ?? []) {
    parts.push({ inlineData: { mimeType: img.mimeType, data: img.dataBase64 } });
  }

  const res = await model.generateContent({
    contents: [{ role: "user", parts }],
    generationConfig: { temperature: 0.4, ...opts.config },
  });
  return res.response.text();
}

/**
 * Generation that MUST return JSON. Gemini is asked for application/json and we
 * parse defensively (stripping accidental code fences).
 */
export async function generateJSON<T = unknown>(opts: {
  system?: string;
  prompt: string;
  images?: InlineImage[];
}): Promise<T> {
  const raw = await generateText({
    ...opts,
    config: { responseMimeType: "application/json", temperature: 0.3 },
  });
  return parseJsonLoose<T>(raw);
}

export function parseJsonLoose<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // last resort: grab the outermost {...} or [...]
    const match = cleaned.match(/[[{][\s\S]*[\]}]/);
    if (match) return JSON.parse(match[0]) as T;
    throw new Error("Model did not return valid JSON");
  }
}

/** Embed text for RAG / semantic search. Returns a 768-dim vector. */
export async function embed(text: string): Promise<number[]> {
  const model = genAI.getGenerativeModel({ model: EMBED_MODEL });
  const res = await model.embedContent(text);
  return res.embedding.values;
}

export const aiModels = { TEXT_MODEL, EMBED_MODEL };
