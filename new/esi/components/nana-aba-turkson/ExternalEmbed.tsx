import { instagramEmbedSrc } from "@/lib/nana-aba-turkson/embed";
import type { ArchiveLink } from "@/content/nana-aba-turkson";

export function ExternalEmbed({ item }: { item: ArchiveLink }) {
  const src = instagramEmbedSrc(item.href);
  if (!src) {
    return (
      <p>
        <a className="nat-textlink" href={item.href} rel="noreferrer noopener" target="_blank">
          {item.label}
        </a>
      </p>
    );
  }
  return (
    <figure className="nat-figure">
      <iframe src={src} title={item.label} loading="lazy" />
      <figcaption>
        <a href={item.href} rel="noreferrer noopener" target="_blank">
          {item.label}
        </a>
      </figcaption>
    </figure>
  );
}

export function LinkList({ items }: { items: ArchiveLink[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="nat-points">
      {items.map((item) => (
        <li key={item.href}>
          {item.href.startsWith("/") ? (
            <a href={item.href}>{item.label}</a>
          ) : (
            <a href={item.href} rel="noreferrer noopener" target="_blank">
              {item.label}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
