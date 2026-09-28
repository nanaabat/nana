/**
 * Readings for the Doud Campus admin sheet.
 * Built only from anonymous counts. No identity fields.
 */

import type { DoudCampusDoudUsage, DoudCampusUsageSummary } from "@/lib/doud-campus/usage-view";

export type PersonReading = {
  why: string;
  gap: string;
  practice: string;
};

export type FunnelStep = {
  step: string;
  count: number;
  share: string;
  why: string;
  practice: string;
};

export type CohortGap = {
  gap: string;
  why: string;
  practice: string;
};

const AMAZON = "Amazon: count who reaches the next step. Do not explain it with a personal profile.";
const APPLE = "Apple: judge whether the core job happened, without a profile of the person.";
const META = "Meta: read taste from II.I more or less, and return from the last activity date.";

function tasteLine(doud: DoudCampusDoudUsage): string | null {
  const { more, less } = doud.ii1;
  if (more + less === 0) return null;
  if (more > less) return `They ask II.I for more of what they see (${more} more, ${less} less).`;
  if (less > more) return `They push II.I away from what they see (${less} less, ${more} more).`;
  return `II.I more and less are even (${more} each).`;
}

function placeLine(doud: DoudCampusDoudUsage): string | null {
  const host = doud.hosts.length > 0;
  const esi = doud.esiTopSurfaces.length > 0;
  if (host && !esi) return "Making stays in the host. Esi is quiet.";
  if (esi && !host) return "Use stays on Esi. The host is quiet.";
  return null;
}

function commandLine(doud: DoudCampusDoudUsage): string | null {
  const top = doud.topCommands[0];
  if (!top) return null;
  return `Most of their making is ${top.label} (${top.count}).`;
}

function joinSentences(parts: Array<string | null>): string {
  return parts.filter((part): part is string => Boolean(part)).join(" ");
}

export function readDoud(doud: DoudCampusDoudUsage): PersonReading {
  const used = Boolean(doud.lastActive);
  const vault = doud.vaults.owned > 0;
  const moment = doud.chronicle.moments > 0;
  const seal = doud.chronicle.seals > 0;
  const land = doud.chronicle.lands > 0;
  const taste = tasteLine(doud);
  const place = placeLine(doud);
  const command = commandLine(doud);

  if (!used) {
    return {
      why: "The account is linked and nothing has been used yet.",
      gap: "First use",
      practice: AMAZON,
    };
  }
  if (!vault) {
    return {
      why: joinSentences([
        moment
          ? "They have a Chronicle moment and no vault of their own."
          : "They have used the product and have not opened a vault.",
        command,
        taste,
        place,
      ]),
      gap: "A vault",
      practice: AMAZON,
    };
  }
  if (!moment) {
    return {
      why: joinSentences([
        "They have a vault and have not left a Chronicle moment.",
        command,
        taste,
        place,
      ]),
      gap: "A Chronicle moment",
      practice: APPLE,
    };
  }
  if (!seal) {
    return {
      why: joinSentences([
        "They build and do not Seal, so the work has no named tip.",
        command,
        taste,
        place,
      ]),
      gap: "A Seal",
      practice: AMAZON,
    };
  }
  if (!land) {
    return {
      why: joinSentences([
        "They Seal and do not Land, so restore is still unproven.",
        command,
        taste,
        place,
      ]),
      gap: "A Land",
      practice: APPLE,
    };
  }

  let gap = "None on the core path";
  if ((doud.doud.wakes > 0 || doud.doud.actions > 0) && doud.doud.lessons === 0) {
    gap = "A finished Doud lesson";
  } else if (doud.ii1.impressions > 0 && doud.ii1.more + doud.ii1.less === 0) {
    gap = "An II.I choice";
  }

  return {
    why: joinSentences(["They reach Land.", command, taste, place]),
    gap,
    practice: META,
  };
}

function share(count: number, linked: number): string {
  if (linked <= 0) return "0 of 0";
  return `${count} of ${linked}`;
}

export function cohortFunnel(summary: DoudCampusUsageSummary): FunnelStep[] {
  const linked = summary.linked;
  const steps: { step: string; count: number; why: string; practice: string }[] = [
    {
      step: "Linked",
      count: linked,
      why: "Accounts that signed the campus terms and have a session.",
      practice: AMAZON,
    },
    {
      step: "Any use",
      count: summary.douds.filter((row) => row.lastActive).length,
      why: "At least one recorded action on Doud or Esi.",
      practice: AMAZON,
    },
    {
      step: "Vault",
      count: summary.douds.filter((row) => row.vaults.owned > 0).length,
      why: "A place the work can live.",
      practice: AMAZON,
    },
    {
      step: "Chronicle moment",
      count: summary.douds.filter((row) => row.chronicle.moments > 0).length,
      why: "The core job started: a moment exists.",
      practice: APPLE,
    },
    {
      step: "Seal",
      count: summary.douds.filter((row) => row.chronicle.seals > 0).length,
      why: "The moment has a name.",
      practice: APPLE,
    },
    {
      step: "Land",
      count: summary.douds.filter((row) => row.chronicle.lands > 0).length,
      why: "They brought a moment back onto the canvas.",
      practice: APPLE,
    },
  ];
  return steps.map((step) => ({ ...step, share: share(step.count, linked) }));
}

