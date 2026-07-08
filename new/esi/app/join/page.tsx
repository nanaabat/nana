import { redirect } from "next/navigation";

/** Legacy /join URL → /careers */
export default function JoinRedirectPage() {
  redirect("/careers");
}
