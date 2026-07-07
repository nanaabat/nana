#!/usr/bin/env node
/**
 * Decrypt codes.enc.json using the local .vault-key.
 *
 * Usage:
 *   node scripts/decrypt-beta-invite-codes.mjs
 *   node scripts/decrypt-beta-invite-codes.mjs --out secrets/beta-invites
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const outDir = path.join(ROOT, "secrets", "beta-invites");
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--out" && argv[i + 1]) return path.resolve(argv[++i]);
  }
  return outDir;
}

function decryptPayload(key, envelope) {
  const iv = Buffer.from(envelope.iv, "base64");
  const tag = Buffer.from(envelope.tag, "base64");
  const data = Buffer.from(envelope.data, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(data), decipher.final()]);
  return JSON.parse(plaintext.toString("utf8"));
}

function main() {
  const outDir = parseArgs(process.argv);
  const keyPath = path.join(outDir, ".vault-key");
  const encPath = path.join(outDir, "codes.enc.json");

  if (!fs.existsSync(keyPath) || !fs.existsSync(encPath)) {
    console.error("Missing .vault-key or codes.enc.json — run generate-beta-invite-codes.mjs first");
    process.exit(1);
  }

  const key = fs.readFileSync(keyPath);
  const envelope = JSON.parse(fs.readFileSync(encPath, "utf8"));
  const payload = decryptPayload(key, envelope);

  console.log(JSON.stringify({ generatedAt: payload.generatedAt, cohort: payload.cohort, count: payload.count }, null, 2));
  console.log(`First code: ${payload.codes[0]?.code ?? "(none)"}`);
}

main();
