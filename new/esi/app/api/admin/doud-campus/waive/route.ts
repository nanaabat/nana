import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { waiveDoudCampusFirstMonth, type WaiveDoudCampusFailure } from "@/lib/doud-campus/waive-payment";

const FAILURE_COPY: Record<WaiveDoudCampusFailure, { status: number; message: string }> = {
  invalid_email: { status: 400, message: "Enter an email address." },
  signup_missing: {
    status: 404,
    message: "No Doud Campus signup for that email. Use the school email or the Google email.",
  },
  stripe_seat: {
    status: 409,
    message: "This account already has a Stripe subscription. The first month can be waived before checkout.",
  },
  write_failed: { status: 503, message: "Could not waive the first month. Try again." },
};

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Staff only" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const email = typeof body.email === "string" ? body.email : "";
  const result = await waiveDoudCampusFirstMonth({
    email,
    adminEmail: admin.email,
  });

  if (!result.ok) {
    const copy = FAILURE_COPY[result.reason];
    return jsonError(request, copy.status, { code: result.reason, message: copy.message });
  }

  const again = result.already ? " Already waived." : "";
  return jsonOk(request, {
    ok: true,
    email: result.email,
    already: result.already,
    message: `First month waived for ${result.email}. Checkout is $0 today, then their plan price.${again}`,
  });
}
