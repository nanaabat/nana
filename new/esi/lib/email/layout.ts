/**
 * Shared ESI outbound email shell: light, airy, on-brand.
 * Inspired by clean product mail (white field, soft gray footer, black CTA).
 * No signature orange; no near-black full-bleed background.
 *
 * Keep body copy concise; social lives only in the footer island.
 */

import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";
import { ESI_SIGNATURE } from "@/lib/copy/brand";

export const ESI_EMAIL = {
  fromLabel: "Esi",
  replyTo: "admin@tryesi.com",
  siteUrl: ESI_MAIN_WEB_URL,
  /** Kept for callers; shell no longer paints this as a chrome accent. */
  signature: ESI_SIGNATURE.hex,
  /**
   * Hosted brand mark for email clients (absolute URL required).
   * Dark PNG = black isometric e for light shells; light PNG for rare dark shells.
   */
  logoUrlLightShell: `${ESI_MAIN_WEB_URL}/brand/esi-e-iso-transparent-dark.png`,
  logoUrlDarkShell: `${ESI_MAIN_WEB_URL}/brand/esi-e-iso-transparent-light.png`,
  social: {
    instagram: {
      label: "@esi.ii.i",
      href: "https://www.instagram.com/esi.ii.i/",
      lead: "Follow",
    },
    blog: {
      label: "Time travel through thoughts",
      href: `${ESI_MAIN_WEB_URL}/time-travel`,
      lead: "Subscribe to",
    },
    youtube: {
      label: "@tryesi",
      href: "https://www.youtube.com/@tryesi",
      lead: "YouTube",
    },
  },
} as const;

export type EsiEmailTheme = "dark" | "light";

/** Default for all outbound product mail. */
export const ESI_EMAIL_DEFAULT_THEME: EsiEmailTheme = "light";

type EmailPalette = {
  pageBg: string;
  bg: string;
  text: string;
  heading: string;
  muted: string;
  soft: string;
  line: string;
  buttonBg: string;
  buttonText: string;
  icon: string;
  link: string;
  footerBg: string;
  codeBg: string;
  codeText: string;
};

function palette(theme: EsiEmailTheme): EmailPalette {
  if (theme === "dark") {
    return {
      pageBg: "#0c0c0c",
      bg: "#0c0c0c",
      text: "#f2f2f2",
      heading: "#ffffff",
      muted: "#9a9a9a",
      soft: "#ffffff",
      line: "#2a2a2a",
      buttonBg: "#ffffff",
      buttonText: "#0a0a0a",
      icon: "#ffffff",
      link: "#d4d4d4",
      footerBg: "#161616",
      codeBg: "#1a1a1a",
      codeText: "#e8e8e8",
    };
  }
  return {
    pageBg: "#ffffff",
    bg: "#ffffff",
    text: "#1a1a1a",
    heading: "#0a0a0a",
    muted: "#6b6b6b",
    soft: "#0a0a0a",
    line: "#e8e8e8",
    buttonBg: "#0a0a0a",
    buttonText: "#ffffff",
    icon: "#0a0a0a",
    link: "#155eef",
    footerBg: "#f0f0f0",
    codeBg: "#f4f4f4",
    codeText: "#1a1a1a",
  };
}

/** Inline style snippets for body HTML that must match the shell theme. */
export function emailStyles(theme: EsiEmailTheme = ESI_EMAIL_DEFAULT_THEME) {
  const C = palette(theme);
  return {
    muted: `font-size:14px;color:${C.muted};`,
    strong: `color:${C.heading};`,
    link: `color:${C.link};`,
    code: `font-size:22px;font-weight:600;letter-spacing:0.06em;color:${C.heading};`,
    codeBlock: `margin:0;padding:12px;background:${C.codeBg};border-radius:10px;font-size:12px;line-height:1.5;overflow:auto;color:${C.codeText};white-space:pre-wrap;`,
  } as const;
}

/** Simple line icons: camera, globe, play. Monochrome only. */
function iconSvg(kind: "camera" | "globe" | "play", color: string): string {
  const stroke = color;
  if (kind === "camera") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="3" y="7" width="18" height="13" rx="2.5" stroke="${stroke}" stroke-width="1.75"/><path d="M8 7l1.6-2.2h4.8L16 7" stroke="${stroke}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="13.5" r="3.25" stroke="${stroke}" stroke-width="1.75"/></svg>`;
  }
  if (kind === "globe") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="${stroke}" stroke-width="1.75"/><path d="M3 12h18" stroke="${stroke}" stroke-width="1.75"/><path d="M12 3c2.8 2.6 4.2 5.7 4.2 9s-1.4 6.4-4.2 9c-2.8-2.6-4.2-5.7-4.2-9S9.2 5.6 12 3z" stroke="${stroke}" stroke-width="1.75"/></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="3" stroke="${stroke}" stroke-width="1.75"/><path d="M10 9.2v5.6L15.5 12 10 9.2z" fill="${stroke}"/></svg>`;
}

function iconImg(kind: "camera" | "globe" | "play", color: string): string {
  const src = `data:image/svg+xml,${encodeURIComponent(iconSvg(kind, color))}`;
  return `<img src="${src}" width="14" height="14" alt="" style="display:inline-block;vertical-align:-2px;border:0;outline:none;" />`;
}

export function escHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function emailCta(
  href: string,
  label: string,
  theme: EsiEmailTheme = ESI_EMAIL_DEFAULT_THEME,
): string {
  const C = palette(theme);
  return `<a href="${escHtml(href)}" style="display:inline-block;background:${C.buttonBg};color:${C.buttonText};text-decoration:none;padding:12px 22px;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px;font-weight:500;letter-spacing:0.01em;">${escHtml(label)}</a>`;
}

export function emailSocialText(): string {
  const { instagram, blog, youtube } = ESI_EMAIL.social;
  return `${instagram.lead} ${instagram.label} · ${blog.lead} ${blog.label} · ${youtube.lead} ${youtube.label}
