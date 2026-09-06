"use client";

import type { VaultSheetChronicleCard } from "@/lib/chronicle/vault-chronicle-depths";

type Props = {
  sheets: VaultSheetChronicleCard[];
  loading?: boolean;
  onOpenSheet: (sheetKey: string) => void;
};

/** Vault sheet chronicle: one cover card per sheet. */
export function VaultSheetChronicleGrid({ sheets, loading, onOpenSheet }: Props) {
  if (loading && sheets.length === 0) {
    return <p className="esi-vault-chronicle__hint">Loading sheets…</p>;
  }

  if (sheets.length === 0) {
    return (
      <div className="esi-vault-chronicle__empty">
        <p className="esi-vault-desk__empty-title">No sheets yet</p>
        <p className="esi-vault-desk__hint">
          Connect Dood, model on a sheet, then Seal. Sheets appear here as covers.
        </p>
      </div>
    );
  }

  return (
    <ul className="esi-vault-chronicle-sheets" aria-label="Sheets in this vault">
      {sheets.map((sheet) => (
        <li key={sheet.sheet_key}>
          <button
            type="button"
            className="esi-vault-chronicle-sheet"
            onClick={() => onOpenSheet(sheet.sheet_key)}
          >
            <span className="esi-vault-chronicle-sheet__cover">
              {sheet.cover_preview_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={sheet.cover_preview_url} alt="" />
              ) : (
                <span className="esi-vault-chronicle-sheet__placeholder">
                  .{sheet.ext || "3dm"}
                </span>
              )}
            </span>
            <span className="esi-vault-chronicle-sheet__meta">
              <span className="esi-vault-chronicle-sheet__name">{sheet.sheet_key}</span>
              <span className="esi-vault-chronicle-sheet__stats">
                {sheet.seal_count} Seal{sheet.seal_count === 1 ? "" : "s"}
                {" · "}
                {sheet.moment_count} moment{sheet.moment_count === 1 ? "" : "s"}
              </span>
              <span className="esi-vault-chronicle-sheet__tip">
                {sheet.cover_preview_url
                  ? sheet.main_tip_label
                    ? `Last Seal · ${sheet.main_tip_label}`
                    : "Last Seal face"
                  : "No Seal still yet"}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
