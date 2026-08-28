import { redirect } from "next/navigation";

/** Legacy Messages URL → Line. */
export default function ExploreMessagesRedirectPage() {
  redirect("/explore/line?surface=inbox");
}
