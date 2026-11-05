import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AbaLanding } from "@/components/landing-aba/AbaLanding";
import {
  LANDING_ARCS,
  LANDING_ARC_LABEL,
  LandingArcSwitch,
  type LandingArc,
} from "@/components/landing-aba/landing-arcs";
import { LandingThemeSync } from "@/components/landing/LandingThemeSync";
import { getServerLandingTheme } from "@/lib/theme/resolve-server-landing-theme";
import "./landing-arcs.css";

type ArcPageProps = {
  params: Promise<{ arc: string }>;
  searchParams: Promise<{ "esi-theme"?: string }>;
};

function isLandingArc(value: string): value is LandingArc {
  return (LANDING_ARCS as readonly string[]).includes(value);
}

export async function generateMetadata({ params }: ArcPageProps): Promise<Metadata> {
  const { arc } = await params;
  const label = isLandingArc(arc) ? LANDING_ARC_LABEL[arc] : "Arc";
  return {
    title: `Doud · ${label} arc`,
    description: "Local study of the landing story order. Not live.",
    robots: { index: false, follow: false },
  };
}

/**
 * Local look. Open /dev/arc/current, /dev/arc/story, /dev/arc/rewind.
 * `/` stays on the live order and redirects signed-in visitors, so compare here.
 */
export default async function LandingArcPage({ params, searchParams }: ArcPageProps) {
  const { arc } = await params;
  if (!isLandingArc(arc)) notFound();
  const query = await searchParams;
  const serverTheme = await getServerLandingTheme(query["esi-theme"] ?? null);

  return (
    <>
      <AbaLanding arc={arc} theme={serverTheme} />
      <LandingArcSwitch active={arc} />
      <LandingThemeSync serverTheme={serverTheme} />
    </>
  );
}
