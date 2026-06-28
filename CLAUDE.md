# MedFlow AI — Working Notes for Claude

AI Hospital Operating & Patient Journey Platform. Next.js 15 + Supabase + Google
Gemini + Brevo. Multilingual (en/te/hi/ta/kn) with voice in/out.

## Read first
- `specs/00-overview.md` … `specs/06-modules.md` — product + engineering specs.
- `supabase/README.md` — DB run order.

## Conventions (do not break)
- **Multilingual**: never hardcode user-facing English. Add keys to
  `src/lib/i18n/dictionaries.ts` for ALL 5 locales; read via `useI18n().t`.
  Pass `locale` to every AI route; prompts use `languageDirective(locale)`.
- **AI**: only via `src/lib/ai/gemini.ts`; prompts only in `src/lib/ai/prompts.ts`;
  clinical prompts include `SAFETY_FOOTER`.
- **DB**: new tables get `hospital_id` (+ `patient_id` if clinical), indexes,
  RLS + a policy. Add migrations as new higher-numbered files; never reorder.
- **Secrets**: only in `.env.local` (git-ignored). A PreToolUse hook blocks
  hard-coded keys and edits to `.env.local`.

## Commands
- `npm run dev` · `npm run build` · `npm run typecheck`
- DB: see `.claude/skills/db-deploy`.

## Specialized agents
`db-architect` (schema/RLS), `medical-ai-engineer` (Gemini features),
`frontend-builder` (UI), `i18n-translator` (locales).

## Slash commands
`/new-feature`, `/review-rls`, `/sync-locales`.
