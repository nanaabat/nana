import type { Metadata } from "next";
import { ContactSalesPageView } from "@/components/contact-sales/ContactSalesPageView";
import { ContactSalesShell } from "@/components/contact-sales/ContactSalesShell";
import { contactSalesHero } from "@/lib/contact-sales/contact-sales-content";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact sales · Esi",
  description: contactSalesHero.line,
  path: "/contact-sales",
});

export default function ContactSalesPage() {
  return (
    <ContactSalesShell>
      <ContactSalesPageView />
    </ContactSalesShell>
  );
}
