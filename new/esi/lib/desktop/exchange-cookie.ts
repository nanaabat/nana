import { isPreviewDeployment, isProductionDeployment } from "@/lib/config/deployment-env";

/** Shared desktop auth handoff cookie — HttpOnly only; never set without pending exchange. */

export const DESKTOP_EXCHANGE_COOKIE = "esi_desktop_exchange_key_hash";
export const DESKTOP_EXCHANGE_COOKIE_MAX_AGE_SEC = 30 * 60;

export type DesktopExchangeCookieOptions = {
  path: string;
  maxAge: number;
  sameSite: "lax";
  secure: boolean;
  httpOnly: true;
};

export function desktopExchangeCookieOptions(secure: boolean): DesktopExchangeCookieOptions {
  return {
    path: "/",
    maxAge: DESKTOP_EXCHANGE_COOKIE_MAX_AGE_SEC,
    sameSite: "lax",
    secure,
    httpOnly: true,
  };
}

export function isDesktopExchangeCookieSecure(requestUrlOrEnv?: string): boolean {
  if (process.env.NODE_ENV === "production") return true;
  if (isProductionDeployment() || isPreviewDeployment()) {
    return true;
  }
  if (requestUrlOrEnv) {
    try {
      return new URL(requestUrlOrEnv).protocol === "https:";
    } catch {
      /* ignore */
    }
  }
  return false;
}
