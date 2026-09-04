/**
 * Which Chronicle rows expose exact CAD download.
 * Seal/Save attach a blob to that History record. Ordinary moments do not inherit
 * the latest vault tip (that would download "now" as if it were an old Seal).
 * The latest row may still download the current tip.
 */
export function chronicleFrameExposesCadDownload(input: {
  hasPrimary: boolean;
  hasRecordTip: boolean;
  hasGos: boolean;
  isLatest: boolean;
  hasProjectTip: boolean;
}): boolean {
  if (input.hasPrimary || input.hasRecordTip || input.hasGos) return true;
  return Boolean(input.isLatest && input.hasProjectTip);
}
