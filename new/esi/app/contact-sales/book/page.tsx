import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactSalesBookClient } from "@/components/contact-sales/ContactSalesBookClient";
import { ContactSalesShell } from "@/components/contact-sales/ContactSalesShell";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/contact-sales.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Book your Esi call · Contact sales",
  description: "Pick an open time for your enterprise / sales conversation with Esi.",
  path: "/contact-sales/book",
});

export default function ContactSalesBookPage() {
  return (
    <ContactSalesShell>
      <Suspense
        fallback={
          <div className="esi-contact-sales-book">
            <p className="esi-contact-sales-book__body">Loading open times…</p>
          </div>
        }
      >
        <ContactSalesBookClient />
      </Suspense>
    </ContactSalesShell>
  );
}
