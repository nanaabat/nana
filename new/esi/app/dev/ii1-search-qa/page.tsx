import { notFound } from "next/navigation";
import { Ii1SearchQaClient } from "@/app/dev/ii1-search-qa/Ii1SearchQaClient";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import "@/app/ii1-feed.css";
import "@/app/workspace.css";

export const dynamic = "force-dynamic";

/** Local search-open walk only. Hidden in production builds. */
export default function Ii1SearchQaPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <Ii1DesktopShell>
      <Ii1SearchQaClient />
    </Ii1DesktopShell>
  );
}
