/**
 * Shared ESI outbound email shell: dark, short, on-brand.
 * Keep body copy concise; social lives only in the footer.
 *
 * Theme: black bg → white text/icons; white bg → black text/icons.
 */

import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";
import { ESI_SIGNATURE } from "@/lib/copy/brand";

export const ESI_EMAIL = {
  fromLabel: "Esi",
  replyTo: "admin@tryesi.com",
  siteUrl: ESI_MAIN_WEB_URL,
  signature: ESI_SIGNATURE.hex,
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

type EmailPalette = {
  bg: string;
  text: string;
  heading: string;
  muted: string;
  soft: string;
  line: string;
  buttonBg: string;
  buttonText: string;
  icon: string;
  accent: string;
};

function palette(theme: EsiEmailTheme): EmailPalette {
  if (theme === "light") {
    return {
      bg: "#ffffff",
      text: "#1a1a1a",
      heading: "#0a0a0a",
      muted: "#666666",
      soft: "#1a1a1a",
      line: "#e5e5e5",
      buttonBg: "#0a0a0a",
      buttonText: "#ffffff",
      icon: "#0a0a0a",
      accent: ESI_SIGNATURE.hex,
    };
  }
  return {
    bg: "#0c0c0c",
    text: "#f2f2f2",
    heading: "#ffffff",
    muted: "#9a9a9a",
    soft: "#ffffff",
    line: "#2a2a2a",
    buttonBg: "#2a2a2a",
    buttonText: "#ffffff",
    icon: "#ffffff",
    accent: ESI_SIGNATURE.hex,
  };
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

export function emailCta(href: string, label: string, theme: EsiEmailTheme = "dark"): string {
  const C = palette(theme);
  return `<a href="${escHtml(href)}" style="display:inline-block;background:${C.buttonBg};color:${C.buttonText};text-decoration:none;padding:12px 20px;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px;letter-spacing:0.02em;">${escHtml(label)}</a>`;
}

export function emailSocialText(): string {
  const { instagram, blog, youtube } = ESI_EMAIL.social;
  return `${instagram.lead} ${instagram.label} · ${blog.lead} ${blog.label} · ${youtube.lead} ${youtube.label}
${instagram.href}
${blog.href}
${youtube.href}`;
}

function socialFooterHtml(theme: EsiEmailTheme): string {
  const C = palette(theme);
  const { instagram, blog, youtube } = ESI_EMAIL.social;

  const row = (kind: "camera" | "globe" | "play", href: string, lead: string, label: string) =>
    `<tr>
      <td style="padding:0 0 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:12px;line-height:1.5;color:${C.muted};">
        <a href="${escHtml(href)}" style="color:${C.soft};text-decoration:none;">
          ${iconImg(kind, C.icon)}&nbsp;&nbsp;${escHtml(lead)} ${escHtml(label)}
        </a>
      </td>
    </tr>`;

  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 0;padding-top:20px;border-top:1px solid ${C.line};width:100%;">
  ${row("camera", instagram.href, instagram.lead, instagram.label)}
  ${row("globe", blog.href, blog.lead, blog.label)}
  ${row("play", youtube.href, youtube.lead, youtube.label)}
</table>`;
}

export type EsiEmailLayoutInput = {
  /** Small uppercase eyebrow, e.g. "Esi · Thank you" */
  eyebrow: string;
  /** Main serif headline */
  title: string;
  /** Inner HTML for the body (already escaped where needed) */
  bodyHtml: string;
  /** Sign-off line; default "Esi" */
  signOff?: string;
  /** Include Instagram / blog / YouTube footer (default true for outbound) */
  includeSocial?: boolean;
  /** dark = black bg + white icons; light = white bg + black icons */
  theme?: EsiEmailTheme;
};

/** ESI-branded HTML document. Keep `bodyHtml` short. Default theme is dark. */
export function renderEsiEmail(input: EsiEmailLayoutInput): string {
  const theme = input.theme ?? "dark";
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
<body style="margin:0;padding:0;background:${C.bg};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
          <tr>
            <td style="padding:0 0 20px;border-bottom:2px solid ${C.accent};">
              <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:${C.muted};">${escHtml(input.eyebrow)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 0 0;font-family:Georgia,'Times New Roman',serif;color:${C.text};line-height:1.65;">
              <h1 style="margin:0 0 20px;font-size:28px;font-weight:500;line-height:1.25;color:${C.heading};">${escHtml(input.title)}</h1>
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
