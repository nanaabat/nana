import { redirect } from "next/navigation";
import { GOS_CLI_SETUP_PATH } from "@/lib/constants/gos";

/** Legacy download URL → GOS CLI setup. */
export default function DownloadGosRedirectPage() {
  redirect(GOS_CLI_SETUP_PATH);
}
