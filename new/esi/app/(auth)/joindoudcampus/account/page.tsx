import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { ContinueToDoud } from "@/components/doud-campus/ContinueToDoud";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { getDoudCampusSignupByEmail } from "@/lib/db/doud-campus-signups";
import { ensureProfileForUser } from "@/lib/db/profiles";
import { isPlaceholderProfileHandle } from "@/lib/utils/slug";
import "@/app/doud-campus.css";

export const metadata: Metadata = {
  title: "Continue to Doud",
  robots: { index: false, follow: false },
};

export default async function ContinueToDoudPage() {
  const user = await getCurrentUser();
  if (!(await doudCampusSurfaceOpen(user?.email))) notFound();

  if (!user) {
    return (
      <CareersShell variant="campus">
        <ContinueToDoud signedIn={false} needsUsername={true} initialHandle="" displayName="" />
      </CareersShell>
    );
  }

  const profile = await ensureProfileForUser(user);
  const signup = user.email ? await getDoudCampusSignupByEmail(user.email) : null;
  const handle = profile?.handle ?? "";
  const needsUsername = !profile?.onboarding_complete || isPlaceholderProfileHandle(handle);

  return (
    <CareersShell variant="campus">
      <ContinueToDoud
        signedIn
        needsUsername={needsUsername}
        initialHandle={isPlaceholderProfileHandle(handle) ? "" : handle}
        displayName={signup?.name || profile?.display_name || ""}
      />
    </CareersShell>
  );
}
