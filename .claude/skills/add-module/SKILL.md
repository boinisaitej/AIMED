---
name: add-module
description: Scaffold a new MedFlow AI module end-to-end — Supabase migration (table + indexes + RLS), an AI route if needed, a localized dashboard page, sidebar nav entry, and spec updates. Use when asked to "add a module / feature" to the hospital platform.
---

# Add a MedFlow AI module

Follow these steps in order. Keep multi-tenancy and localization intact.

## 1. Database (if the module stores data)
- Create `supabase/migrations/NN_<module>.sql` (next free number).
- Table carries `hospital_id` (+ `patient_id` if clinical), indexes on FKs,
  `enable row level security`, and a policy using `is_member_of` / `owns_patient`.
- Add a timeline trigger if the event belongs on the health timeline.
- Update `supabase/README.md` run-order table.
- (Delegate to the `db-architect` agent for non-trivial schema.)

## 2. AI route (if the module is AI-powered)
- Prompt builder in `src/lib/ai/prompts.ts` with `languageDirective(locale)`
  (+ `SAFETY_FOOTER` for clinical features).
- Route `src/app/api/ai/<module>/route.ts` using `generateJSON`/`generateText`,
  zod-validated, persisting to the new table.

## 3. UI
- Page `src/app/dashboard/<module>/page.tsx` (client component, uses `useI18n`).
- Add a nav item to `src/components/dashboard-sidebar.tsx` with an i18n label.

## 4. Localization
- Add all new UI strings to `src/lib/i18n/dictionaries.ts` for **all 5 locales**
  (en, te, hi, ta, kn). Keep key parity (delegate to `i18n-translator`).

## 5. Docs
- Update `specs/06-modules.md` status and add notes to the relevant spec.

## 6. Verify
- `npm run typecheck`. Reason through RLS for each affected role.
