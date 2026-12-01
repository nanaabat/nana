import type { ReactNode } from "react";
import { LegalSidebar } from "@/components/legal/LegalSidebar";
import { DoudSiteFooter } from "@/components/site/DoudSiteFooter";

type Props = {
  children: ReactNode;
};

export function LegalShell({ children }: Props) {
  return (
    <div className="esi-careers-page min-h-screen">
      <div className="esi-careers-page__body esi-careers-page__body--detail">
        <LegalSidebar />
        <main className="esi-careers-page__main">{children}</main>
      </div>
      <DoudSiteFooter />
    </div>
  );
}
