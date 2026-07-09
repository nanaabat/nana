import type { Metadata } from "next";
import { ContactSalesPageView } from "@/components/contact-sales/ContactSalesPageView";
import { ContactSalesShell } from "@/components/contact-sales/ContactSalesShell";
import { contactSalesHero } from "@/lib/contact-sales/contact-sales-content";

export const metadata: Metadata = {
  title: "Contact sales · Esi",
  description: contactSalesHero.line,
};

export default function ContactSalesPage() {
  return (
    <ContactSalesShell>
      <ContactSalesPageView />
    </ContactSalesShell>
  );
}
