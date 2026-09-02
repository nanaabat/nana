/** Shared E2E envelope markers (safe for browser + server). */

export const E2E_BODY_PREFIX = "e2e:v1:";

export function isE2eEncryptedBody(stored: string): boolean {
  return stored.startsWith(E2E_BODY_PREFIX);
}
