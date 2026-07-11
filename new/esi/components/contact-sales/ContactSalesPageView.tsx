import Link from "next/link";
import { ContactSalesForm } from "@/components/contact-sales/ContactSalesForm";
import {
  contactSalesHero,
  contactSalesMarks,
  contactSalesProof,
} from "@/lib/contact-sales/contact-sales-content";

export function ContactSalesPageView() {
  return (
    <>
      <div className="esi-contact-sales-split">
        <div className="esi-contact-sales-split__copy">
          <h1 className="esi-contact-sales-split__line">{contactSalesHero.line}</h1>
          <p className="esi-contact-sales-split__body">{contactSalesHero.body}</p>

          <blockquote className="esi-contact-sales-proof">
            <p className="esi-contact-sales-proof__quote">{contactSalesProof.quote}</p>
            <footer className="esi-contact-sales-proof__attr">{contactSalesProof.attribution}</footer>
          </blockquote>

          <Link href={contactSalesProof.storyHref} className="esi-contact-sales-split__story">
            {contactSalesProof.storyLabel}
            <span aria-hidden> →</span>
          </Link>
        </div>

        <div className="esi-contact-sales-split__panel">
          <ContactSalesForm />
        </div>
      </div>

      <ul className="esi-contact-sales-marks" aria-label="Esi product line">
        {contactSalesMarks.map((mark) => (
          <li key={mark}>{mark}</li>
        ))}
      </ul>
    </>
  );
}
