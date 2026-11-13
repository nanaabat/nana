import { FashionHfStill } from "@/components/landing-aba/fashion-collab/FashionHfStill";
import type { CSSProperties } from "react";

type Role = "rhino" | "illustrator";

/**
 * The same couture stills as the dresses film.
 * Rhino holds the realized garment. Illustrator holds the Look I / II / III flats.
 */
export function VerseToolArt({
  role,
  draw,
  landed,
}: {
  role: Role;
  draw: number;
  landed: number;
}) {
  const style = { "--vf-landed": String(landed) } as CSSProperties;
  return (
    <div className={`esi-vf-tool esi-vf-tool--${role}`} style={style}>
      <FashionHfStill variant={role === "rhino" ? "complete" : "dresses"} progress={draw} fit />
      <span className="esi-vf-tool__label">{role === "rhino" ? "Garment form" : "Look I · II · III"}</span>
      <span className="esi-vf-tool__mark">
        <span />
        {role === "rhino" ? "hem" : "sleeve"}
      </span>
    </div>
  );
}

/** Vault keeps both the form and the drawings once the tools have shared them. */
export function VerseVaultArt({
  form,
  flats,
}: {
  form: number;
  flats: number;
}) {
  return (
    <div className="esi-vf-vault">
      <p className="esi-vf-vault__kicker">Vault</p>
      <div className="esi-vf-vault__keep" style={{ opacity: form }}>
        <FashionHfStill variant="complete" progress={1} fit />
      </div>
      <div className="esi-vf-vault__keep" style={{ opacity: flats }}>
        <FashionHfStill variant="dresses" progress={1} fit />
      </div>
    </div>
  );
}
