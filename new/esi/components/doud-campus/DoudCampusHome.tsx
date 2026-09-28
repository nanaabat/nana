import Link from "next/link";
import { DOUD_CAMPUS_PRICING_PATH } from "@/lib/doud-campus/program";

export function DoudCampusPayButton() {
  return (
    <div className="esi-doud-campus__pay">
      <Link className="esi-doud-campus__doud" href={DOUD_CAMPUS_PRICING_PATH}>
        Doud
      </Link>
      <p className="esi-doud-campus__hint">
        $11.11 a month, $33.33 for 3 months, or $30 paid in full. Stripe is next.
      </p>
    </div>
  );
}

export function DoudCampusMissing({ email }: { email: string }) {
  return (
    <main className="esi-doud-campus">
      <h1 className="esi-doud-campus__title">Welcome to the Doud</h1>
      <p className="esi-doud-campus__lede">
        {email.endsWith(".edu")
          ? "Finish Join Campus with this .edu email before your dashboard opens."
          : "Student Beta access needs the .edu Google account you used on Join Campus."}
      </p>
      <p>
        <Link href="/joindoudcampus">Go to Join Campus</Link>
      </p>
    </main>
  );
}
