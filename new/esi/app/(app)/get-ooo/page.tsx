import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { buildOooSessionPayload, type OooSessionPayload } from "@/lib/ooo/session";
import { GetOooExperience } from "@/components/rhino/GetOooExperience";

export default async function GetOooPage() {
  const user = await getCurrentUser();
  const session: OooSessionPayload | null = user
    ? await buildOooSessionPayload(user.id)
    : null;

  return (
    <GetOooExperience
      signedIn={Boolean(user)}
      session={session}
    />
  );
}
