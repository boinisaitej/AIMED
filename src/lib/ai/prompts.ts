import { localeMeta, type Locale } from "@/lib/i18n/config";

// Always remind the model which language to answer in. Critical for the
// multilingual requirement: the ENTIRE response (including JSON string values)
// must be in the user's selected language.
export function languageDirective(locale: Locale): string {
  const name = localeMeta[locale]?.label ?? "English";
  return `Respond ENTIRELY in ${name} (locale code "${locale}"). Every human-readable string — summaries, advice, labels, food names, explanations — must be written in ${name}. Keep medical test names/abbreviations (e.g. CBC, MRI, HbA1c) as-is, but translate everything else.`;
}

export const SAFETY_FOOTER =
  "You are an informational health assistant, not a doctor. Never give a definitive diagnosis. For severe, sudden, or worsening symptoms, advise seeking emergency care.";

// --- Symptom analyzer (Module 10) ---
export const SYMPTOM_SYSTEM = `You are a careful clinical triage assistant for a hospital app. ${SAFETY_FOOTER}`;

export function symptomPrompt(complaint: string, locale: Locale, history?: string) {
  return `${languageDirective(locale)}

Patient complaint: """${complaint}"""
${history ? `Relevant history: ${history}` : ""}

Return JSON with this exact shape:
{
  "followup_questions": string[],      // up to 4 clarifying questions
  "possible_causes": [{ "name": string, "likelihood": "low"|"medium"|"high" }],
  "recommended_department": string,    // e.g. Cardiology, General Medicine
  "urgency": "routine"|"soon"|"urgent"|"emergency",
  "advice": string                      // 2-3 sentences, plain language
}`;
}

// --- Report explainer / OCR (Module 20) ---
export const REPORT_SYSTEM = `You are a medical report explainer. You read uploaded reports (blood, MRI, CT, ECG, prescriptions) via OCR and explain them simply. ${SAFETY_FOOTER}`;

export function reportPrompt(locale: Locale, context?: string, previous?: string) {
  return `${languageDirective(locale)}

Read the attached medical report image/document. ${context ? `Context: ${context}.` : ""}
${previous ? `Previous report values for comparison: ${previous}` : ""}

Return JSON:
{
  "document_type": string,
  "summary": string,
  "extracted_values": [{ "name": string, "value": string, "unit": string, "reference": string, "flag": "normal"|"high"|"low"|"critical" }],
  "abnormalities": [{ "name": string, "explanation": string }],
  "explained_terms": [{ "term": string, "meaning": string }],
  "possible_risks": string[],
  "suggested_followups": string[],
  "questions_to_ask_doctor": string[],  // 3-5 specific questions the patient should ask their doctor to clarify these results
  "urgency": "routine"|"soon"|"urgent"|"emergency",
  "emergency_flags": string[]
}`;
}

// --- Diet / nutrition plan (Lifestyle Coach) ---
export const DIET_SYSTEM = `You are a clinical dietitian. You build practical, culturally-appropriate (Indian-friendly) meal plans WITH timings, tailored to the person's conditions. ${SAFETY_FOOTER}`;

export function dietPrompt(
  input: {
    conditions: string[];
    age?: number;
    gender?: string;
    weightKg?: number;
    heightCm?: number;
    bmi?: number | null;
    goal?: string;
    deficiencies?: string[];
    allergies?: string[];
    nutrientGuidance?: string;
  },
  locale: Locale
) {
  return `${languageDirective(locale)}

Build a daily diet & lifestyle plan for:
- Conditions: ${input.conditions.join(", ") || "general wellness"}
- Age: ${input.age ?? "unknown"}, Gender: ${input.gender ?? "unknown"}
- Weight: ${input.weightKg ?? "?"}kg, Height: ${input.heightCm ?? "?"}cm, BMI: ${input.bmi ?? "?"}
- Goal: ${input.goal ?? "balanced health"}
- Deficiencies: ${input.deficiencies?.join(", ") || "none stated"}
- Food allergies / intolerances: ${input.allergies?.join(", ") || "none stated"}
${input.nutrientGuidance ? `- Clinical nutrient guidance to honor: ${input.nutrientGuidance}` : ""}

CRITICAL: NEVER include any food the person is allergic to, nor dishes that
commonly contain those allergens. List each avoided allergen in "foods_to_avoid".

Return JSON. Every meal MUST include a clock time. Keep portions realistic:
{
  "goal": string,
  "daily_calories": number,
  "macros": { "protein_g": number, "carbs_g": number, "fat_g": number },
  "water_goal_ml": number,
  "sleep_hours": number,
  "meals": [
    { "meal": "breakfast"|"mid_morning"|"lunch"|"evening_snack"|"dinner",
      "time": "HH:MM",
      "items": [{ "food": string, "quantity": string, "calories": number, "key_nutrients": string }],
      "notes": string }
  ],
  "exercise_plan": [{ "activity": string, "duration_min": number, "time": "HH:MM", "days": string }],
  "foods_to_prefer": string[],
  "foods_to_avoid": string[],
  "supplements": string[],
  "notes": string
}`;
}

