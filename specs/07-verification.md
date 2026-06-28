# Feature Verification & Persistence Traceability

Maps every feature built in the **AI Hospital Navigation Assistant** app to its
UI surface, the Supabase table(s) that persist it, and current status.

Legend — **Status**: ✅ done (UI + schema) · 🟡 UI works on client store, schema
ready, not yet wired to Supabase · ⬜ not started.
**Persisted?**: does a table exist to store this data.

> Note: the running app currently uses client-side stores (`hospital-store`,
> `patient-store`, localStorage) that **mirror** these tables. "🟡" means the
> schema is in place; the remaining work is swapping the store calls for
> Supabase queries (drop-in, shapes already match).

## Rename
| Item | Where | Status |
|------|-------|--------|
| MedFlow AI → **AI Hospital Navigation Assistant** | `dictionaries.ts` (5 locales), `layout.tsx`, `brevo.ts`, `prompts.ts`, `superadmin-home.tsx`, `roles.ts` | ✅ |

## Patient features
| Feature | UI | Table(s) | Persisted? | Status |
|---------|----|----------|-----------|--------|
| Family members add/manage | `/dashboard/family` | `family_groups`, `family_members`, `family_invitations`, `family_access_log` | ✅ (mig 19) | 🟡 |
| "Add family if age>30 / has child" prompt | helper | `public.should_offer_family()` | ✅ (mig 19) | 🟡 |
| Book appointment + "for whom" | `/dashboard/appointments` | `appointments` (`family_member_id`,`booked_for_self`,`subject_relationship`) | ✅ (mig 06+21) | 🟡 |
| Upcoming + past history | appointments page | `appointments` | ✅ | 🟡 |
| Appointment reminder | appointments page + notification | `notifications` | ✅ (mig 13) | 🟡 |
| Notifications (bell + list) | sidebar + `/dashboard/notifications` | `notifications` (+enum vals mig 22) | ✅ | 🟡 |
| Confirmation email on booking | `/api/email` (Brevo) | — (transactional) | n/a | ✅ wired (needs env) |
| Find Labs by name/test + address | `/dashboard/labs` | `labs` (`address`,`phone`,`tests` mig 22) | ✅ | 🟡 |
| Report explainer → questions to ask doctor | `/api/ai/report` | `report_analyses.questions_for_doctor` | ✅ (mig 21) | ✅ persisted on analysis |
| Diet plan avoids allergies | `/dashboard/diet-plan` + `/api/ai/diet` | `diet_plans.allergies` | ✅ (mig 21) | ✅ |
| Records stored (rx / labs / meds) | patient-store + timeline | `prescriptions`, `lab_results`, `documents`, `timeline_events` | ✅ (mig 08/07/09) | 🟡 |

## Doctor features
| Feature | UI | Table(s) | Persisted? | Status |
|---------|----|----------|-----------|--------|
| Live availability toggle | doctor home header | `doctors.is_available` | ✅ (mig 22) | 🟡 |
| Schedule (today + status workflow) | `/dashboard/appointments` (role-aware) | `appointments`, `queue_tokens` | ✅ | 🟡 |
| Patient chart: allergies | patients page | `allergies` | ✅ (mig 05) | 🟡 |
| Patient chart: vitals | patients page | `vitals` | ✅ (mig 05) | 🟡 |
| Patient chart: medications | patients page | `prescriptions`, `prescription_items` | ✅ (mig 08) | 🟡 |
| Patient chart: lab/imaging results | patients page | `lab_results`, `radiology_studies` | ✅ (mig 07) | 🟡 |
| Order a lab test | patients page | `lab_orders` | ✅ (mig 07) | 🟡 |
| Write prescription | patients page | `prescriptions`, `prescription_items` | ✅ | 🟡 |
| Consultation notes | patients page | `consultation_notes` | ✅ (mig 22) | 🟡 |
| Visit history | patients page | `appointments`, `timeline_events` | ✅ | 🟡 |
| AI pre-visit summary | patients page | `/api/ai/chat` | n/a | ✅ |

## Lab / Navigation
| Feature | UI | Table(s) | Persisted? | Status |
|---------|----|----------|-----------|--------|
| Lab → send report to patient | (pending UI) | `report_deliveries`, `lab_orders.released_to_patient_at` | ✅ (mig 21) | ⬜ UI |
| Indoor nav graph + amenities | (pending UI) | `nav_nodes`, `nav_edges`, `hospital_amenities` | ✅ (mig 20) | ⬜ UI |
| Wayfinding sessions / AI queries | (pending UI) | `navigation_sessions`, `navigation_steps`, `nav_assistant_queries` | ✅ (mig 20) | ⬜ UI |
| Journey-aware routing | (pending UI) | `patient_journeys`, `journey_stops`, `journey_templates` | ✅ (mig 20) | ⬜ UI |

## Schema gaps closed this cycle (migration 22)
- `doctors.is_available` — live availability toggle had no column.
- `labs.address / phone / tests[]` — lab directory had no address fields.
- `notification_type` enum — added `reminder`, `prescription`.
- `consultation_notes` table — doctor notes had no home.

## Remaining to reach full persistence
1. Wire `hospital-store` + `patient-store` actions to Supabase (replace localStorage). All shapes already mirror the tables.
2. Build UI for: lab "send report", indoor navigation, journey routing.
3. Fire `report_ready` / `medicine_reminder` emails (templates exist in `brevo.ts`).
