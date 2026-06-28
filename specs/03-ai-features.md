# Spec 03 — AI Features (Gemini)

All AI runs through `src/lib/ai/gemini.ts`. Prompts are built in
`src/lib/ai/prompts.ts` and **always** include `languageDirective(locale)` so
output (including JSON string values) is in the user's language.

| Feature | Route | Model use | Persists to |
|---------|-------|-----------|-------------|
| Symptom triage | `POST /api/ai/symptom` | text → JSON | `symptom_analyses` |
| Report explainer/OCR | `POST /api/ai/report` | vision+text → JSON | `report_analyses` |
| Diet & nutrition | `POST /api/ai/diet` | text → JSON (grounded in `nutrient_reference`) | `diet_plans` |
| Medication intelligence | `POST /api/ai/medication` | text → JSON | (cacheable to `prescription_items`) |
| Chatbot + RAG + voice | `POST /api/ai/chat` | embed + text | `ai_chat_*` |
| Translate fallback | `POST /api/ai/translate` | text | — |

## Contracts
- JSON routes use `generateJSON()` (responseMimeType=application/json) with a
  defensive parser.
- Report route accepts `multipart/form-data` with an image/PDF; the file is
  inlined as base64 to Gemini vision.
- Chat route does hospital-scoped RAG when `hospitalId` is supplied.

## Safety
Every clinical system prompt carries `SAFETY_FOOTER`: informational only, never
a diagnosis, escalate emergencies. The report route surfaces `emergency_flags`;
UI renders them prominently (Emergency Mode).

## Adding a new AI feature
1. Add a prompt builder in `prompts.ts` (include `languageDirective`).
2. Add a route under `src/app/api/ai/<name>/route.ts` using `generateJSON`/`generateText`.
3. Persist results to a table (create one if needed — see Spec 02 checklist).
4. Localize UI strings in `src/lib/i18n/dictionaries.ts`.
