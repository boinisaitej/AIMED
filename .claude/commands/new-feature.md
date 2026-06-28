---
description: Scaffold a new MedFlow AI feature/module end-to-end (DB + AI route + localized UI + docs).
argument-hint: <feature name and short description>
---

Use the `add-module` skill to scaffold the following MedFlow AI feature:

**$ARGUMENTS**

Requirements:
- Multi-tenant: include `hospital_id` (and `patient_id` if clinical) and RLS.
- If AI-powered, route through `src/lib/ai/gemini.ts` with a prompt that calls
  `languageDirective(locale)`.
- Localize all new UI strings across en/te/hi/ta/kn in `dictionaries.ts`.
- Add a sidebar nav entry and update `specs/06-modules.md`.
- Finish by running `npm run typecheck` and reporting the result.