${instagram.href}
${blog.href}
${youtube.href}`;
}

function brandLogoUrl(theme: EsiEmailTheme): string {
  return theme === "dark" ? ESI_EMAIL.logoUrlDarkShell : ESI_EMAIL.logoUrlLightShell;
}

function brandHeaderHtml(theme: EsiEmailTheme): string {
  const C = palette(theme);
  const logo = brandLogoUrl(theme);
  return `<a href="${escHtml(ESI_EMAIL.siteUrl)}" style="text-decoration:none;color:${C.heading};">
  <img src="${escHtml(logo)}" width="32" height="32" alt="Esi" style="display:block;border:0;outline:none;width:32px;height:32px;" />
</a>`;
}

function socialFooterHtml(theme: EsiEmailTheme): string {
  const C = palette(theme);
  const { instagram, blog, youtube } = ESI_EMAIL.social;
  const logo = brandLogoUrl(theme);

  const row = (kind: "camera" | "globe" | "play", href: string, lead: string, label: string) =>
    `<tr>
      <td style="padding:0 0 8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:12px;line-height:1.5;color:${C.muted};">
        <a href="${escHtml(href)}" style="color:${C.soft};text-decoration:none;">
          ${iconImg(kind, C.icon)}&nbsp;&nbsp;${escHtml(lead)} ${escHtml(label)}
        </a>
      </td>
    </tr>`;

  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:32px 0 0;width:100%;background:${C.footerBg};border-radius:14px;">
  <tr>
    <td style="padding:22px 20px 18px;">
      <a href="${escHtml(ESI_EMAIL.siteUrl)}" style="text-decoration:none;color:${C.heading};display:inline-block;margin:0 0 14px;">
        <img src="${escHtml(logo)}" width="28" height="28" alt="Esi" style="display:inline-block;vertical-align:middle;border:0;outline:none;width:28px;height:28px;" />
        <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;font-weight:600;color:${C.heading};vertical-align:middle;margin-left:8px;">Esi</span>
      </a>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">
        ${row("camera", instagram.href, instagram.lead, instagram.label)}
        ${row("globe", blog.href, blog.lead, blog.label)}
        ${row("play", youtube.href, youtube.lead, youtube.label)}
      </table>
      <p style="margin:14px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:11px;line-height:1.5;color:${C.muted};">
        <a href="mailto:${escHtml(ESI_EMAIL.replyTo)}" style="color:${C.link};text-decoration:underline;">${escHtml(ESI_EMAIL.replyTo)}</a>
        &nbsp;·&nbsp;
        <a href="${escHtml(ESI_EMAIL.siteUrl)}" style="color:${C.link};text-decoration:underline;">tryesi.com</a>
      </p>
    </td>
  </tr>
</table>`;
}

export type EsiEmailLayoutInput = {
  /** Small uppercase eyebrow, e.g. "Esi · Thank you" */
  eyebrow: string;
  /** Main headline */
  title: string;
  /** Inner HTML for the body (already escaped where needed) */
  bodyHtml: string;
  /** Sign-off line; default "Esi" */
  signOff?: string;
  /** Include Instagram / blog / YouTube footer (default true for outbound) */
  includeSocial?: boolean;
  /** light = white field + soft gray footer; dark kept for rare internal mail */
  theme?: EsiEmailTheme;
};

/** ESI-branded HTML document. Keep `bodyHtml` short. Default theme is light. */
export function renderEsiEmail(input: EsiEmailLayoutInput): string {
  const theme = input.theme ?? ESI_EMAIL_DEFAULT_THEME;
  const C = palette(theme);
  const signOff = input.signOff ?? "Esi";
  const social = input.includeSocial !== false ? socialFooterHtml(theme) : "";
  const scheme = theme === "dark" ? "dark" : "light";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="${scheme}" />
  <meta name="supported-color-schemes" content="${scheme}" />
  <title>${escHtml(input.title)}</title>
</head>
<body style="margin:0;padding:0;background:${C.pageBg};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.pageBg};">
    <tr>
      <td align="center" style="padding:48px 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:${C.bg};">
          <tr>
            <td style="padding:0 0 16px;">
              ${brandHeaderHtml(theme)}
            </td>
          </tr>
          <tr>
            <td style="padding:0 0 28px;">
              <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:12px;letter-spacing:0.04em;text-transform:uppercase;color:${C.muted};">${escHtml(input.eyebrow)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:${C.text};line-height:1.65;">
              <h1 style="margin:0 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:28px;font-weight:600;line-height:1.25;letter-spacing:-0.02em;color:${C.heading};">${escHtml(input.title)}</h1>
              <div style="font-size:16px;color:${C.text};">
                ${input.bodyHtml}
              </div>
              <p style="margin:28px 0 0;font-size:16px;color:${C.heading};">${escHtml(signOff)}</p>
              ${social}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Append social block to plain-text emails. */
export function withEmailSocialText(body: string): string {
  return `${body.trimEnd()}

-
${emailSocialText()}
`;
}
