"use client";

export function DoudSignOut() {
  return (
    <button
      type="button"
      className="doud-status__out"
      onClick={() => {
        void fetch("/api/auth/sign-out", { method: "POST", credentials: "include" }).finally(() => {
          window.location.assign("/");
        });
      }}
    >
      Sign out
    </button>
  );
}
