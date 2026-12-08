import { DoudGotYouHeadline } from "@/components/brand/DoudGotYouHeadline";
import { DoudPublicShell } from "@/components/pricing/DoudPublicShell";
import { WaitlistJoin } from "@/components/pricing/WaitlistJoin";

/** Short waitlist moment. Not a plan picker. */
export function WaitlistGotYou({
  referralCode,
  account = false,
}: {
  referralCode?: string | null;
  account?: boolean;
}) {
  return (
    <DoudPublicShell>
      <div className="esi-gotyou__lockup">
        <DoudGotYouHeadline />
        <WaitlistJoin referralCode={referralCode} account={account} />
      </div>
    </DoudPublicShell>
  );
}
