"use client";

import { useEffect, useState } from "react";

export type CadSheetChoice = {
  mode: "existing" | "upload";
  sheetKey: string;
  file: File | null;
};

type SheetRow = { filename: string; sheet_key?: string };

type Props = {
  vaultId: string | null;
  isNewVault: boolean;
  disabled?: boolean;
  value: CadSheetChoice;
  onChange: (next: CadSheetChoice) => void;
};

export function Ii1CadSheetPanel({ vaultId, isNewVault, disabled = false, value, onChange }: Props) {
  const [sheets, setSheets] = useState<SheetRow[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!vaultId || isNewVault) {
      setSheets([]);
      return;
    }
    let cancelled = false;
    setBusy(true);
    void (async () => {
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(vaultId)}/vault-package`, {
          credentials: "include",
        });
        const data = (await res.json().catch(() => ({}))) as { sheets?: unknown };
        if (cancelled) return;
        const list = Array.isArray(data.sheets)
          ? data.sheets
              .map((row) => {
                if (!row || typeof row !== "object") return null;
                const filename =
                  "filename" in row ? String((row as { filename?: unknown }).filename || "").trim() : "";
                const sheet_key =
                  "sheet_key" in row ? String((row as { sheet_key?: unknown }).sheet_key || filename) : filename;
                return filename ? { filename, sheet_key } : null;
              })
              .filter((row): row is SheetRow => Boolean(row))
          : [];
        setSheets(list);
        if (list[0] && value.mode === "existing" && !value.sheetKey) {
          onChange({ mode: "existing", sheetKey: list[0].sheet_key || list[0].filename, file: null });
        }
      } catch {
        if (!cancelled) setSheets([]);
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vaultId, isNewVault]);

  const showExisting = !isNewVault && sheets.length > 0 && value.mode === "existing";

  return (
    <div className="ii1-create__sheet">
      <p className="ii1-create__hint">
        {isNewVault
          ? "Upload a sheet (.3dm). It binds to this post. Fork copies the vault, this sheet, and the process."
          : "Pick a sheet already on this vault, or upload a new one. Fork still copies the whole vault."}
      </p>
      {!isNewVault && sheets.length > 0 ? (
        <div className="ii1-collab-invite__modes">
          <button
            type="button"
            className={`ii1-create__chip${value.mode === "existing" ? " is-active" : ""}`}
            onClick={() =>
              onChange({
                mode: "existing",
                sheetKey: sheets[0]?.sheet_key || sheets[0]?.filename || "",
                file: null,
              })
            }
            disabled={disabled}
          >
            Existing sheet
          </button>
          <button
            type="button"
            className={`ii1-create__chip${value.mode === "upload" ? " is-active" : ""}`}
            onClick={() => onChange({ mode: "upload", sheetKey: "", file: value.file })}
            disabled={disabled}
          >
            New sheet
          </button>
        </div>
      ) : null}
      {showExisting ? (
        <label className="ii1-create__field">
          <span>Sheet</span>
          <select
            className="ii1-collab-invite__input"
            value={value.sheetKey}
            onChange={(e) => onChange({ mode: "existing", sheetKey: e.target.value, file: null })}
            disabled={disabled || busy}
          >
            {sheets.map((sheet) => (
              <option key={sheet.sheet_key || sheet.filename} value={sheet.sheet_key || sheet.filename}>
                {sheet.filename}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label className="ii1-create__field">
          <span>Upload .3dm</span>
          <input
            className="ii1-collab-invite__input"
            type="file"
            accept=".3dm,application/octet-stream"
            disabled={disabled}
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              onChange({ mode: "upload", sheetKey: file?.name ?? "", file });
            }}
          />
          {value.file ? <em className="ii1-create__hint">{value.file.name}</em> : null}
        </label>
      )}
    </div>
  );
}
