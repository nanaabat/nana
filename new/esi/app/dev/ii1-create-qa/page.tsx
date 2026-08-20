import { notFound } from "next/navigation";
import { Ii1CreatePost } from "@/components/feed/Ii1CreatePost";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import "@/app/ii1-feed.css";
import "@/app/workspace.css";

export const dynamic = "force-dynamic";

/** Local compose walk only. Hidden in production builds. */
export default function Ii1CreateQaPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <Ii1DesktopShell>
      <Ii1CreatePost viewerUserId="qa-local" />
    </Ii1DesktopShell>
  );
}
