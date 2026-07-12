import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";

/** Public slot payload — never includes host email addresses. */
export type PublicSlotView = {
  startsAt: string;
  endsAt: string;
  hostName: string;
};

export function toPublicSlotView(slot: {
  startsAt: string;
  endsAt: string;
  hostEmail?: string;
  hostName?: string;
}): PublicSlotView {
  return {
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    hostName:
      slot.hostName?.trim() ||
      (slot.hostEmail ? hostDisplayName(slot.hostEmail) : "Esi Team"),
  };
}

export function toPublicSlots(
  slots: Array<{
    startsAt: string;
    endsAt: string;
    hostEmail?: string;
    hostName?: string;
  }>,
): PublicSlotView[] {
  return slots.map(toPublicSlotView);
}
