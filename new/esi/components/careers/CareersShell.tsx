import type { ReactNode } from "react";
import Link from "next/link";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";

type Props = {
  children: ReactNode;
  variant?: "index" | "detail";
  /** YC reviewer and similar pages: skip Sign in in the careers header. */
  hideSignIn?: boolean;
};

export function CareersShell({ children, variant = "index" }: Props) {
  return (
    <div className="esi-careers-page min-h-screen">
      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>
      {variant === "detail" ? (
        <div className="esi-careers-page__body esi-careers-page__body--detail">
          <aside className="esi-careers-page__sidebar" aria-label="Careers">
            <Link href="/careers" className="esi-careers-page__sidebar-link">
              Careers
            </Link>
          </aside>
          <main className="esi-careers-page__main">{children}</main>
        </div>
      ) : (
        <main className="esi-careers-page__main esi-careers-page__main--index">{children}</main>
      )}
    </div>
  );
}
