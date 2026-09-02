import { describe, expect, it } from "vitest";
import {
  DM_BODY_ENC_PREFIX,
  decryptDmBody,
  decryptDmBodyForPreview,
  encryptDmBody,
  isEncryptedDmBody,
  isE2eEncryptedBody,
} from "@/lib/chat/dm-crypto";
import { E2E_BODY_PREFIX } from "@/lib/chat/e2e-envelope";

describe("dm / e2e envelopes", () => {
  it("does not re-wrap client E2E ciphertext", () => {
    const e2e = `${E2E_BODY_PREFIX}abc.def`;
    expect(encryptDmBody(e2e)).toBe(e2e);
    expect(isE2eEncryptedBody(e2e)).toBe(true);
    expect(decryptDmBody(e2e)).toBe(e2e);
    expect(decryptDmBodyForPreview(e2e)).toBe("Encrypted Line");
  });

  it("round-trips server enc:v1 when a key is available", () => {
    const plain = "vault note about canopy";
    const stored = encryptDmBody(plain);
    if (!isEncryptedDmBody(stored)) {
      // Local env without encryption key: plaintext pass-through is ok.
      expect(stored).toBe(plain);
      return;
    }
    expect(stored.startsWith(DM_BODY_ENC_PREFIX)).toBe(true);
    expect(decryptDmBody(stored)).toBe(plain);
  });
});
