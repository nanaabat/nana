import { redirect } from "next/navigation";

/** Legacy URL — canonical Get OOO page is /get-ooo */
export default function ConnectRhinoPage() {
  redirect("/get-ooo");
}
