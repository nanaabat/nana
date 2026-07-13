/** @deprecated Re-exports from orwd-setup-model.ts */
export {
  OOO_ORWD_SETUP_MODEL_ID,
  OOO_ORWD_SETUP_CONFIG_BASENAME,
  OOO_ORWD_SETUP,
  buildOrwdSetupConfig,
  buildOrwdSetupModelManifest,
  OOO_ORWD_SETUP_MODEL_ID as OOO_FORWARD_SETUP_MODEL_ID,
  OOO_ORWD_SETUP_CONFIG_BASENAME as OOO_FORWARD_SETUP_CONFIG_BASENAME,
  OOO_ORWD_SETUP as OOO_FORWARD_SETUP,
  buildOrwdSetupConfig as buildForwardSetupConfig,
  buildOrwdSetupModelManifest as buildForwardSetupModelManifest,
} from "@/lib/ooo/orwd-setup-model";

export type {
  OooOrwdSetupModelId,
  OrwdSetupConfig,
  OooOrwdSetupModelId as OooForwardSetupModelId,
  OrwdSetupConfig as ForwardSetupConfig,
} from "@/lib/ooo/orwd-setup-model";
