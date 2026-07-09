import { redirect } from "next/navigation";

type BillingRedirectProps = {
  searchParams: Promise<{ checkout?: string; invite?: string }>;
};

export default async function BillingRedirectPage({ searchParams }: BillingRedirectProps) {
  const params = await searchParams;
  const q = new URLSearchParams();
  if (params.checkout) q.set("checkout", params.checkout);
  if (params.invite) q.set("invite", params.invite);
  const suffix = q.toString();
  redirect(suffix ? `/account/plan?${suffix}` : "/account/plan");
}
