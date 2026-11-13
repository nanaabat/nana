"use client";

import { useEffect, useId, useRef, useState } from "react";

export type ArchiveImage = {
  src: string;
  alt: string;
};

/** Full-screen viewing only when a project has real photographs. */
export function Gallery({ images }: { images: ArchiveImage[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open === null) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
  }, [open]);

  useEffect(() => {
    if (open === null) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setOpen((current) => (current === null ? current : (current + 1) % images.length));
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setOpen((current) =>
          current === null ? current : (current - 1 + images.length) % images.length,
        );
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [images.length, open]);

  if (images.length === 0) return null;
  const current = open === null ? null : images[open];

  return (
    <>
      <div className="nat-gallery">
        {images.map((image, index) => (
          <button key={image.src} type="button" onClick={() => setOpen(index)}>
            {/* Real project photographs only. Decorative stand-ins are not used. */}
            <img src={image.src} alt={image.alt} />
          </button>
        ))}
      </div>
      <dialog
        ref={dialogRef}
        className="nat-lightbox"
        aria-labelledby={titleId}
        onClose={() => setOpen(null)}
      >
        {current ? (
          <>
            <div className="nat-lightbox__bar">
              <button type="button" onClick={() => setOpen((currentIndex) =>
                currentIndex === null ? currentIndex : (currentIndex - 1 + images.length) % images.length,
              )}>
                Previous
              </button>
              <button type="button" onClick={() => dialogRef.current?.close()}>
                Close
              </button>
              <button type="button" onClick={() => setOpen((currentIndex) =>
                currentIndex === null ? currentIndex : (currentIndex + 1) % images.length,
              )}>
                Next
              </button>
            </div>
            <img id={titleId} src={current.src} alt={current.alt} />
          </>
        ) : null}
      </dialog>
    </>
  );
}
