/**
 * Mapping: how a sheet looks, without duplicating the project as 100 files.
 * One CAD sheet. Stills / PDF / Seal viewport are how teammates see inside.
 */

export type SheetLookKind = "seal_viewport" | "still" | "document" | "none";

export type SheetMapping = {
  sheet_key: string;
  look_kind: SheetLookKind;
  look_sheet: string | null;
  look_label: string;
  started_from: string | null;
};

const STILL = new Set(["png", "jpg", "jpeg", "webp", "tif", "tiff", "gif"]);
const MODEL = new Set(["3dm", "rvt", "skp"]);
const DRAW = new Set(["ai", "svg"]);
const LAYOUT = new Set(["indd"]);

export const SHEET_SYNC_COPY =
  "One sheet. A new Seal updates this file for everyone on Pull. We do not keep 100 copies of the project.";

export const FOLD_IS_VERSION_COPY =
  "Fold to main makes that Seal the version. Teammates Land or Pull the same sheet, not a new file.";

export const COMPARE_LOOKING_COPY =
  "Looking Diff (Compare Looking): main tip vs this Seal as stills. Land only when you mean to. Same need forums call visual CAD diff.";

export function sheetStem(name: string): string {
  const n = String(name || "")
    .replace(/\\/g, "/")
    .split("/")
    .pop() || "";
  const i = n.lastIndexOf(".");
  return (i > 0 ? n.slice(0, i) : n).trim().toLowerCase();
}

export function extOfSheet(name: string): string {
  const n = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\\/g, "/");
  const base = n.split("/").pop() || n;
  const i = base.lastIndexOf(".");
  return i >= 0 ? base.slice(i + 1) : "";
}

function findSameStem(allKeys: string[], sheetKey: string, pred: (ext: string) => boolean): string | null {
  const stem = sheetStem(sheetKey);
  return (
    allKeys.find((k) => k !== sheetKey && sheetStem(k) === stem && pred(extOfSheet(k))) || null
  );
}

export function mapSheetLooks(sheetKey: string, allKeys: string[]): SheetMapping {
  const key = String(sheetKey || "").trim();
  const keys = allKeys.map((k) => String(k || "").trim()).filter(Boolean);
  const ext = extOfSheet(key);
  const still = findSameStem(keys, key, (e) => STILL.has(e));
  const pdf = findSameStem(keys, key, (e) => e === "pdf");
  const model = findSameStem(keys, key, (e) => MODEL.has(e));
  const draw = findSameStem(keys, key, (e) => DRAW.has(e));

  if (MODEL.has(ext)) {
    return {
      sheet_key: key,
      look_kind: still ? "still" : "seal_viewport",
      look_sheet: still,
      look_label: still
        ? `Rhino sheet. Looks like ${still}. Echo Seal viewport is the live look in the plugin.`
        : "Rhino sheet. Look inside via the Seal viewport in Echo. Teammates Pull this same sheet.",
      started_from: null,
    };
  }

  if (DRAW.has(ext)) {
    const look = still || pdf;
    return {
      sheet_key: key,
      look_kind: still ? "still" : pdf ? "document" : "none",
      look_sheet: look,
      look_label: look
        ? `Illustrator produces ${look} for looking.${model ? ` Started from ${model}.` : ""}`
        : "Illustrator sheet. Add a same-name JPEG or PNG to look inside without opening AI.",
      started_from: model,
    };
  }

  if (LAYOUT.has(ext)) {
    const look = pdf || still;
    return {
      sheet_key: key,
      look_kind: pdf ? "document" : still ? "still" : "none",
      look_sheet: look,
      look_label: look
        ? `InDesign looks like ${look}.${model ? ` Started from ${model}.` : ""}`
        : "InDesign sheet. Add a same-name PDF to show what the pack looks like inside.",
      started_from: model,
    };
  }

  if (ext === "pdf") {
    return {
      sheet_key: key,
      look_kind: "document",
      look_sheet: key,
      look_label: `PDF look for ${sheetStem(key)}.${model || draw ? ` Comes from ${model || draw}.` : ""}`,
      started_from: model || draw,
    };
  }

  if (STILL.has(ext)) {
    return {
      sheet_key: key,
      look_kind: "still",
      look_sheet: key,
      look_label: `Still of ${sheetStem(key)}. Teammates see this without a plugin.${draw || model ? ` Comes from ${draw || model}.` : ""}`,
      started_from: draw || model,
    };
  }

  return {
    sheet_key: key,
    look_kind: "none",
    look_sheet: still || pdf,
    look_label: "Open this sheet in its host. Mapping adds a still or PDF when you save one with the same name.",
    started_from: model,
  };
}

export function mappingLine(m: SheetMapping): string {
  const parts = [m.look_label];
  if (m.started_from && !m.look_label.includes(m.started_from)) {
    parts.push(`Started from ${m.started_from}.`);
  }
  return parts.join(" ").trim();
}
