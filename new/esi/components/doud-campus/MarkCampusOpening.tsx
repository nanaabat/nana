"use client";

import { useEffect } from "react";
import { markDoudCampusOpening } from "@/lib/doud-campus/mark-opening";

/** Records the first opening so the next automatic visit is Vault verse. */
export function MarkCampusOpening() {
  useEffect(() => {
    void markDoudCampusOpening();
  }, []);
  return null;
}
