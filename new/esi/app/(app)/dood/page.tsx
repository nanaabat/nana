import { redirect } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { buildOooSessionPayload } from "@/lib/ooo/session";
import { OooSetupContent } from "@/components/models/OooSetupContent";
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
          <p className="esi-echo-card__eyebrow">Dood</p>
          <h2 className="esi-echo-card__title">Not available yet</h2>
          <p className="esi-echo-card__body">Beta access required.</p>
          <div className="esi-echo-card__actions">
            <Link href="/beta-hub" className="esi-echo-card__cta">
              Open Beta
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

  if (user) {
    const access = await userHasModelsProAccess({ userId: user.id, email: user.email });
    if (!access.hasPro && !session?.ready && !onDevHost) {
      return (
        <div className="esi-echo-page mx-auto max-w-3xl py-6">
          <section className="esi-echo-card">
            <p className="esi-echo-card__eyebrow">Dood</p>
            <h2 className="esi-echo-card__title">Unlock to install</h2>
            <p className="esi-echo-card__body">Active beta plan required.</p>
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

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <OooSetupContent session={session} />
    </div>
  );
}
