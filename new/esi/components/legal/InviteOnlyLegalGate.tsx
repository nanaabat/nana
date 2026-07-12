import Link from "next/link";

type Props = {
  title: string;
  description: string;
};

/** Shown when someone opens an invite-only agreement without a valid sign link. */
export function InviteOnlyLegalGate({ title, description }: Props) {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">{title}</h1>
        <p className="esi-careers-role__meta">Invite-only · not published on the public legal hub</p>
      </header>
      <div className="esi-careers-role__prose">
        <p>{description}</p>
        <p>
          Open the personal sign link from your email to read the full text and submit acceptance. Public
          site terms stay at <Link href="/legal/terms">Terms</Link> and{" "}
          <Link href="/legal/privacy">Privacy</Link>.
        </p>
      </div>
    </article>
  );
}
