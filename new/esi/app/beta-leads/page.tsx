import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { HeadLeadProgramView } from "@/components/beta/HeadLeadProgramView";
import { headLeadProgram } from "@/lib/beta/head-lead-program";

export const metadata: Metadata = {
  title: "Head Beta Lead · Esi",
  description: headLeadProgram.tagline,
};

export default function HeadBetaLeadPage() {
  return (
    <CareersShell>
      <HeadLeadProgramView />
    </CareersShell>
  );
}
