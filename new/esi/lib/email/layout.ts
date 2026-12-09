/**
 * Shared ESI outbound email shell: light, airy, on-brand.
 * Inspired by clean product mail (white field, soft gray footer, black CTA).
 * No signature orange; no near-black full-bleed background.
 *
 * Keep body copy concise; social lives only in the footer island.
 */

import { appOriginForSite, isDoudDeployment, productReplyTo } from "@/lib/config/doud-domain-env";
import { ESI_MAIN_WEB_URL, resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import { ESI_SIGNATURE } from "@/lib/copy/brand";
import { ESI_EMAIL_LOGO_CONTENT_ID } from "@/lib/email/esi-logo-inline";

function emailSiteUrl(): string {
  if (isDoudDeployment()) return appOriginForSite();
  return resolveMarketingAppOrigin(process.env.NEXT_PUBLIC_APP_URL) || ESI_MAIN_WEB_URL;
}

export const ESI_EMAIL = {
  fromLabel: "Esi",
  get replyTo() {
    return productReplyTo();
  },
  get siteUrl() {
    return emailSiteUrl();
  },
  /** Kept for callers; shell no longer paints this as a chrome accent. */
  signature: ESI_SIGNATURE.hex,
  /**
   * Hosted fallback if a client ignores CID. Prefer cid:esi-logo@tryesi (attached by sendResendEmail).
   * Black isometric e on transparent (readable on the light shell).
   */
  logoUrl: `${ESI_MAIN_WEB_URL}/brand/esi-e-iso-transparent-dark.png`,
  logoCid: `cid:${ESI_EMAIL_LOGO_CONTENT_ID}`,
  social: {
    explore: {
      line: "Get seen and browse other creatives on Explore",
      href: `${ESI_MAIN_WEB_URL}/explore`,
    },
    instagram: {
      /** Full footer line (benefit copy + handle). */
      line: "New features and connect with users @esi.ii.i",
      href: "https://www.instagram.com/esi.ii.i/",
    },
    blog: {
      line: "Travel through team thoughts",
      href: `${ESI_MAIN_WEB_URL}/time-travel`,
    },
    youtube: {
      line: "How to use videos here",
      href: "https://www.youtube.com/@tryesi",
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
  const { explore, instagram, blog, youtube } = ESI_EMAIL.social;
  return `${explore.line} · ${instagram.line} · ${blog.line} · ${youtube.line}
${explore.href}
${instagram.href}
${blog.href}
${youtube.href}`;
}

/**
 * Inline CID logo (attached by sendResendEmail). Survives remote-image blocking.
 * White plate behind the black mark so force-dark clients still show a mark.
 */
function brandLogoImg(size: number): string {
  return `<img src="${escHtml(ESI_EMAIL.logoCid)}" width="${size}" height="${size}" alt="Esi" style="display:block;border:0;outline:none;width:${size}px;height:${size}px;background:#ffffff;" />`;
}

function brandHeaderHtml(theme: EsiEmailTheme): string {
  const C = palette(theme);
  // White plate keeps the black mark visible if a client force-darkens the page.
  return `<a href="${escHtml(ESI_EMAIL.siteUrl)}" style="text-decoration:none;color:${C.heading};display:inline-block;background:#ffffff;padding:6px;border-radius:8px;">
  ${brandLogoImg(32)}
</a>`;
}

function siteHref(href: string): string {
  if (!isDoudDeployment()) return href;
  return href.replace(/https:\/\/(www\.)?(esixvv|tryesi)\.com/gi, emailSiteUrl());
}

function socialFooterHtml(theme: EsiEmailTheme): string {
  const C = palette(theme);
  const doudMail = isDoudDeployment();
  const explore = doudMail
    ? { href: emailSiteUrl(), line: "Doud" }
    : ESI_EMAIL.social.explore;
  const instagram = doudMail
    ? { href: "https://instagram.com/wedoudin", line: "Instagram @wedoudin" }
    : ESI_EMAIL.social.instagram;
  const blog = doudMail
    ? { href: "https://ii.tryesi.com/u/doud", line: "II.I @doud" }
    : ESI_EMAIL.social.blog;
  const youtube = doudMail
    ? { href: "https://vault.tryesi.com/u/doud", line: "Vault @doud" }
    : ESI_EMAIL.social.youtube;

  const row = (href: string, line: string) =>
    `<tr>
      <td style="padding:0 0 8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:12px;line-height:1.5;color:${C.muted};">
        <a href="${escHtml(href)}" style="color:${C.soft};text-decoration:none;">${escHtml(line)}</a>
      </td>
    </tr>`;

  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:32px 0 0;width:100%;background:${C.footerBg};border-radius:14px;">
  <tr>
    <td style="padding:22px 20px 18px;">
      <a href="${escHtml(ESI_EMAIL.siteUrl)}" style="text-decoration:none;display:inline-block;margin:0 0 14px;background:#ffffff;padding:6px;border-radius:8px;">
        ${brandLogoImg(28)}
      </a>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">
        ${row(siteHref(explore.href), explore.line)}
        ${row(siteHref(instagram.href), instagram.line)}
        ${row(siteHref(blog.href), blog.line)}
        ${row(siteHref(youtube.href), youtube.line)}
      </table>
      <p style="margin:14px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:11px;line-height:1.5;color:${C.muted};">
        <a href="mailto:${escHtml(ESI_EMAIL.replyTo)}" style="color:${C.link};text-decoration:underline;">${escHtml(ESI_EMAIL.replyTo)}</a>
        &nbsp;·&nbsp;
        <a href="${escHtml(ESI_EMAIL.siteUrl)}" style="color:${C.link};text-decoration:underline;">${escHtml(isDoudDeployment() ? "wedoudin.com" : "tryesi.com")}</a>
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
  /** Include Explore / Instagram / blog / YouTube footer (default true for outbound) */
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
