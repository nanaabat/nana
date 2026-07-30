/**
 * Fail if tip CAD / viewport upload is invoked from CaptureService EndCommand path.
 * Modeling zero-lag hard lock: tip only Seal / Save / Connect Idle.
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../../");
const capture = readFileSync(
  join(root, "ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/CaptureService.cs"),
  "utf8",
);
const tip = readFileSync(
  join(root, "ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/TipCadUploadService.cs"),
  "utf8",
);

const failures = [];

if (/UploadTipCadFireAndForget/.test(capture)) {
  failures.push("CaptureService must not call TipCadUploadService (EndCommand lag).");
}
if (/UploadViewportAsync|UploadForRecord/.test(capture) && /OnEndCommand/.test(capture)) {
  // Viewport from EndCommand is forbidden; Idle after flush is OK elsewhere.
  const endCmd = capture.slice(capture.indexOf("OnEndCommand"));
  if (/UploadForRecord|UploadViewportAsync|UploadTipCad/.test(endCmd.slice(0, 4000))) {
    failures.push("OnEndCommand body must not upload tip CAD or viewport.");
  }
}
if (!/StampVaultIdentity/.test(tip)) {
  failures.push("TipCadUploadService must stamp vault identity for dual-laptop Download.");
}

if (failures.length) {
  console.error("assert-modeling-zero-lag-tip FAILED:");
  for (const f of failures) console.error(" -", f);
  process.exit(1);
}
console.log("assert-modeling-zero-lag-tip OK");
