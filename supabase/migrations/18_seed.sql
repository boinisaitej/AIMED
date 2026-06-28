-- ============================================================================
-- 18_seed.sql
-- Demo data so the app is explorable immediately. Safe to re-run.
-- ============================================================================

-- Demo hospital
insert into hospitals (id, name, slug, city, state, phone, email,
  supported_locales, default_locale, emergency_numbers)
values (
  '11111111-1111-1111-1111-111111111111',
  'Apollo Corporate Hospital', 'apollo-hyd', 'Hyderabad', 'Telangana',
  '+91-40-1234-5678', 'info@apollo-hyd.example',
  array['en','te','hi','ta','kn']::supported_locale[], 'en',
  '[{"label":"Ambulance","number":"108"},{"label":"Emergency","number":"+91-40-9999-0000"}]'::jsonb
) on conflict (id) do nothing;

-- Branch + building + floor
insert into branches (id, hospital_id, name, code, city)
values ('22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111', 'Gachibowli Branch', 'GCH', 'Hyderabad')
on conflict (id) do nothing;

insert into buildings (id, hospital_id, branch_id, name, floors_count)
values ('33333333-3333-3333-3333-333333333333',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
  'Main Block', 5)
on conflict (id) do nothing;

insert into floors (id, hospital_id, building_id, level, name, layout)
values ('44444444-4444-4444-4444-444444444444',
  '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333',
  0, 'Ground Floor',
  '[{"type":"reception","x":1,"y":1,"label":"Reception A"},
    {"type":"billing","x":2,"y":1,"label":"Billing"},
    {"type":"pharmacy","x":3,"y":1,"label":"Pharmacy"},
    {"type":"lab","x":4,"y":1,"label":"Blood Lab"},
    {"type":"mri","x":5,"y":1,"label":"MRI"},
    {"type":"lift","x":3,"y":2,"label":"Lift A"},
    {"type":"emergency","x":1,"y":2,"label":"Emergency"}]'::jsonb)
on conflict (id) do nothing;

-- Departments
insert into departments (hospital_id, branch_id, name, icon) values
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','Cardiology','heart'),
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','Neurology','brain'),
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','General Medicine','stethoscope'),
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','Orthopedics','bone'),
  ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','Endocrinology','activity')
on conflict do nothing;

-- A doctor
insert into doctors (hospital_id, branch_id, full_name, specialization,
  qualifications, experience_years, languages, consultation_fee, emergency_available)
values ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',
  'Dr. Ananya Sharma', 'Cardiologist', 'MBBS, MD, DM (Cardiology)', 14,
  array['en','hi','te']::supported_locale[], 800, true)
on conflict do nothing;

-- Lab tests
insert into lab_tests (hospital_id, name, code, sample_type, requires_fasting, price,
  normal_tat_hours, preparation, reference_ranges) values
  ('11111111-1111-1111-1111-111111111111','Complete Blood Count','CBC','blood',false,300,6,
   'No special preparation','{"Hemoglobin":{"min":13,"max":17,"unit":"g/dL"}}'::jsonb),
  ('11111111-1111-1111-1111-111111111111','Lipid Profile','LIPID','blood',true,600,12,
   'Fast for 10-12 hours','{"LDL":{"min":0,"max":100,"unit":"mg/dL"}}'::jsonb),
  ('11111111-1111-1111-1111-111111111111','Vitamin D','VITD','blood',false,1200,24,
   'No special preparation','{"VitaminD":{"min":30,"max":100,"unit":"ng/mL"}}'::jsonb),
  ('11111111-1111-1111-1111-111111111111','HbA1c','HBA1C','blood',false,500,12,
   'No special preparation','{"HbA1c":{"min":4,"max":5.6,"unit":"%"}}'::jsonb)
on conflict do nothing;

-- Nutrient reference rows powering the diet engine.
insert into nutrient_reference (condition, nutrient, guidance, target_value, recommended_foods, avoid_foods) values
  ('diabetes','carbohydrate','Prefer complex carbs with low glycemic index; spread across meals','45-60% of calories, low-GI',
    array['oats','whole wheat roti','brown rice','legumes','vegetables'], array['sugar','white bread','sweets','sugary drinks']),
  ('diabetes','fiber','Increase soluble fiber to slow glucose absorption','25-30 g/day',
    array['oats','beans','apple','flaxseed'], array['refined flour']),
  ('hypertension','sodium','Restrict sodium to lower blood pressure','<1500-2000 mg/day',
    array['fresh vegetables','fruits','low-fat dairy'], array['pickles','papad','processed food','excess salt']),
  ('cholesterol','saturated_fat','Replace saturated with unsaturated fats','<7% of calories',
    array['olive oil','nuts','fish','oats'], array['fried food','red meat','butter','ghee']),
  ('anemia','iron','Increase iron intake with vitamin C for absorption','18 mg/day (women)',
    array['spinach','dates','jaggery','lentils','pomegranate'], array['tea with meals','coffee with meals']),
  ('vit_d_deficiency','vitamin_d','Sun exposure + dietary vitamin D','600-800 IU/day',
    array['fortified milk','egg yolk','mushrooms','fatty fish'], array[]::text[]),
  ('weight_loss','calorie','Moderate calorie deficit with high protein','-500 kcal/day deficit',
    array['vegetables','lean protein','salads'], array['sugary drinks','fried snacks','desserts'])
on conflict do nothing;
