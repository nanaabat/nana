import { redirect } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { buildOooSessionPayload } from "@/lib/ooo/session";
import { OooSetupContent } from "@/components/models/OooSetupContent";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { userPaidDoudCampus } from "@/lib/doud-campus/access";
import { userHasDoodAccess } from "@/lib/ooo/dood-access";
import { userHasModelsProAccess } from "@/lib/models/access";
import { extraDoodModelsOnHost } from "@/lib/ooo/dood-host-skus";
import "@/app/signup-chronicle.css";

export default async function DoodPage() {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) redirect("/login?next=/dood");

  const host = (await headers()).get("host");
  const onDevHost = extraDoodModelsOnHost(host);

  const allowed =
    onDevHost ||
    (user
      ? await userHasDoodAccess({ userId: user.id, email: user.email })
      : false);

  if (!allowed) {
    return (
      <div className="esi-echo-page mx-auto max-w-3xl py-6">
        <section className="esi-echo-card">
          <h2 className="esi-echo-card__title">{DOOD_NAME}</h2>
          <div className="esi-echo-card__actions">
            <Link href="/beta-hub" className="esi-echo-card__cta">
              Beta
            </Link>
            <Link href="/account/plan" className="esi-echo-card__link">
              Plan
            </Link>
          </div>
        </section>
      </div>
    );
  }

  let session = null;
  try {
    session = user ? await buildOooSessionPayload(user.id, user.email) : null;
  } catch {
    session = null;
  }

  let staffAccount = false;
  if (user) {
    const access = await userHasModelsProAccess({ userId: user.id, email: user.email });
    staffAccount = access.isStaff;
    if (!access.hasPro && !session?.ready && !onDevHost) {
      return (
        <div className="esi-echo-page mx-auto max-w-3xl py-6">
          <section className="esi-echo-card">
            <h2 className="esi-echo-card__title">{DOOD_NAME}</h2>
            <div className="esi-echo-card__actions">
              <Link href="/account/plan" className="esi-echo-card__cta">
                Plan
              </Link>
            </div>
          </section>
        </div>
      );
    }
  }

  const campusPaid = user ? await userPaidDoudCampus(user.id) : false;
  const campusQuiet = campusPaid && !staffAccount;

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <OooSetupContent session={session} campusQuiet={campusQuiet} />
    </div>
  );
}
