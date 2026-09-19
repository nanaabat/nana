#!/usr/bin/env node
/**
 * Static guardrail: Chronicle must keep fallbacks when optional states.* columns
 * are missing on prod (Vercel deploys code without running SQL).
 *
 * Fails CI/local if listStatesForProject / getStateById lose ooo_version fallbacks,
 * or if lean listStudioChronicleForUser loses focus-only enrichment.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const statesPath = join(root, "lib/db/states.ts");
const source = readFileSync(statesPath, "utf8");

const checks = [
  {
    name: "listStudioChronicleForUser is lean (skips bulk state signing)",
    test: () =>
      source.includes("listStudioChronicleForUser") &&
      source.includes("focusProjectId") &&
      source.includes("states: []") &&
      source.includes("countOooEventsByProjectIds") &&
      source.includes("enrichFramesWithCadDownload"),
  },
  {
    name: "listStudioChronicleForUser only enriches focus vault timeline",
    test: () =>
      source.includes("resolveStudioChronicleFocusProjectId") &&
      /isFocus\s*\?\s*focusFrames/.test(source),
  },
  {
    name: "listStatesForProject falls back when ooo_version missing",
    test: () =>
      source.includes("listStatesForProject") &&
      source.includes('missingSchemaColumn(errorMessage, "ooo_version")'),
  },
  {
    name: "getStateById falls back when ooo_version missing",
    test: () =>
      source.includes("getStateById") &&
      /missingSchemaColumn\(errorMessage,\s*"ooo_version"\)/.test(source),
  },
  {
    name: "uses shared schema-compat helper",
    test: () =>
      (source.includes('from "@/lib/db/schema-compat"') ||
        source.includes("from '@/lib/db/schema-compat'")) &&
      source.includes("missingSchemaColumn") &&
      !/const missingSchemaColumn\s*=/.test(source) &&
      !/function missingSchemaColumn\s*\(/.test(source) &&
      !/const missingColOnInsert\s*=/.test(source),
  },
];

let failed = 0;
for (const c of checks) {
  const ok = c.test();
  process.stdout.write(`${ok ? "ok" : "FAIL"}  ${c.name}\n`);
  if (!ok) failed += 1;
}

if (failed > 0) {
  process.stderr.write(
    `\n[assert-chronicle-schema-fallbacks] ${failed} check(s) failed.\n` +
      `Do not remove ooo_version / branch_name fallbacks - prod may lag migrations.\n` +
      `Keep lean focus-only studio chronicle (no bulk state signing).\n` +
      `See docs/supabase-migrations-before-release.md\n`,
  );
  process.exit(1);
}

process.stdout.write("[assert-chronicle-schema-fallbacks] All Chronicle schema fallbacks present.\n");
process.exit(0);
