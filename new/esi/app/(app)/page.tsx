import { redirect } from "next/navigation";

/** Default app route: flat main rail hub. */
export default function AppHomePage() {
  redirect("/workspace");
}
