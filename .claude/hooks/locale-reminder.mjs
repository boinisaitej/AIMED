#!/usr/bin/env node
/**
 * PostToolUse hook (Write|Edit). When a user-facing UI file is edited, remind
 * the agent to keep the 5 locale dictionaries in sync. Non-blocking (exit 0).
 */
import { readFileSync } from "node:fs";

let payload = {};
try {
  payload = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}

const filePath = String(payload.tool_input?.file_path ?? "").replace(/\\/g, "/");

const isUiFile =
  /src\/(app|components)\/.*\.(tsx)$/.test(filePath) &&
  !filePath.includes("/i18n/");

if (isUiFile) {
  // Surface a gentle context note back to the model.
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext:
          "Reminder: if you added user-facing text, add the keys to src/lib/i18n/dictionaries.ts for ALL locales (en, te, hi, ta, kn) and use useI18n().t — do not hardcode English.",
      },
    })
  );
}

process.exit(0);
