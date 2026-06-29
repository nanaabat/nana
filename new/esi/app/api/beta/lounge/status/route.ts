import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaMembershipForUser } from "@/lib/beta/membership";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { listMemberOfficeBookings } from "@/lib/db/beta-lounge";

export async function GET(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, {
      code: "beta_required",
      message: "Active beta membership required. Redeem your invite code under Plan.",
    });
  }

  const membership = await getBetaMembershipForUser(user.id, user.email);
  const bookings = await listMemberOfficeBookings(user.id, user.email);

  return jsonOk(request, {
    membership,
    bookings,
    lounge: {
      href: "/beta-lounge",
      features: [
        "Community help board",
        "Report bugs and access issues",
        "Book office hours with the Esi team",
        "Beta kit — docs, changelog, desktop",
      ],
    },
  });
}
