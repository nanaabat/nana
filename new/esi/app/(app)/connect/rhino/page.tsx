import { redirect } from "next/navigation";

/** Legacy URL — Echo setup lives on the dashboard. */
export default function ConnectRhinoPage() {
  redirect("/dashboard?echo=setup");
}
