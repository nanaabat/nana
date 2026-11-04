"use client";

import Image from "next/image";
import { useState } from "react";

export function DoudtClickStage() {
  const [clicked, setClicked] = useState(false);

  return (
    <div className="esi-doudt-click">
      {!clicked ? (
        <button
          type="button"
          className="esi-doudt-click__trap"
          onClick={() => setClicked(true)}
          aria-label="Do not click"
        >
          <span className="esi-doudt-click__hint">Doud&apos;t click.</span>
        </button>
      ) : (
        <div className="esi-doudt-click__reveal" role="status">
          <Image
            src="/landing/doud-campus-douding.png"
            alt=""
            width={280}
            height={280}
            className="esi-doudt-click__doud"
            priority
          />
          <p className="esi-doudt-click__line">I told you Doud&apos;t.</p>
        </div>
      )}
    </div>
  );
}
