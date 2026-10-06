"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function LegalSheet({
  title,
  open,
  onClose,
  onRead,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  onRead: () => void;
  children: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLParagraphElement>(null);
  const onReadRef = useRef(onRead);
  onReadRef.current = onRead;

  useEffect(() => {
    if (!open) return;
    const root = scroller.current;
    const target = end.current;
    if (!root || !target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onReadRef.current();
      },
      { root, threshold: 0.6 },
    );
    observer.observe(target);
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="esi-doud-campus-sheet" role="presentation">
      <div className="esi-doud-campus-sheet__panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="esi-doud-campus-sheet__scroll" ref={scroller} tabIndex={0}>
          {children}
          <p className="esi-doud-campus-sheet__end" ref={end}>
            End of {title}.
          </p>
        </div>
        <div className="esi-doud-campus-sheet__bar">
          <p>Scroll to the end, then close this and tick the box.</p>
          <button type="button" className="esi-doud-campus-sheet__close" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
