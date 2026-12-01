/**
 * The public header lives in DoudSiteHeader, mounted from the root layout.
 * This export stays so older pages compile. It does not render a second bar.
 */
export function LandingSiteHeader(_props?: {
  hideAuthCtas?: boolean;
  chrome?: "esi" | "doud";
}) {
  return null;
}
