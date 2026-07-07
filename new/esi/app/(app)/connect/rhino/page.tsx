import { redirect } from "next/navigation";

/** Legacy URL — Echo setup lives at /echo. */
export default function ConnectRhinoPage() {
  redirect("/echo");
}
