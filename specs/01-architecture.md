# Spec 01 — Architecture

## Layers
```
Browser (Next.js App Router, RSC + client components)
  │  i18n provider (locale + dictionary)   Web Speech API (STT/TTS)
  ▼
Route Handlers  /api/ai/*  /api/voice/*  /api/email
  │  Gemini wrapper (text/vision/embeddings)   Brevo SMTP
  ▼
Supabase  Postgres (RLS) · Auth · Storage · pgvector
```

## Key directories
| Path | Purpose |
|------|---------|
| `src/app` | App Router pages + API route handlers |
| `src/components` | UI (incl. `voice-assistant`, `language-switcher`) |
| `src/lib/supabase` | browser/server/admin clients + session middleware |
| `src/lib/ai` | `gemini.ts` (client), `prompts.ts` (all prompt builders) |
| `src/lib/email` | Brevo SMTP transport + templates |
| `src/lib/i18n` | locale config, dictionaries, provider |
| `src/lib/voice` | Web Speech STT/TTS hooks |
| `supabase/migrations` | ordered SQL (schema → RLS → seed) |
| `specs` | product/engineering specs |
| `.claude` | agents, skills, commands, hooks |

## Request flow (voice question)
1. User taps mic → `useSpeechToText(locale)` returns transcript in locale.
2. POST `/api/ai/chat` with `{ message, locale, hospitalId }`.
3. Server embeds query → `match_kb_chunks` (RAG, hospital-scoped) → Gemini with
   `languageDirective(locale)`.
4. Answer stored in `ai_chat_messages`; returned to client.
5. Client `speak(answer, locale)` reads it aloud in the same language.

## Security
- All tables RLS-on; service-role key used only in trusted server jobs.
- Storage buckets private; object paths namespaced by `auth.uid()`.
- `audit_logs` for sensitive reads/writes.

## Env contract
See `.env.example`. Required to boot AI features: `GOOGLE_API_KEY`,
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Email needs the
`BREVO_*` set.
