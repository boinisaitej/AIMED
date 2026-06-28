-- ============================================================================
-- 10_billing_insurance.sql
-- Modules 14 (Billing), 15 (Insurance), 13 (Registration).
-- ============================================================================

create table if not exists bills (
  id            uuid primary key default gen_random_uuid(),
  hospital_id   uuid not null references hospitals(id) on delete cascade,
  patient_id    uuid not null references patients(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  bill_number   text,
  status        bill_status default 'pending',
  subtotal      numeric(12,2) default 0,
  gst_amount    numeric(12,2) default 0,
  discount      numeric(12,2) default 0,
  insurance_covered numeric(12,2) default 0,
  total         numeric(12,2) default 0,
  amount_paid   numeric(12,2) default 0,
  amount_due    numeric(12,2) default 0,
  insurance_status insurance_status default 'not_applicable',
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);
create index if not exists idx_bills_patient on bills(patient_id);

create table if not exists bill_items (
  id          uuid primary key default gen_random_uuid(),
  bill_id     uuid not null references bills(id) on delete cascade,
  category    text not null,        -- consultation, lab, medicine, radiology, room
  description text,
  quantity    int default 1,
  unit_price  numeric(12,2) default 0,
  gst_percent numeric(5,2) default 0,
  amount      numeric(12,2) default 0
);

create table if not exists payments (
  id          uuid primary key default gen_random_uuid(),
  bill_id     uuid not null references bills(id) on delete cascade,
  amount      numeric(12,2) not null,
  method      text,                 -- cash, card, upi, insurance
  reference   text,
  paid_at     timestamptz default now()
);

-- Insurance claims (Module 15)
create table if not exists insurance_claims (
  id              uuid primary key default gen_random_uuid(),
  hospital_id     uuid not null references hospitals(id) on delete cascade,
  patient_id      uuid not null references patients(id) on delete cascade,
  bill_id         uuid references bills(id) on delete set null,
  insurance_id    uuid references patient_insurance(id) on delete set null,
  status          insurance_status default 'pending',
  claimed_amount  numeric(12,2),
  approved_amount numeric(12,2),
  documents_needed jsonb default '[]'::jsonb,
  cashless        boolean default false,
  notes           text,
  created_at      timestamptz default now()
);