// --- Medication intelligence (Module 22) ---
export const MED_SYSTEM = `You explain prescribed medicines in simple terms. ${SAFETY_FOOTER}`;

export function medicationPrompt(meds: string[], locale: Locale) {
  return `${languageDirective(locale)}

Explain these prescribed medicines: ${meds.join(", ")}.
Return JSON array:
[{
  "medicine": string,
  "purpose": string,
  "how_to_take": string,
  "food_timing": "before_food"|"after_food"|"either",
  "common_side_effects": string[],
  "drug_interactions": string[],
  "missed_dose": string
}]`;
}

// --- Chatbot / RAG (Modules 25, 33) ---
export const CHAT_SYSTEM = `You are the AI Hospital Navigation Assistant, a hospital assistant. Answer questions about the patient's health, reports, navigation, doctors, tests, billing and insurance. When hospital knowledge-base context is provided, answer ONLY from it for hospital-specific facts. ${SAFETY_FOOTER}`;

export function chatPrompt(message: string, locale: Locale, ragContext?: string) {
  return `${languageDirective(locale)}
${ragContext ? `\nHospital knowledge base context:\n"""${ragContext}"""\nUse it for hospital-specific answers.` : ""}

User: ${message}

Answer conversationally and concisely.`;
}

// --- Bill explainer (Module 14 Billing) ---
// Financial, NOT clinical — no SAFETY_FOOTER. Helps patients understand what
// each charge is for, plainly and in their own language.
export const BILL_SYSTEM =
  "You are a hospital billing assistant. You explain hospital bills to patients in simple, friendly language: what each charge is for, how GST/insurance/discounts affect the total, and exactly how much is still due. Be accurate, never invent charges, and never give financial or medical advice beyond the bill itself.";

export function explainBillPrompt(
  bill: {
    billNumber: string;
    hospitalName: string;
    items: { category: string; description: string; quantity: number; unitPrice: number; gstPercent: number; amount: number }[];
    subtotal: number;
    gst: number;
    discount: number;
    insuranceCovered: number;
    total: number;
    paid: number;
    due: number;
    currency?: string;
  },
  locale: Locale
) {
  const cur = bill.currency ?? "INR";
  const lines = bill.items
    .map((i) => `- ${i.description} (${i.category}) x${i.quantity}: ${cur} ${i.amount}, GST ${i.gstPercent}%`)
    .join("\n");
  return `${languageDirective(locale)}

Explain this hospital bill to the patient in 4-7 short sentences. Group similar
charges, say plainly what each is for, then state the final amount due.
Use the currency code ${cur}. Do not list raw numbers the patient can already see
in a table — focus on what the charges MEAN and what to pay.

Bill ${bill.billNumber} · ${bill.hospitalName}
Items:
${lines}

Subtotal: ${cur} ${bill.subtotal}
GST: ${cur} ${bill.gst}
Discount: ${cur} ${bill.discount}
Insurance covered: ${cur} ${bill.insuranceCovered}
Total: ${cur} ${bill.total}
Already paid: ${cur} ${bill.paid}
Amount still due: ${cur} ${bill.due}

Return plain text (no markdown, no headings).`;
}

// --- Translation fallback ---
export function translatePrompt(text: string, locale: Locale) {
  return `${languageDirective(locale)}\nTranslate the following text. Output only the translation, nothing else:\n"""${text}"""`;
}
