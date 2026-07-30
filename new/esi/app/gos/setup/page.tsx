import type { Metadata } from "next";
import { GosCliDownloadExperience } from "@/components/gos/GosCliDownloadExperience";
import { getCurrentUser } from "@/lib/auth/session";
import { requireGosWriteAccess } from "@/lib/gos/access";

export const metadata: Metadata = {
  title: "Set up GOS CLI",
  description:
    "Set up the optional GOS terminal client for Seal, Pull, and Zip. Most people use Desk or Desktop instead.",
};

export default async function GosCliSetupPage() {
  const user = await getCurrentUser();
  let hasGosAccess = false;
  if (user?.id) {
    // Admins always bypass payroll (same rule as Seal / vault write).
    const access = await requireGosWriteAccess({
      userId: user.id,
      email: user.email,
    });
    hasGosAccess = access.ok;
  }

  return (
    <main className="esi-workspace min-h-[70vh] px-6 py-12 sm:px-10">
      <div className="mx-auto max-w-2xl">
        <GosCliDownloadExperience
          isLoggedIn={Boolean(user)}
          hasPaidAccess={hasGosAccess}
        />
      </div>
    </main>
  );
}
