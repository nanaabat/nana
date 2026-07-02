import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { buildOooSessionPayload } from "@/lib/ooo/session";
import { GetOooExperience } from "@/components/rhino/GetOooExperience";

/** Legacy URL — subscribed users go straight to Echo. */
export default async function GetOooPage() {
  const user = await getCurrentUser();
  if (user) {
    const session = await buildOooSessionPayload(user.id);
    if (session.ready) redirect("/echo");
  }

  const session = user ? await buildOooSessionPayload(user.id) : null;
  return <GetOooExperience signedIn={Boolean(user)} session={session} />;
}
