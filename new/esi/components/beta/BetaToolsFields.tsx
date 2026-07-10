"use client";

import {
  BETA_CAD_SOFTWARES,
  BETA_VERSIONING_TOOLS,
  type BetaCadSoftwareId,
  type BetaVersioningToolId,
} from "@/lib/beta/design-tools";
import { betaProgramCopy } from "@/lib/pricing/beta-program";

type Props = {
  cadSoftwares: BetaCadSoftwareId[];
  versioningTools: BetaVersioningToolId[];
  toolsOther: string;
  onCadChange: (next: BetaCadSoftwareId[]) => void;
  onVersioningChange: (next: BetaVersioningToolId[]) => void;
  onToolsOtherChange: (next: string) => void;
  disabled?: boolean;
};

function toggleId<T extends string>(list: T[], id: T): T[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Shared CAD + versioning multi-select used on /beta and /join-beta. */
export function BetaToolsFields({
  cadSoftwares,
  versioningTools,
  toolsOther,
  onCadChange,
  onVersioningChange,
  onToolsOtherChange,
  disabled = false,
}: Props) {
  const needsOtherText =
    cadSoftwares.includes("other") || versioningTools.includes("other");

  return (
    <>
      <p className="esi-beta-program__step-lede">{betaProgramCopy.toolsLede}</p>

      <fieldset className="esi-beta-program__fieldset" disabled={disabled}>
        <legend className="esi-beta-program__legend">{betaProgramCopy.cadLabel}</legend>
        <p className="esi-beta-program__hint">{betaProgramCopy.cadHint}</p>
        <div className="esi-beta-program__chips" role="group" aria-label={betaProgramCopy.cadLabel}>
          {BETA_CAD_SOFTWARES.map((tool) => {
            const selected = cadSoftwares.includes(tool.id);
            return (
              <button
                key={tool.id}
                type="button"
                className={`esi-beta-program__chip${selected ? " is-selected" : ""}`}
                aria-pressed={selected}
                onClick={() => onCadChange(toggleId(cadSoftwares, tool.id))}
              >
                {tool.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="esi-beta-program__fieldset" disabled={disabled}>
        <legend className="esi-beta-program__legend">{betaProgramCopy.versioningLabel}</legend>
        <p className="esi-beta-program__hint">{betaProgramCopy.versioningHint}</p>
        <div
          className="esi-beta-program__chips"
          role="group"
          aria-label={betaProgramCopy.versioningLabel}
        >
          {BETA_VERSIONING_TOOLS.map((tool) => {
            const selected = versioningTools.includes(tool.id);
            return (
              <button
                key={tool.id}
                type="button"
                className={`esi-beta-program__chip${selected ? " is-selected" : ""}`}
                aria-pressed={selected}
                onClick={() => {
                  if (tool.id === "none") {
                    onVersioningChange(versioningTools.includes("none") ? [] : ["none"]);
                    return;
                  }
                  const withoutNone = versioningTools.filter((id) => id !== "none");
                  onVersioningChange(toggleId(withoutNone, tool.id));
                }}
              >
                {tool.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {needsOtherText || toolsOther ? (
        <label className="esi-careers-field">
          <span className="esi-careers-field__label">{betaProgramCopy.toolsOtherLabel}</span>
          <textarea
            value={toolsOther}
            onChange={(e) => onToolsOtherChange(e.target.value)}
            placeholder={betaProgramCopy.toolsOtherPlaceholder}
            className="esi-careers-field__input esi-beta-program__textarea"
            rows={3}
            maxLength={500}
            disabled={disabled}
          />
        </label>
      ) : null}
    </>
  );
}
