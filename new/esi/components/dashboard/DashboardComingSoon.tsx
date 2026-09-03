import Link from "next/link";

type Props = {
  title: string;
  body: string;
  href?: string;
  hrefLabel?: string;
};

export function DashboardComingSoon({ title, body, href, hrefLabel }: Props) {
  return (
    <div className="esi-dash">
      <header className="esi-dash__head">
        <h1 className="esi-dash__title">{title}</h1>
        <p className="esi-dash__lede">{body}</p>
      </header>
      <section className="esi-dash__card">
        <span className="esi-dash__pill is-soon">Coming soon</span>
        {href ? (
          <p className="esi-dash__card-body" style={{ marginTop: "0.75rem" }}>
            <Link href={href} className="esi-dash__link">
              {hrefLabel ?? "Back"}
            </Link>
          </p>
        ) : null}
      </section>
    </div>
  );
}
