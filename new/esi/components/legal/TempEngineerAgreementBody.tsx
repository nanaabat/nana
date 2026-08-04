import {
  getTempEngineerAgreementAcceptanceBlurb,
  getTempEngineerAgreementAcceptanceTitle,
  getTempEngineerAgreementIntro,
  getTempEngineerAgreementSections,
} from "@/lib/legal/temp-engineer-agreement-copy";

export function TempEngineerAgreementBody() {
  const sections = getTempEngineerAgreementSections();
  return (
    <>
      <p>{getTempEngineerAgreementIntro()}</p>
      {sections.map((section) => (
        <section key={section.id} id={section.id}>
          <h2>{section.title}</h2>
          {section.paragraphs.map((p) => (
            <p key={p.slice(0, 48)}>{p}</p>
          ))}
          {section.bullets && section.bullets.length > 0 ? (
            <ul>
              {section.bullets.map((b) => (
                <li key={b.slice(0, 64)}>{b}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
      <section id="acceptance-copy">
        <h2>{getTempEngineerAgreementAcceptanceTitle()}</h2>
        <p>{getTempEngineerAgreementAcceptanceBlurb()}</p>
      </section>
    </>
  );
}
