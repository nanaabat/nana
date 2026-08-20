/** Aba OS: Esi phone runtime for II.I on iPhone and Android hosts. */

export const ABA_OS = {
  name: "Aba OS",
  id: "aba-os",
} as const;

export const II1_PRODUCT = {
  mark: "II.I",
  phone: {
    label: "II.I Phone",
    id: "ii1-phone",
  },
} as const;

export type AbaOsHost = "ios" | "android" | "other";

export function abaOsHostFromUserAgent(ua: string): AbaOsHost {
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "other";
}

export function isAbaOsStandaloneDisplay(opts: {
  displayModeStandalone: boolean;
  iosNavigatorStandalone: boolean;
}): boolean {
  return Boolean(opts.displayModeStandalone || opts.iosNavigatorStandalone);
}
