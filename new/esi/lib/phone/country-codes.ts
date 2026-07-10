/** Country dial codes for beta phone collection. */

export type PhoneCountry = {
  code: string;
  dial: string;
  label: string;
  /** Expected national number length (min-max digits after country code). */
  nationalMin: number;
  nationalMax: number;
};

export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  { code: "US", dial: "+1", label: "United States (+1)", nationalMin: 10, nationalMax: 10 },
  { code: "CA", dial: "+1", label: "Canada (+1)", nationalMin: 10, nationalMax: 10 },
  { code: "GB", dial: "+44", label: "United Kingdom (+44)", nationalMin: 9, nationalMax: 10 },
  { code: "GH", dial: "+233", label: "Ghana (+233)", nationalMin: 9, nationalMax: 9 },
  { code: "NG", dial: "+234", label: "Nigeria (+234)", nationalMin: 8, nationalMax: 10 },
  { code: "KE", dial: "+254", label: "Kenya (+254)", nationalMin: 9, nationalMax: 9 },
  { code: "ZA", dial: "+27", label: "South Africa (+27)", nationalMin: 9, nationalMax: 9 },
  { code: "IN", dial: "+91", label: "India (+91)", nationalMin: 10, nationalMax: 10 },
  { code: "AU", dial: "+61", label: "Australia (+61)", nationalMin: 9, nationalMax: 9 },
  { code: "DE", dial: "+49", label: "Germany (+49)", nationalMin: 6, nationalMax: 13 },
  { code: "FR", dial: "+33", label: "France (+33)", nationalMin: 9, nationalMax: 9 },
  { code: "NL", dial: "+31", label: "Netherlands (+31)", nationalMin: 9, nationalMax: 9 },
  { code: "IE", dial: "+353", label: "Ireland (+353)", nationalMin: 7, nationalMax: 9 },
  { code: "MX", dial: "+52", label: "Mexico (+52)", nationalMin: 10, nationalMax: 10 },
  { code: "BR", dial: "+55", label: "Brazil (+55)", nationalMin: 10, nationalMax: 11 },
  { code: "JP", dial: "+81", label: "Japan (+81)", nationalMin: 9, nationalMax: 10 },
  { code: "KR", dial: "+82", label: "South Korea (+82)", nationalMin: 8, nationalMax: 10 },
  { code: "SG", dial: "+65", label: "Singapore (+65)", nationalMin: 8, nationalMax: 8 },
  { code: "AE", dial: "+971", label: "UAE (+971)", nationalMin: 8, nationalMax: 9 },
  { code: "OTHER", dial: "+", label: "Other (enter full number)", nationalMin: 8, nationalMax: 15 },
] as const;

export function getPhoneCountry(code: string): PhoneCountry {
  return PHONE_COUNTRIES.find((c) => c.code === code) ?? PHONE_COUNTRIES[0]!;
}

/** Digits only from national input; strip leading 0 for most international formats. */
export function normalizeNationalNumber(raw: string, countryCode: string): string {
  let digits = raw.replace(/\D/g, "");
  const country = getPhoneCountry(countryCode);
  if (country.code !== "US" && country.code !== "CA" && country.code !== "OTHER") {
    if (digits.startsWith("0")) digits = digits.slice(1);
  }
  return digits;
}

export function composeE164(countryCode: string, nationalRaw: string): string | null {
  const country = getPhoneCountry(countryCode);
  const national = normalizeNationalNumber(nationalRaw, countryCode);

  if (country.code === "OTHER") {
    // User may paste full international number with or without +
    const all = nationalRaw.replace(/[^\d+]/g, "");
    const digits = all.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15) return null;
    return `+${digits}`;
  }

  if (national.length < country.nationalMin || national.length > country.nationalMax) {
    return null;
  }

  // Avoid double country code if user typed it in the national field
  const dialDigits = country.dial.replace(/\D/g, "");
  if (national.startsWith(dialDigits) && national.length > country.nationalMax) {
    return `+${national}`;
  }

  return `${country.dial}${national}`;
}

export function isValidPhoneParts(countryCode: string, nationalRaw: string): boolean {
  return composeE164(countryCode, nationalRaw) != null;
}