export function cohortGaps(summary: DoudCampusUsageSummary): CohortGap[] {
  const gaps: CohortGap[] = [];
  const funnel = cohortFunnel(summary);
  const byStep = new Map(funnel.map((step) => [step.step, step.count]));
  const linked = byStep.get("Linked") ?? 0;
  const used = byStep.get("Any use") ?? 0;
  const vaults = byStep.get("Vault") ?? 0;
  const moments = byStep.get("Chronicle moment") ?? 0;
  const seals = byStep.get("Seal") ?? 0;
  const lands = byStep.get("Land") ?? 0;

  if (summary.unlinked > 0) {
    gaps.push({
      gap: "Signup with no session",
      why: `${summary.unlinked} signed up and have not linked an account, so there is no use to read.`,
      practice: AMAZON,
    });
  }
  if (linked > used) {
    gaps.push({
      gap: "Linked with no use",
      why: `${linked - used} linked accounts have no recorded action.`,
      practice: AMAZON,
    });
  }
  if (used > vaults) {
    gaps.push({
      gap: "Use without a vault",
      why: `${used - vaults} active accounts have no vault.`,
      practice: AMAZON,
    });
  }
  if (vaults > moments) {
    gaps.push({
      gap: "Vault without a moment",
      why: `${vaults - moments} accounts keep a vault and have not left a Chronicle moment.`,
      practice: APPLE,
    });
  }
  if (moments > seals) {
    gaps.push({
      gap: "Moment without a Seal",
      why: `${moments - seals} accounts build and do not name a tip.`,
      practice: AMAZON,
    });
  }
  if (seals > lands) {
    gaps.push({
      gap: "Seal without a Land",
      why: `${seals - lands} accounts name a moment and do not restore it.`,
      practice: APPLE,
    });
  }

  const wakes = summary.douds.reduce((sum, row) => sum + row.doud.wakes, 0);
  const lessons = summary.douds.reduce((sum, row) => sum + row.doud.lessons, 0);
  if (wakes > lessons) {
    gaps.push({
      gap: "Doud called, lesson not finished",
      why: `${wakes} wakes and ${lessons} lessons. Calling Doud is not the same as finishing a lesson.`,
      practice: APPLE,
    });
  }

  const more = summary.liked.ii1More;
  const less = summary.liked.ii1Less;
  if (more + less > 0 && more !== less) {
    gaps.push({
      gap: more > less ? "Taste leans to more" : "Taste leans to less",
      why: `II.I signals are ${more} more and ${less} less.`,
      practice: META,
    });
  }

  const momentTotal = summary.douds.reduce((sum, row) => sum + row.chronicle.moments, 0);
  if (momentTotal > 0 && summary.geometry.indexed === 0) {
    gaps.push({
      gap: "Moments are not in the geometry index",
      why: `${momentTotal} Chronicle moments and no geometry index rows yet.`,
      practice: APPLE,
    });
  }

  return gaps;
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function csvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(csvCell).join(",");
}

function topLabel(rows: { label: string; count: number }[]): string {
  if (!rows.length) return "";
  return rows.map((row) => `${row.label} (${row.count})`).join("; ");
}

export function campusUsageCsv(summary: DoudCampusUsageSummary): string {
  const peopleHeader = [
    "Account",
    "Last activity",
    "Chronicle moments",
    "Echo Seals",
    "Lands",
    "History opens",
    "Forks",
    "Merges",
    "Compares",
    "Vaults",
    "Vault opens",
    "Doud wakes",
    "Doud actions",
    "Doud lessons",
    "Mist",
    "Trace",
    "Desk",
    "II.I posts",
    "II.I likes",
    "II.I saves",
    "II.I impressions",
    "II.I more",
    "II.I less",
    "II.I lines",
    "II.I line loves",
    "Commands",
    "Esi surfaces",
    "Hosts",
    "Why",
    "Gap",
    "How to read it",
  ];
  const people = summary.douds.map((doud) => {
    const reading = readDoud(doud);
    return csvRow([
      doud.label,
      doud.lastActive ? doud.lastActive.slice(0, 16).replace("T", " ") : "",
      doud.chronicle.moments,
      doud.chronicle.seals,
      doud.chronicle.lands,
      doud.chronicle.historyOpens,
      doud.chronicle.forks,
      doud.chronicle.merges,
      doud.chronicle.compares,
      doud.vaults.owned,
      doud.vaults.opens,
      doud.doud.wakes,
      doud.doud.actions,
      doud.doud.lessons,
      doud.mist,
      doud.trace,
      doud.desk,
      doud.ii1.posts,
      doud.ii1.likes,
      doud.ii1.saves,
      doud.ii1.impressions,
      doud.ii1.more,
      doud.ii1.less,
      doud.ii1.lines,
      doud.ii1.lineLoves,
      topLabel(doud.topCommands),
      topLabel(doud.esiTopSurfaces),
      topLabel(doud.hosts),
      reading.why,
      reading.gap,
      reading.practice,
    ]);
  });

  const funnelHeader = csvRow(["Cohort step", "Count", "Share of linked", "Why", "How to read it"]);
  const funnel = cohortFunnel(summary).map((step) =>
    csvRow([step.step, step.count, step.share, step.why, step.practice]),
  );
  const gapHeader = csvRow(["Cohort gap", "Why", "How to read it"]);
  const gaps = cohortGaps(summary).map((gap) => csvRow([gap.gap, gap.why, gap.practice]));

  const lines = [
    csvRow(peopleHeader),
    ...people,
    "",
    funnelHeader,
    ...funnel,
    "",
    gapHeader,
    ...gaps,
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
