import { redirect } from "next/navigation";
import { Ii1ProfileMessages } from "@/components/feed/Ii1ProfileMessages";
import { getCurrentUser } from "@/lib/auth/session";
import { getProfileByUserId } from "@/lib/db/profiles";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import "@/app/ii1-feed.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Messages · II.I · Esi",
  description: "Direct messages on II.I",
};

export default async function ExploreMessagesPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(ii1WelcomeHref({ tab: "signin", next: "/explore/messages" }));
  }
  const profile = await getProfileByUserId(user.id);
  if (!profile?.handle) {
    redirect("/account/profile");
  }

  return (
    <section className="ii1-msgs-sheet" aria-label="Messages">
      <header className="ii1-msgs-sheet__head">
        <h1 className="ii1-msgs-sheet__title">@{profile.handle}</h1>
        <p className="ii1-msgs-sheet__lede">Messages</p>
      </header>
      <div className="ii1-msgs-sheet__body">
        <Ii1ProfileMessages
          profileHandle={profile.handle}
          isOwner
          viewerSignedIn
        />
      </div>
    </section>
  );
}
