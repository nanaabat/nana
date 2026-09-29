"use client";

import { createContext, useContext } from "react";

export type WorkspaceProducts = {
  /** Beta, paid models, or admin: CAD installer. */
  showDood: boolean;
  /** Campus ring is open, or this person is an admin. */
  showDoudCampus: boolean;
  /** esi-test / local: Orwrd, Mist, Inum in the Models folder. */
  extraDoudModels: boolean;
};

const DEFAULT: WorkspaceProducts = { showDood: false, showDoudCampus: false, extraDoodModels: false };

const WorkspaceProductsContext = createContext<WorkspaceProducts>(DEFAULT);

export function WorkspaceProductsProvider({
  value,
  children,
}: {
  value: WorkspaceProducts;
  children: React.ReactNode;
}) {
  return (
    <WorkspaceProductsContext.Provider value={value}>{children}</WorkspaceProductsContext.Provider>
  );
}

export function useWorkspaceProducts(): WorkspaceProducts {
  return useContext(WorkspaceProductsContext);
}
