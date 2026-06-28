# AI Hospital Navigation Assistant — Product Spec (Overview)

> Formerly "MedFlow AI". The product is branded **AI Hospital Navigation
> Assistant**; the underlying platform remains a multi-tenant hospital
> operating + patient-journey backbone.

**One-liner:** An AI Hospital Navigation Assistant & Patient Journey Platform
that helps patients navigate their whole visit — understand reports,
prescriptions and tests; book for themselves or **family members**; find labs by
address; get personalized diet, medication and lifestyle guidance; receive
**notifications & reminders**; navigate the hospital; and talk to an AI assistant
**by voice, in their own language** — while giving hospitals (and doctors) a
multi-tenant operations backbone.

## Primary users
Patient · Family member · Doctor · Receptionist · Lab/Radiology · Pharmacist ·
Billing/Insurance · Hospital Admin · Super Admin.

## North-star capabilities
1. **AI Report Explainer** — OCR + plain-language explanation, abnormal flags,
   comparison with previous reports, emergency value detection.
2. **AI Symptom Triage** — clarifying questions, possible causes, urgency,
   recommended department.
3. **Diet & Nutrition Coach** — condition-driven meal plans **with timings**.
4. **Medication Intelligence** — purpose, timing, side effects, interactions.
5. **Multilingual Voice Assistant** — mic input + spoken output; English,
   Telugu, Hindi, Tamil, Kannada; the *entire* UI + AI responses follow the
   selected language.
6. **Hospital ops** — appointments, queue, navigation, labs, pharmacy, billing,
   insurance, analytics, RAG knowledge base.
7. **AI Navigation Assistant** — natural-language wayfinding (text/voice) over an
   indoor nav graph + amenities, QR/beacon positioning, and journey-aware
   routing through the visit (reception → vitals → doctor → lab → pharmacy →
   billing → exit). See `06-modules.md` + migrations 20.
8. **Family Circle** — one account manages family members (consent + access
   levels); booking asks "who is this for?". Migration 19.
9. **Doctor workspace** — live availability toggle, role-aware schedule, and a
   full patient chart (allergies, vitals, meds, labs, prescriptions, notes).
10. **Notifications & reminders** — in-app bell + Brevo email on appointment,
    report-ready, prescription, and reminder events.

## Tech
Next.js 15 / React 19 / TS / Tailwind · Supabase (Postgres + Auth + Storage +
RLS + pgvector) · Google Gemini (text, vision OCR, embeddings) · Brevo SMTP.

## Non-negotiables
- **Multi-tenant** isolation by `hospital_id` enforced with RLS on every table.
- **Every datapoint persisted** (see `specs/02-database.md`).
- **Safety**: the assistant is informational, never diagnostic; emergencies are
  flagged and escalated.
- **Free-tier friendly**: in-app + email notifications (no paid SMS/WhatsApp).

See sibling specs: `01-architecture`, `02-database`, `03-ai-features`,
`04-multilingual-voice`, `05-diet-nutrition`, `06-modules`.
