# Spec 06 — Module ↔ Implementation Map

Maps the 36 modules from the brief to where they live. ✅ built · 🟡 scaffolded
(schema + route/UI shell present, needs flow wiring) · ⬜ schema-only.

| # | Module | Status | Where |
|---|--------|--------|-------|
| 1 | Multi-hospital mgmt | 🟡 | `hospitals` + RLS |
| 2 | Branch mgmt | 🟡 | `branches` |
| 3 | Building mgmt | 🟡 | `buildings` |
| 4 | Floor builder | 🟡 | `floors.layout` jsonb |
| 5 | Room mgmt | 🟡 | `rooms` |
| 6 | Reception mgmt | ⬜ | `reception_counters/staff` |
| 7 | Doctor mgmt | 🟡 | `doctors`, `doctor_leaves` |
| 8 | Department mgmt | 🟡 | `departments` |
| 9 | Appointments | 🟡 | `appointments` + page |
| 10 | AI Symptom analyzer | ✅ | `/api/ai/symptom`, page |
| 11 | Queue mgmt | ⬜ | `queue_tokens` |
| 12 | Indoor navigation | 🟡 | `nav_nodes/edges`, `floors.layout` |
| 13 | Registration | ⬜ | covered by auth + `patients` |
| 14 | Billing | ⬜ | `bills`, `bill_items`, `payments` |
| 15 | Insurance | ⬜ | `insurance_claims`, `patient_insurance` |
| 16 | Laboratory | 🟡 | `labs`, `lab_tests`, `lab_orders` |
| 17 | AI Test explainer | 🟡 | reuse `/api/ai/chat` + `lab_tests` |
| 18 | Sample collection | ⬜ | `lab_tests.preparation/sample_type` |
| 19 | Report tracking | 🟡 | `lab_orders.status`, `report_status` enum |
| 20 | AI Report explainer | ✅ | `/api/ai/report`, page |
| 21 | Pharmacy | 🟡 | `medicines`, `prescriptions` |
| 22 | Medication intelligence | ✅ | `/api/ai/medication`, page |
| 23 | Health timeline | ✅ | `timeline_events` + triggers, page |
| 24 | Family dashboard | 🟡 | `patients.managed_by_user_id`, page |
| 25 | AI Chatbot | ✅ | `/api/ai/chat` |
| 26 | Voice assistant | ✅ | `voice-assistant.tsx`, `lib/voice` |
| 27 | Notifications | 🟡 | `notifications` + Brevo email |
| 28 | Emergency module | 🟡 | `emergency_events`, report emergency_flags |
| 29 | Feedback | ⬜ | `feedback` (+ AI sentiment) |
| 30 | Admin analytics | ⬜ | `analytics_snapshots` |
| 31 | AI for doctors | 🟡 | `visit_preparations.doctor_summary` |
| 32 | AI for reception | ⬜ | reuse chat + patient context |
| 33 | Knowledge base (RAG) | ✅ | `kb_*`, `match_kb_chunks`, chat route |
| 34 | Digital documents | 🟡 | `documents` + storage buckets |
| 35 | Hospital CMS | ⬜ | `cms_content` |
| 36 | Security (RLS/audit) | ✅ | `16_rls_policies.sql`, `audit_logs` |

**Plus (beyond brief):** Diet & Nutrition Coach with timings (✅), Health risk
prediction (⬜ `risk_assessments`), multilingual everything (✅).

## Suggested next build order
Auth→patient onboarding → appointments booking flow → lab order→result→report
→ billing → notifications cron (reminders) → analytics → CMS.
