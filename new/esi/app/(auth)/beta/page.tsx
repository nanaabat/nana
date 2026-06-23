import { redirect } from "next/navigation";

type BetaRedirectProps = {
  searchParams: Promise<{ code?: string; checkout?: string }>;
};

/** Legacy beta URL → Pro checkout. */
export default async function BetaRedirectPage({ searchParams }: BetaRedirectProps) {
  const params = await searchParams;
  const q = new URLSearchParams();
  if (params.code) q.set("invite", params.code);
  if (params.checkout === "canceled") q.set("canceled", "1");
  const suffix = q.toString();
  redirect(suffix ? `/checkout?${suffix}` : "/checkout");
}
