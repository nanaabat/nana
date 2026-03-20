import { redirect } from "next/navigation";

/** Default app route: show dashboard. */
export default function AppHomePage() {
  redirect("/dashboard");
}
