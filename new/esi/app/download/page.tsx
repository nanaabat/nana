import { redirect } from "next/navigation";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";

/** /download → ESI Desk download page (header CTA target). */
export default function DownloadIndexPage() {
  redirect(ESI_DESK_DOWNLOAD_HREF);
}
