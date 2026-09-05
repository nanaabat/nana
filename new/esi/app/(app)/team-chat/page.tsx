import { redirect } from "next/navigation";
import { teamChainInboxHref } from "@/lib/projects/line";

export default function TeamChatRedirectPage() {
  redirect(teamChainInboxHref());
}
