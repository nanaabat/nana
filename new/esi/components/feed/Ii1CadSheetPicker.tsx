"use client";

import { useEffect, useRef, useState } from "react";
import { ii1SheetKeyFromFilename } from "@/lib/ii1/cad-sheet-key";
import { uploadIi1CadSheet } from "@/lib/media/ii1-cad-sheet-upload";

export type Ii1CadSheetDraft = {
  projectId: string;
  vaultTitle: string;
  sheetKey: string;
  createdVault: boolean;
};

type VaultRow = { id: string; title: string };
type SheetRow = { sheetKey: string; filename: string };

type Props = {
  open: boolean;
  mode: "pick" | "new" | null;
  vaults: VaultRow[];
  initialProjectId?: string;
  disabled?: boolean;
  onClose: () => void;
  onBound: (draft: Ii1CadSheetDraft) => void;
};

export function Ii1CadSheetPicker({
  open,
  mode,
  vaults,
  initialProjectId,
  disabled,
  onClose,
  onBound,
}: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [projectId, setProjectId] = useState(initialProjectId || vaults[0]?.id || "");
  const [title, setTitle] = useState("");
  const [sheets, setSheets] = useState<SheetRow[]>([]);
  const [sheetKey, setSheetKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMsg(null);
    setBusy(false);
    setTitle("");
    setSheetKey("");
    setSheets([]);
    setProjectId(initialProjectId || vaults[0]?.id || "");
  }, [open, mode, initialProjectId, vaults]);

  useEffect(() => {
    if (!open || mode !== "pick" || !projectId) {
      setSheets([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/ii1/cad-attach?projectId=${encodeURIComponent(projectId)}`,
          { credentials: "include" },
        );
        const data = (await res.json().catch(() => ({}))) as { sheets?: unknown };
        if (cancelled) return;
        const next = Array.isArray(data.sheets)
          ? data.sheets
              .map((row) => {
                if (!row || typeof row !== "object") return null;
                const key = "sheetKey" in row ? String(row.sheetKey || "").trim() : "";
                const filename = "filename" in row ? String(row.filename || key) : key;
                return key ? { sheetKey: key, filename } : null;
              })
              .filter((row): row is SheetRow => Boolean(row))
          : [];
        setSheets(next);
        setSheetKey((prev) => prev || next[0]?.sheetKey || "");
      } catch {
        if (!cancelled) setSheets([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, mode, projectId]);

  if (!open || !mode) return null;

  async function confirmExisting(nextSheetKey: string) {
    if (!projectId) {
      setMsg("Pick a vault.");
      return;
    }
    const vault = vaults.find((row) => row.id === projectId);
    onBound({
      projectId,
      vaultTitle: vault?.title || "Vault",
      sheetKey: nextSheetKey,
      createdVault: false,
    });
    onClose();
  }

  async function createVaultAndMaybeUpload(file: File | null) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ii1/cad-attach", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_vault",
          title: title.trim() || (file ? ii1SheetKeyFromFilename(file.name) : "II.I process"),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        projectId?: unknown;
        error?: unknown;
        message?: unknown;
      };
      if (!res.ok) {
        throw new Error(
          (typeof data.message === "string" && data.message) ||
            (typeof data.error === "string" && data.error) ||
            "Could not create vault",
        );
      }
      const createdId = String(data.projectId || "").trim();
      if (!createdId) throw new Error("Could not create vault");
      let nextSheet = file ? ii1SheetKeyFromFilename(file.name) : "";
      if (file) {
        setMsg("Uploading sheet…");
        const uploaded = await uploadIi1CadSheet({ projectId: createdId, file });
        nextSheet = uploaded.sheetKey;
      }
      onBound({
        projectId: createdId,
        vaultTitle: title.trim() || nextSheet || "New vault",
        sheetKey: nextSheet,
        createdVault: true,
      });
      onClose();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not attach CAD");
    } finally {
      setBusy(false);
    }
  }

  async function uploadNewSheetOnExisting(file: File) {
    if (!projectId) {
      setMsg("Pick a vault.");
      return;
    }
    setBusy(true);
    setMsg("Uploading sheet…");
    try {
      const uploaded = await uploadIi1CadSheet({ projectId, file });
      await confirmExisting(uploaded.sheetKey);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not upload sheet");
    } finally {
      setBusy(false);
    }
  }

  function onFile(list: FileList | null) {
    const file = list?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (mode === "new") void createVaultAndMaybeUpload(file);
    else void uploadNewSheetOnExisting(file);
  }

  return (
    <div className="ii1-post-sheet" role="dialog" aria-modal="true" aria-label="CAD sheet">
      <button type="button" className="ii1-post-sheet__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-post-sheet__panel ii1-invite-sheet ii1-cad-sheet">
        <header className="ii1-post-sheet__top">
          <p className="ii1-invite-sheet__title">
            {mode === "new" ? "New vault · new sheet" : "Existing vault · sheet"}
          </p>
          <button type="button" className="ii1-post-sheet__close" onClick={onClose} disabled={busy}>
            Close
          </button>
        </header>
        <p className="ii1-invite-sheet__lede">
          A sheet is one CAD file on the vault. Photos stay on the filmstrip. Fork copies the vault
          and this sheet with the post. This does not Land geometry.
        </p>

        {mode === "pick" ? (
          <label className="ii1-create__field">
            <span>Vault</span>
            <select
              className="ii1-collab-invite__input"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setSheetKey("");
              }}
              disabled={busy || disabled || vaults.length === 0}
            >
              {vaults.map((vault) => (
                <option key={vault.id} value={vault.id}>
                  {vault.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="ii1-create__field">
            <span>Vault name (optional)</span>
            <input
              className="ii1-collab-invite__input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Named after the post if blank"
              disabled={busy || disabled}
            />
          </label>
        )}

        {mode === "pick" ? (
          sheets.length > 0 ? (
            <label className="ii1-create__field">
              <span>Existing sheet</span>
              <select
                className="ii1-collab-invite__input"
                value={sheetKey}
                onChange={(e) => setSheetKey(e.target.value)}
                disabled={busy || disabled}
              >
                {sheets.map((sheet) => (
                  <option key={sheet.sheetKey} value={sheet.sheetKey}>
                    {sheet.filename}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="ii1-create__hint">No sheets on this vault yet. Upload a new sheet.</p>
          )
        ) : null}

        <input
          ref={fileRef}
          type="file"
          accept=".3dm,.dwg,.dxf,.rvt,.ai"
          className="ii1-create__file"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => onFile(e.target.files)}
        />

        {msg ? <p className="ii1-profile__error">{msg}</p> : null}

        <div className="ii1-invite-sheet__actions ii1-cad-sheet__actions">
          {mode === "pick" && sheetKey ? (
            <button
              type="button"
              className="ii1-create__publish"
              disabled={busy || disabled}
              onClick={() => void confirmExisting(sheetKey)}
            >
              Use this sheet
            </button>
          ) : null}
          <button
            type="button"
            className="ii1-create__publish"
            disabled={busy || disabled || (mode === "pick" && !projectId)}
            onClick={() => fileRef.current?.click()}
          >
            {busy ? "Working…" : "Upload new sheet"}
          </button>
          {mode === "new" ? (
            <button
              type="button"
              className="ii1-create__cancel"
              disabled={busy || disabled}
              onClick={() => void createVaultAndMaybeUpload(null)}
            >
              Vault only, Seal later
            </button>
          ) : (
            <button type="button" className="ii1-create__cancel" disabled={busy} onClick={onClose}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
