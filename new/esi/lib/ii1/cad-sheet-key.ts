/** Sheet name = CAD filename. Vault holds many sheets; Fork copies the vault. */
export function ii1SheetKeyFromFilename(name: string): string {
  const base =
    String(name || "")
      .replace(/\\/g, "/")
      .split("/")
      .pop()
      ?.trim() || "sheet.3dm";
  return base.slice(0, 180) || "sheet.3dm";
}
