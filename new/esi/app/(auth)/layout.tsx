import "../auth.css";

/**
 * Auth layout: no app shell. Used for login, callback.
 * See docs/esi-code-structure-quick-reference.md.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
