import type { Metadata } from "next";
import Link from "next/link";
import { BETA_PRICE_USD } from "@/types/billing";

export const metadata: Metadata = {
  title: "Usage limits | Esi",
  description: "Fair-use limits and beta capacity for Esi, Echo for Rhino, and hosted cloud sync.",
};

const LAST_UPDATED = "August 20, 2026";

export default function UsageLimitsPage() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Usage limits</h1>
        <p className="esi-careers-role__meta">Last updated: {LAST_UPDATED}</p>
      </header>

      <div className="esi-careers-role__prose">
        <p>
          These limits keep the service reliable for authorized participants while we scale. We update this page when
          limits change.
        </p>

        <section>
          <h2>Plans (beta)</h2>
          <ul>
            <li>
              Free Plan: account, /explore, and II.I photo/video posts. No CAD posts, GOS Seal, private vault
              storage, or paid collaboration.
            </li>
            <li>
              Individual Beta Test: ${BETA_PRICE_USD}/month + tax. Includes GOS. Public monthly checkout; no invite
              code required for this path. Web workspace, private vaults, and desk.
            </li>
            <li>
              Higher tiers (Pro, Pro+, Plus, Teams, Enterprise) are listed on <Link href="/pricing">pricing</Link>.
              Teams join the waitlist; Enterprise contacts sales for GOS.
            </li>
          </ul>
        </section>

        <section>
          <h2>Dood for Rhino</h2>
          <ul>
            <li>Windows: Rhino 7 or 8. macOS: Rhino 8.</li>
            <li>
              One Dood install per PC you model on. Install from <Link href="/echo">/echo</Link> or{" "}
              <Link href="/models/ooo">/models/ooo</Link> while signed in.
            </li>
            <li>Requires an active Pro subscription and network access to Esi cloud (online-first during beta).</li>
            <li>
              Multiple PCs per account are supported. Use the same saved <code>.3dm</code> or linked vault so history
              stays unified.
            </li>
          </ul>
        </section>

        <section>
          <h2>Cancellation</h2>
          <p>
            Cancel anytime from <Link href="/billing">billing</Link>. Access continues through the paid period. See{" "}
            <Link href="/legal/terms#subscription">Terms → Subscription</Link>.
          </p>
        </section>

        <section>
          <h2>Fair use (beta)</h2>
          <ul>
            <li>Reasonable personal or studio use no automated scraping or abuse of APIs.</li>
            <li>
              Hosted cloud sync is shared infrastructure. Very large vaults or extreme record rates may be throttled or
              limited. Where practicable, we may contact you before applying hard limits; we may still act immediately
              to protect service stability or security.
            </li>
            <li>Beta features (Land, merge, collaborators) may change or be briefly unavailable during deploys.</li>
          </ul>
        </section>

        <section id="invite-only">
          <h2>Invite-only product access</h2>
          <p>
            tryesi.com may be publicly reachable, but product features (Echo cloud sync, private vaults, and similar)
            are not offered for unrestricted public use. Use during beta is at your own risk; see{" "}
            <Link href="/legal/terms#invite-only">Terms → Invite-only beta</Link>.
          </p>
        </section>

        <section>
          <h2>Questions</h2>
          <p>
            Pricing FAQ: <Link href="/pricing#faq">/pricing#faq</Link>. Legal hub: <Link href="/legal">/legal</Link>.
          </p>
        </section>
      </div>
    </article>
  );
}
