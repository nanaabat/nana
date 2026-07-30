"use client";

import { TimeMachineOpening } from "@/components/studio/TimeMachineOpening";
import { TIME_MACHINE_STUDIO } from "@/lib/copy/time-machine";
import type { ProjectWithMeta } from "@/types/project";

type TimeMachineIgnitionProps = {
  variant: "no-vault" | "awaiting-save" | "awaiting-history";
  project?: ProjectWithMeta | null;
};

const { ignition } = TIME_MACHINE_STUDIO;

export function TimeMachineIgnition({ variant, project }: TimeMachineIgnitionProps) {
  if (variant === "awaiting-history" && project) {
    const cfg = ignition.awaitingHistory;
    return (
      <TimeMachineOpening
        mode="ignite-awaiting"
        stamp="ready"
        dialAnimate={false}
        subtitle={cfg.subtitle(project.title)}
        activePathIndex={cfg.activePath}
        primaryCta={{ label: cfg.primaryCta, href: `/projects/${project.id}#connect` }}
        secondaryCta={{ label: cfg.secondaryCta, href: cfg.secondaryHref(project.id) }}
        showTertiary
      />
    );
  }

  const isAwaiting = variant === "awaiting-save";

  if (isAwaiting && project) {
    const cfg = ignition.awaitingSave;
    return (
      <TimeMachineOpening
        mode="ignite-awaiting"
        stamp="ready"
        dialAnimate={false}
        subtitle={cfg.subtitle(project.title)}
        activePathIndex={cfg.activePath}
        primaryCta={{ label: cfg.primaryCta, href: `/projects/${project.id}` }}
        secondaryCta={{ label: cfg.secondaryCta, href: cfg.secondaryHref }}
        showTertiary
      />
    );
  }

  const cfg = ignition.noVault;
  return (
    <TimeMachineOpening
      mode="ignite-no-vault"
      stamp="v00"
      dialAnimate
      subtitle={cfg.subtitle}
      activePathIndex={cfg.activePath}
      primaryCta={{ label: cfg.primaryCta, href: "/projects/new" }}
      secondaryCta={{ label: cfg.secondaryCta, href: cfg.secondaryHref }}
      showTertiary
    />
  );
}
