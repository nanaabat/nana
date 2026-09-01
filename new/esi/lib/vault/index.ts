export {
  buildVaultCoreModelPayload,
  ESI_VAULT_TAGLINE,
  LINE_VS_THREAD,
  SEAL_IMMUTABILITY,
  TEROS_VAULT_PROCESS,
  VAULT_IDENTITY,
  VAULT_INVARIANTS,
  VAULT_OBJECTS,
  VAULT_STACK,
  type VaultCoreModelPayload,
  type VaultStackLayerId,
} from "@/lib/vault/core-model";

export {
  ensureCanonicalVaultLink,
  getCanonicalVaultId,
  requireCanonicalVaultId,
  type VaultIdentity,
} from "@/lib/vault/resolve-vault-id";

export {
  echoSheetBindPayload,
  parseSheetThreadInput,
  ECHO_SHEET_THREAD_COPY,
  type ParsedSheetThreadInput,
} from "@/lib/vault/sheet-thread";
