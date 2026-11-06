import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ii1ProfileMessages } from "@/components/feed/Ii1ProfileMessages";
import { isCurrentUserAdmin } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusExperienceOpen, doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { DOUD_CAMPUS_PRICING_PATH } from "@/lib/doud-campus/program";
import { userCanOpenDoudsLounge } from "@/lib/db/douds-lounge";
import "@/app/doud-campus-lounge.css";
import "@/app/ii1-feed.css";

export const metadata: Metadata = {
  title: { absolute: "Douds Lounge" },
  robots: { index: false, follow: false },
};

export default async function DoudCampusLoungePage() {
  const user = await getCurrentUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!user || !email) notFound();
  const isAdmin = await isCurrentUserAdmin();
  if (!doudCampusExperienceOpen(await doudCampusSurfaceOpen(email), isAdmin)) notFound();

  const open = await userCanOpenDoudsLounge(user.id, email);
  if (!open) {
    return (
      <div className="esi-doud-lounge esi-doud-lounge--closed">
        <h1>Douds Lounge</h1>
        <p>Douds Lounge opens with Doud Campus. Photos are welcome once you are in.</p>
        <Link className="esi-doud-lounge__cta" href={DOUD_CAMPUS_PRICING_PATH}>
          Doud
        </Link>
      </div>
    );
  }

  return (
    <div className="esi-doud-lounge">
      <Ii1ProfileMessages
        layout="sheet"
        initialFolder="douds"
        pinnedFolder="douds"
        isOwner
        viewerSignedIn
        embedded
        surfaceActive
      />
    </div>
  );
}
