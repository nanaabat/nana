/**
 * Vault start paths (GitHub-shaped, CAD-native).
 * vault_id is identity. Folder name / title match is convenience only.
 */

const UNSAFE_DIR = /[<>:"|?*\u0000-\u001f]/g;

export function folderBasename(folderPath: string): string {
  const cleaned = String(folderPath || "").replace(/[\\/]+$/, "");
  const parts = cleaned.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || "";
}

/** Path B: create-from-folder default vault title = folder basename. */
export function vaultTitleFromFolder(folderPath: string): string {
  const base = folderBasename(folderPath).trim();
  return base || "Untitled vault";
}

/** Sanitize a vault title or slug into a clone directory name. */
export function vaultCloneDirName(input: {
  slug?: string | null;
  title?: string | null;
  vaultId?: string | null;
}): string {
  const slug = String(input.slug || "").trim();
  const title = String(input.title || "").trim();
  const raw = slug || title;
  const safe = raw
    .toLowerCase()
    .replace(UNSAFE_DIR, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  if (safe && safe !== "untitled-vault" && safe !== "untitled") return safe;
  const id = String(input.vaultId || "").replace(/-/g, "").slice(0, 8);
  return id ? `vault-${id}` : "vault";
}

export type GosFolderBind =
  | { ok: true; vault_id: string }
  | { ok: false; code: "GOS_FOREIGN_VAULT" | "GOS_EMPTY" | "GOS_DIR_NOT_EMPTY"; message: string };

/**
 * Path D: refuse binding a folder that already belongs to another vault.
 * Empty .gos or missing config is OK.
 */
export function assertFolderVaultBind(params: {
  folderVaultId?: string | null;
  targetVaultId: string;
}): GosFolderBind {
  const existing = String(params.folderVaultId || "").trim();
  const target = String(params.targetVaultId || "").trim();
  if (!target) {
    return { ok: false, code: "GOS_EMPTY", message: "target vault_id is required" };
  }
  if (!existing) return { ok: true, vault_id: target };
  if (existing === target) return { ok: true, vault_id: target };
  return {
    ok: false,
    code: "GOS_FOREIGN_VAULT",
    message: "This folder already belongs to another vault. Pick a different folder.",
  };
}

/** Path C: clone into a non-empty directory (GitHub refuses). */
export function assertCloneTargetEmpty(entryNames: string[]): GosFolderBind {
  const leftover = entryNames.filter((n) => n !== "." && n !== "..");
  if (leftover.length) {
    return {
      ok: false,
      code: "GOS_DIR_NOT_EMPTY",
      message: "Clone target is not empty. Use an empty folder or bind Path D.",
    };
  }
  return { ok: true, vault_id: "" };
}

/** Clone dirs for duplicate vault titles: studio, studio-2, studio-3. */
export function uniqueCloneDirName(wanted: string, existingDirs: string[]): string {
  const base = vaultCloneDirName({ slug: wanted, title: wanted });
  const taken = new Set(existingDirs.map((d) => d.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`.toLowerCase())) n += 1;
  return `${base}-${n}`;
}

/** Path A: unsaved Rhino canvas cannot be a sheet path. */
export function rhinoConnectRequiresSavedDocument(docPath: string | null | undefined): {
  ok: boolean;
  message?: string;
} {
  const p = String(docPath || "").trim();
  if (!p || /^untitled/i.test(p)) {
    return { ok: false, message: "Save the .3dm before Connect (dc). An unsaved canvas is not a sheet." };
  }
  return { ok: true };
}

/** Rhino file outside the linked GOS folder: sheet still binds; folder does not see it. */
export function rhinoFileInsideLinkedFolder(filePath: string, folderPath: string): boolean {
  const norm = (p: string) =>
    String(p || "")
      .replace(/[\\/]+$/, "")
      .replace(/\\/g, "/")
      .toLowerCase();
  const file = norm(filePath);
  const folder = norm(folderPath);
  if (!file || !folder) return false;
  return file === folder || file.startsWith(`${folder}/`);
}

export function rhinoOutsideFolderCopy(): string {
  return "This .3dm is outside the linked folder. The sheet still binds. GOS will not see it until the file is in the tree or you bind the parent.";
}

export function startPathCopy(kind: "rhino" | "folder" | "clone" | "bind"): string {
  switch (kind) {
    case "rhino":
      return "Vault created from Rhino. Bind a parent folder later so other CAD sheets can live beside the model.";
    case "folder":
      return "Vault created from this folder. Default title matches the folder name.";
    case "clone":
      return "Working tree cloned into a folder named after the vault. Pull main tip sheets into it.";
    case "bind":
      return "This folder is bound to an existing vault. Untracked files can Seal as new sheets.";
  }
}
