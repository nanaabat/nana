"use client";

import { PHONE_COUNTRIES, getPhoneCountry } from "@/lib/phone/country-codes";

type Props = {
  countryCode: string;
  nationalNumber: string;
  onCountryChange: (code: string) => void;
  onNationalChange: (value: string) => void;
  label?: string;
  hint?: string;
  id?: string;
};

export function PhoneCountryInput({
  countryCode,
  nationalNumber,
  onCountryChange,
  onNationalChange,
  label = "Mobile number",
  hint,
  id = "phone",
}: Props) {
  const country = getPhoneCountry(countryCode);
  const isOther = country.code === "OTHER";

  return (
    <div className="esi-phone-field">
      <span className="esi-careers-field__label">{label}</span>
      <div className="esi-phone-field__row">
        <label className="esi-phone-field__country" htmlFor={`${id}-country`}>
          <span className="sr-only">Country code</span>
          <select
            id={`${id}-country`}
            className="esi-careers-field__input esi-phone-field__select"
            value={countryCode}
            onChange={(e) => onCountryChange(e.target.value)}
          >
            {PHONE_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="esi-phone-field__national" htmlFor={`${id}-national`}>
          <span className="sr-only">{isOther ? "Full phone number" : "Phone number"}</span>
          <div className="esi-phone-field__national-wrap">
            {!isOther ? (
              <span className="esi-phone-field__dial" aria-hidden>
                {country.dial}
              </span>
            ) : null}
            <input
              id={`${id}-national`}
              className="esi-careers-field__input esi-phone-field__input"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={nationalNumber}
              onChange={(e) => onNationalChange(e.target.value)}
              placeholder={isOther ? "+233 24 000 0000" : "555 555 5555"}
              required
            />
          </div>
        </label>
      </div>
      {hint ? <p className="esi-beta-program__hint">{hint}</p> : null}
    </div>
  );
}
