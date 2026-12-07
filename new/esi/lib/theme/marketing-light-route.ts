/** Public marketing routes that stay light when the host does not follow the OS theme. */
export function isMarketingLightRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
    /^\/(join|joindoudcampus|join-beta|careers|changelog|time-travel|legal|beta|beta-leads|lead|contact-sales|enterprise|docs|product)(\/|$)/.test(
      pathname,
    )
  );
}
