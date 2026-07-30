import Link from "next/link";
import type { CareersRole } from "@/lib/careers/careers-content";
import { formatRoleMeta } from "@/lib/careers/careers";

type Props = {
  role: CareersRole;
};

export function CareersRoleDetail({ role }: Props) {
  return (
    <article className="esi-careers-role">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">{role.title}</h1>
        <p className="esi-careers-role__meta">{formatRoleMeta(role)}</p>
        <Link href={`/careers/${role.slug}/apply`} className="esi-careers-role__apply-btn">
          Apply
          <span aria-hidden> ↓</span>
        </Link>
      </header>

      <div className="esi-careers-role__prose">
        <p>{role.mission}</p>

        <h2>About the role</h2>
        <p>{role.aboutRole}</p>

        <h2>What you&apos;ll do</h2>
        {role.responsibilities.map((block) => (
          <section key={block.heading ?? block.items[0]}>
            {block.heading ? <h3>{block.heading}</h3> : null}
            <ul>
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}

        <h2>What we look for</h2>
        <ul>
          {role.qualifications.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <footer className="esi-careers-role__footer">
        <Link href={`/careers/${role.slug}/apply`} className="esi-careers-role__apply-btn">
          Apply for this role
          <span aria-hidden> →</span>
        </Link>
      </footer>
    </article>
  );
}
