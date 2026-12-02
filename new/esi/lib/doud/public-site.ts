/** Public Doud site. Canonical origin is www. */
export const DOUD_PUBLIC_ORIGIN = "https://www.wedoudin.com";

export const DOUD_INVITE_SUBJECT = "Make with Doud";

export const DOUD_INVITE_BODY = `Come make things with Doud: ${DOUD_PUBLIC_ORIGIN}/`;

export function doudInviteMailto(): string {
  return `mailto:?subject=${encodeURIComponent(DOUD_INVITE_SUBJECT)}&body=${encodeURIComponent(DOUD_INVITE_BODY)}`;
}
