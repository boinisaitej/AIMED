---
description: Ensure all 5 locale dictionaries are key-complete and well translated.
---

Use the `i18n-translator` agent to audit `src/lib/i18n/dictionaries.ts`.

1. Treat the `en` object as the source of truth for the `Dict` shape.
2. For each locale (te, hi, ta, kn), report any **missing** or **extra** keys.
3. Add any missing keys with natural healthcare-appropriate translations in the
   correct native script; keep clinical abbreviations (CBC, MRI, HbA1c) as-is.
4. Confirm key parity across all five locales when done, and that the file still
   type-checks (every locale satisfies `Dict`).
