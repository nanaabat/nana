"use client";

import { FolderRail } from "@/components/layout/FolderRail";

type LoungeFolderRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
};

/** Beta Lounge mini-folder: same interaction model as Dashboard. */
export function LoungeFolderRail(props: LoungeFolderRailProps) {
  return (
    <FolderRail
      ariaLabel="Beta Lounge"
      backHref="/studio"
      backLabel="Back to Time Machine"
      groups={[
        {
          items: [
            {
              href: "/beta-lounge",
              label: "Lounge",
              isActive: (pathname) =>
                pathname === "/beta-lounge" || pathname.startsWith("/beta-lounge/"),
            },
          ],
        },
      ]}
      userName={props.userName}
      userEmail={props.userEmail}
      planLabel={props.planLabel}
      appVersion={props.appVersion}
      isAdmin={props.isAdmin}
    />
  );
}
