/** Pull first after Fold: next Seal must ack the new main tip. */

export function derivePullRequired(input: {
  main_tip_id: string | null | undefined;
  acked_tip_id: string | null | undefined;
}): boolean {
  const main = String(input.main_tip_id || "").trim();
  if (!main) return false;
  const acked = String(input.acked_tip_id || "").trim();
  return acked !== main;
}

export function acknowledgePullClearsGate(input: {
  main_tip_id: string | null | undefined;
  acked_tip_id: string | null | undefined;
}): boolean {
  return !derivePullRequired(input);
}

export function pullFirstBanner(sheetKey: string, mainTipLabel: string | null): string {
  const tip = mainTipLabel || "main tip";
  return `Pull first · ${sheetKey} · ${tip}`;
}
