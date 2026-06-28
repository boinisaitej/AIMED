#!/usr/bin/env node
/**
 * PreToolUse hook (Write|Edit). Blocks accidental edits that would write secrets
 * into committed files, and blocks overwriting real env files.
 *
 * Reads the hook payload from stdin. Exit code 2 = block (reason on stderr).
 */
import { readFileSync } from "node:fs";

let raw = "";
try {
  raw = readFileSync(0, "utf8");
} catch {
  process.exit(0);
}

let payload = {};
try {
  payload = JSON.parse(raw || "{}");
} catch {
  process.exit(0);
}

const input = payload.tool_input ?? {};
const filePath = String(input.file_path ?? "").replace(/\\/g, "/");
const content = String(input.content ?? input.new_string ?? "");

// 1. Never let real secret env files be overwritten by the agent.
//    `.env.example` is fine (it's a template).
if (/\/\.env(\.local|\.production)?$/.test(filePath)) {
  console.error(
    `Blocked: ${filePath} holds live secrets. Edit it manually, or update .env.example instead.`
  );
  process.exit(2);
}

// 2. Catch obvious secret leakage into source files.
const secretPatterns = [
  /AIza[0-9A-Za-z_\-]{30,}/, // Google API key
  /sb_secret_[0-9A-Za-z]+/, // Supabase secret
  /service_role.*ey[A-Za-z0-9._-]{20,}/, // service-role JWT
  /xkeysib-[0-9a-f]{40,}/, // Brevo API key
];
const looksLikeSource = /\.(ts|tsx|js|jsx|mjs|sql|md|json)$/.test(filePath) &&
  !/\.env/.test(filePath);
if (looksLikeSource) {
  for (const re of secretPatterns) {
    if (re.test(content)) {
      console.error(
        `Blocked: a hard-coded secret was detected in ${filePath}. Use process.env / .env.local instead.`
      );
      process.exit(2);
    }
  }
}

process.exit(0);
