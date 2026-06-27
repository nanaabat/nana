"use client";

import { useEffect, useState } from "react";

export const DESK_COMMIT_MSG = "Board export for review";

export const DESK_CHANGES = [
  { name: "mapping.dwg", dot: "modified" as const },
  { name: "kits/layout.pdf", dot: "modified" as const },
  { name: "board export.png", dot: "added" as const },
];

export type DeskBeat = "scan" | "focus" | "typing" | "commit" | "sync" | "reveal" | "hold";

export function useDeskShowcaseBeat() {
  const [beat, setBeat] = useState<DeskBeat>("scan");
  const [typed, setTyped] = useState(0);
  const [activeFile, setActiveFile] = useState(0);
  const [showV24, setShowV24] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = setTimeout(() => resolve(), ms);
        timers.push(id);
      });

    async function runLoop() {
      while (!cancelled) {
        setBeat("scan");
        setTyped(0);
        setShowV24(false);
        for (let i = 0; i < DESK_CHANGES.length && !cancelled; i++) {
          setActiveFile(i);
          await wait(220);
        }
        await wait(350);

        setBeat("focus");
        setActiveFile(2);
        await wait(450);

        setBeat("typing");
        for (let i = 1; i <= DESK_COMMIT_MSG.length && !cancelled; i++) {
          setTyped(i);
          await wait(36);
        }
        await wait(280);

        setBeat("commit");
        await wait(520);

        setBeat("sync");
        await wait(1100);

        setBeat("reveal");
        setShowV24(true);
        await wait(1500);

        setBeat("hold");
        await wait(1200);
      }
    }

    runLoop();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  const message = DESK_COMMIT_MSG.slice(0, typed);
  const isCommitting = beat === "commit" || beat === "sync" || beat === "reveal" || beat === "hold";
  const isSyncing = beat === "sync" || beat === "reveal";

  return { beat, typed, activeFile, showV24, message, isCommitting, isSyncing };
}
