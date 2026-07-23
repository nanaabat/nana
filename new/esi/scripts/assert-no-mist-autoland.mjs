/**
 * P0: Mist vault tip must never call LandService.ApplySpatial (Rhino freeze / wrong sheet).
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../../");
const mist = readFileSync(
  join(root, "ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/MistCollabService.cs"),
  "utf8",
);
const land = readFileSync(
  join(root, "ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/LandService.cs"),
  "utf8",
);
const save = readFileSync(
  join(root, "ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/SaveSyncService.cs"),
  "utf8",
);
const scope = readFileSync(
  join(root, "ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/EchoSheetScope.cs"),
  "utf8",
);

const failures = [];

const handleVaultTip = mist.slice(mist.indexOf("HandleVaultTip"));
const tipBody = handleVaultTip.slice(0, handleVaultTip.indexOf("TryEnterCanvasQuiet"));
if (/LandService\.ApplySpatial/.test(tipBody)) {
  failures.push("MistCollabService.HandleVaultTip must not call LandService.ApplySpatial.");
}
if (!/CommandCaptureDepth > 0/.test(land)) {
  failures.push("LandService must refuse Land while CommandCaptureDepth > 0.");
}
if (/ConnectService\.Connect\([\s\S]*quiet:\s*true/.test(save) && /VaultHome\.TryLoadNearDocument/.test(save)) {
  // Silent folder bind on Save is forbidden.
  const onSaved = save.slice(save.indexOf("OnDocumentSaved"));
  if (/projectIdOverride:\s*homeFromFolder\.VaultId/.test(onSaved)) {
    failures.push("SaveSyncService must not quiet-Connect to folder vault on Save.");
  }
}
if (/knownSheetIds\.Count <= 1/.test(scope)) {
  failures.push("EchoSheetScope must not use knownSheetIds.Count <= 1 (leaks other sheet history).");
}

if (failures.length) {
  console.error("assert-no-mist-autoland FAILED:");
  for (const f of failures) console.error(" -", f);
  process.exit(1);
}
console.log("assert-no-mist-autoland OK");
