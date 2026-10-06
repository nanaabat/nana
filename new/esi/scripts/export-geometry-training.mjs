/**
 * Write a JSONL manifest of shape samples that are allowed to train.
 * One company never lands in another company's file.
 *
 * Usage: node scripts/export-geometry-training.mjs samples.json out-dir
 * samples.json is an array of { enterpriseId, userId, personAllows, orgAllows, onOrgSeat, ingestEnabled, path }
 */

import fs from "node:fs";
import path from "node:path";

const input = process.argv[2];
const outDir = process.argv[3] || "geometry-training-export";
if (!input) {
  console.error("Pass a samples JSON file.");
  process.exit(1);
}

const rows = JSON.parse(fs.readFileSync(input, "utf8"));
fs.mkdirSync(outDir, { recursive: true });
const files = new Map();

for (const row of rows) {
  if (!row.personAllows) continue;
  if (row.onOrgSeat && !row.orgAllows) continue;
  if (!row.ingestEnabled) continue;
  const scope = row.enterpriseId || "personal";
  const file = path.join(outDir, `${scope}.jsonl`);
  const line = JSON.stringify({ userId: row.userId, path: row.path, enterpriseId: row.enterpriseId || null });
  files.set(file, `${files.get(file) || ""}${line}\n`);
}

for (const [file, body] of files) fs.writeFileSync(file, body);
console.log(`Wrote ${files.size} scope file(s) to ${outDir}`);
