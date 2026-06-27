"use client";

import { usePathname, useRouter } from "next/navigation";

export function WorkspaceModeSwitch() {
  const pathname = usePathname() ?? "/studio";
  const router = useRouter();
  const isStudio = pathname.startsWith("/studio");

  return (
    <div className="esi-workspace__mode" role="tablist" aria-label="Workspace mode">
      <button
        type="button"
        role="tab"
        aria-selected={isStudio}
        className={`esi-workspace__mode-btn${isStudio ? " is-active" : ""}`}
        onClick={() => router.push("/studio")}
      >
        Time machine
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={!isStudio}
        className={`esi-workspace__mode-btn${!isStudio ? " is-active" : ""}`}
        onClick={() => router.push("/dashboard")}
      >
        Portfolio
      </button>
    </div>
  );
}
