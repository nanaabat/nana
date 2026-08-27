/**
 * Which T lane a process cell fill should write.
 * Lane collaborators are locked to their assigned seat; owners always fill the tapped cell.
 * (Using assignedLane for owners falsely remapped empty T2/T3 taps onto T1 and surfaced
 * "That cell is already filled.")
 */
export function processFillTypeIndex(opts: {
  fillTargetType: number;
  assignedLane?: number | null;
  isOwner: boolean;
  laneTriptych: boolean;
}): number {
  const tapped = Math.max(0, Math.floor(Number(opts.fillTargetType) || 0));
  if (
    opts.laneTriptych &&
    !opts.isOwner &&
    opts.assignedLane != null &&
    Number.isFinite(Number(opts.assignedLane))
  ) {
    return Math.max(0, Math.min(2, Math.floor(Number(opts.assignedLane))));
  }
  return tapped;
}

/** True when a lane seat already has an active person (not left). */
export function isLaneSeatTaken(
  assignments: Array<{ typeIndex: number; status?: string | null; userId?: string }>,
  typeIndex: number,
): boolean {
  const target = Math.max(0, Math.floor(Number(typeIndex) || 0));
  return assignments.some((a) => {
    if (Math.floor(Number(a.typeIndex) || 0) !== target) return false;
    if (a.status === "left") return false;
    return Boolean(a.userId);
  });
}
