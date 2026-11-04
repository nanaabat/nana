import { ContactSalesForm } from "@/components/contact-sales/ContactSalesForm";
import { contactSalesHero } from "@/lib/contact-sales/contact-sales-content";

export function ContactSalesPageView() {
  return (
    <>
      <div className="esi-contact-sales-split">
        <div className="esi-contact-sales-split__copy">
          <h1 className="esi-contact-sales-split__line">{contactSalesHero.line}</h1>
          <p className="esi-contact-sales-split__body">{contactSalesHero.body}</p>

        </div>

        <div className="esi-contact-sales-split__panel">
          <ContactSalesForm />
        </div>
      </div>

    </>
  );
}
