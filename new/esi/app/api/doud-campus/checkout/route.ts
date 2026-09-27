import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { isEduEmail } from "@/lib/doud-campus/program";
import { createDoudCampusStudentCheckout } from "@/lib/doud-campus/student-checkout";
import { getDoudCampusSignupByEmail } from "@/lib/db/doud-campus-signups";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!user || !email) {
    return NextResponse.json({ error: "Sign in with your .edu Google account first." }, { status: 401 });
  }
  if (!(await doudCampusSurfaceOpen(email))) {
    return NextResponse.json({ error: "Doud Campus is not open yet." }, { status: 404 });
  }
  if (!isEduEmail(email)) {
    return NextResponse.json(
      { error: "Student Beta access is only for a .edu Google account." },
      { status: 403 },
    );
  }

  const signup = await getDoudCampusSignupByEmail(email);
  if (!signup) {
    return NextResponse.json(
      { error: "Finish Join Campus with this .edu email first." },
      { status: 403 },
    );
  }

  try {
    const session = await createDoudCampusStudentCheckout({ userId: user.id, email });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "stripe_not_configured") {
      return NextResponse.json({ error: "Payment is not available right now." }, { status: 503 });
    }
    return NextResponse.json({ error: "Could not start payment. Try again." }, { status: 500 });
  }
}
