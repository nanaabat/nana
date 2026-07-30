import { getCurrentUser } from "@/lib/auth/session";
import { buildOooSessionPayload } from "@/lib/ooo/session";
import { resolvePreferredHostModelId } from "@/lib/ooo/host-model-pref";
import { OooSetupContent } from "@/components/models/OooSetupContent";
import { userHasModelsProAccess } from "@/lib/models/access";
import Link from "next/link";
import "@/app/signup-chronicle.css";

export default async function OooModelsPage() {
  let session = null;
  let hasPro = false;
  try {
    const user = await getCurrentUser();
    if (user) {
      const preferred = await resolvePreferredHostModelId(
        new Request("http://local/models/ooo"),
        user.id,
      );
      session = await buildOooSessionPayload(user.id, user.email, preferred);
      const access = await userHasModelsProAccess({
        userId: user.id,
        email: user.email,
      });
      hasPro = access.hasPro;
    }
  } catch {
    session = null;
  }

  if (!hasPro) {
    return (
      <div className="esi-echo-page mx-auto max-w-3xl py-6">
        <section className="esi-echo-card">
          <p className="esi-echo-card__eyebrow">OOO</p>
          <h2 className="esi-echo-card__title">All models, one switcher</h2>
          <p className="esi-echo-card__body">
            Unlock OOO to install every entitled model on this PC, then switch inside CAD.
          </p>
          <div className="esi-echo-card__actions">
            <Link href="/account/plan" className="esi-echo-card__cta">
              Unlock OOO
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <OooSetupContent session={session} />
    </div>
  );
}
