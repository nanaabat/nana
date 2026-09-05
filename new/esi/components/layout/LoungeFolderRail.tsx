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
      ariaLabel="Lounge utilities"
      backHref="/explore/line?surface=inbox&folder=lounge"
      backLabel="Back to Line"
      groups={[
        {
          items: [
            {
              href: "/beta-lounge?view=book",
              label: "Book help",
              isActive: (pathname) => pathname.startsWith("/beta-lounge"),
            },
            {
              href: "/beta-lounge?view=kit",
              label: "Beta kit",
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
