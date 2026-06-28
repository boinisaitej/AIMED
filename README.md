# MedFlow AI — AI Hospital & Patient Journey Platform

Help patients **understand reports, prescriptions and tests**, get **diet,
medication and lifestyle guidance**, and talk to an **AI assistant by voice in
their own language** — on a multi-tenant hospital backbone.

Built for corporate-hospital workflows. Next.js 15 · React 19 · Supabase
(Postgres + Auth + Storage + RLS + pgvector) · Google Gemini · Brevo SMTP.

## Features
- 🩺 **AI Symptom Checker** — triage, urgency, recommended department
- 📄 **AI Report Explainer** — OCR + plain-language summary, abnormal flags,
  emergency detection (blood / MRI / CT / ECG / prescription)
- 🍎 **Diet & Nutrition Coach** — condition-driven meal plans **with timings**
- 💊 **Medication Intelligence** — purpose, timing, side effects, interactions
- 🎙️ **Multilingual Voice Assistant** — mic in + spoken out, English / Telugu /
  Hindi / Tamil / Kannada; the whole UI + AI answers follow the selected language
- 🧠 **Hospital RAG knowledge base**, health timeline, family dashboard, and a
  full schema for appointments, queue, labs, pharmacy, billing, insurance,
  navigation, notifications, analytics (see `specs/06-modules.md`).

## Quick start
```bash
# 1. install
npm install

# 2. configure secrets
cp .env.example .env.local
#   fill: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
#         SUPABASE_SERVICE_ROLE_KEY, GOOGLE_API_KEY, BREVO_*

# 3. set up the database
#   run supabase/migrations/*.sql in order (see supabase/README.md)

# 4. run
npm run dev   # http://localhost:3000
```

### Get the keys
- **Supabase** → create project → Settings → API. Enable Email (OTP/Magic Link)
  + Google auth providers; set Site URL to `http://localhost:3000`.
- **Google Gemini** → https://aistudio.google.com/app/apikey
- **Brevo SMTP** → https://app.brevo.com/settings/keys/smtp

## Project layout
| Path | What |
|------|------|
| `src/app` | pages + `api/ai/*`, `api/voice/*`, `api/email` |
| `src/lib` | `supabase/`, `ai/`, `email/`, `i18n/`, `voice/` |
| `supabase/migrations` | full schema → RLS → seed (paste into Supabase) |
| `specs/` | product + engineering specs |
| `.claude/` | agents, skills, commands, hooks |

## Notes
- AI is **informational, not diagnostic**; emergencies are flagged.
- RLS is enabled on every table for multi-tenant isolation.
- Voice STT works best in Chrome/Edge (Web Speech API); optional Google Cloud
  TTS via `GOOGLE_TTS_API_KEY`.
