# Spec 05 — Diet & Nutrition Coach

Turns a patient's **conditions** into a practical daily plan **with meal
timings**, grounded in a clinical nutrient reference table.

## Inputs
`conditions[]` (diabetes, hypertension, cholesterol, anemia, vit_d_deficiency,
obesity, thyroid, pcos…), `deficiencies[]`, age, gender, weight, height, goal.
BMI is computed server-side.

## Grounding
`POST /api/ai/diet` looks up `nutrient_reference` rows for the chosen conditions
and feeds the guidance into the prompt, so plans respect clinical targets
(e.g. diabetes → low-GI carbs + 25–30 g fiber; hypertension → <1500–2000 mg
sodium). Seed rows live in `18_seed.sql`.

## Output (stored in `diet_plans`)
- `daily_calories`, `macros {protein_g, carbs_g, fat_g}`, `water_goal_ml`, `sleep_hours`
- `meals[]` — each `{ meal, time:"HH:MM", items:[{food, quantity, calories,
  key_nutrients}], notes }` ← **timing is mandatory per meal**
- `exercise_plan[]`, `foods_to_prefer[]`, `foods_to_avoid[]`, `supplements[]`

## Localization
Plan is generated directly in the active locale (food names included). The UI
(`/dashboard/diet-plan`) can read the plan aloud via TTS.

## Extending the nutrient table
Insert rows into `nutrient_reference (condition, nutrient, guidance,
target_value, recommended_foods, avoid_foods, locale)`. No code change needed —
the diet route picks them up by `condition`.
