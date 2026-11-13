import { nanaAbaTurkson } from "@/content/nana-aba-turkson";

/** Personal page for nanaabaturkson.com. Words live in content/nana-aba-turkson.ts. */
export function NanaAbaTurksonPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f6f4f1",
        color: "#1c1917",
        fontFamily: 'Georgia, "Iowan Old Style", "Palatino Linotype", Palatino, serif',
      }}
    >
      <article
        style={{
          maxWidth: "38rem",
          margin: "0 auto",
          padding: "4.5rem 1.5rem 6rem",
        }}
      >
        <header>
          <h1
            style={{
              margin: 0,
              fontSize: "2.25rem",
              fontWeight: 500,
              letterSpacing: "-0.02em",
              lineHeight: 1.15,
            }}
          >
            {nanaAbaTurkson.name}
          </h1>
          <p
            style={{
              margin: "0.85rem 0 0",
              maxWidth: "32rem",
              color: "#57534e",
              fontSize: "1.05rem",
              lineHeight: 1.6,
            }}
          >
            {nanaAbaTurkson.intro}
          </p>
        </header>

        {nanaAbaTurkson.sections.map((section) => (
          <section key={section.id} aria-labelledby={`nana-${section.id}`} style={{ marginTop: "3rem" }}>
            <h2
              id={`nana-${section.id}`}
              style={{
                margin: 0,
                fontSize: "0.78rem",
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#78716c",
              }}
            >
              {section.title}
            </h2>
            {section.items.length === 0 ? (
              <p style={{ margin: "0.9rem 0 0", lineHeight: 1.6, color: "#44403c" }}>{section.empty}</p>
            ) : (
              <ul style={{ margin: "0.9rem 0 0", padding: 0, listStyle: "none" }}>
                {section.items.map((item, index) => (
                  <li key={`${section.id}-${index}`} style={{ marginTop: index === 0 ? 0 : "1.25rem" }}>
                    <p style={{ margin: 0, fontSize: "1.125rem", lineHeight: 1.45 }}>{item.text}</p>
                    {item.note ? (
                      <p style={{ margin: "0.35rem 0 0", color: "#57534e", lineHeight: 1.6 }}>{item.note}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>
    </main>
  );
}
