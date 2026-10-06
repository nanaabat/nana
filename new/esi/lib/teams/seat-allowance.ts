/** What one paid seat includes. The invoice quantity is the number of seats. */

export const SEAT_STORAGE_BYTES = 50 * 1024 * 1024 * 1024;
export const SEAT_GEOMETRY_BUILDS = 500;
/** $0.20 per extra GiB, rounded up to the next cent. */
export const STORAGE_OVERAGE_CENTS_PER_GIB = 20;
/** $0.10 for each geometry build past the included pool. */
export const GEOMETRY_OVERAGE_CENTS = 10;

export const MEMORY_SURFACES = ["vault", "ii1", "doud", "line", "office_hours"] as const;
export type MemorySurface = (typeof MEMORY_SURFACES)[number];

const CIPHER = /^(e2e:v1:|enc:v1:)/i;

export function seatPool(seats: number): { storageBytes: number; geometryBuilds: number } {
  const count = Math.max(0, Math.floor(Number(seats) || 0));
  return {
    storageBytes: count * SEAT_STORAGE_BYTES,
    geometryBuilds: count * SEAT_GEOMETRY_BUILDS,
  };
}

export function assertStorageRoom(input: {
  seats: number;
  usedBytes: number;
  addingBytes: number;
}): { ok: true } | { ok: false; message: string } {
  const pool = seatPool(input.seats);
  const next = Math.max(0, input.usedBytes) + Math.max(0, input.addingBytes);
  if (input.seats > 0 && next > pool.storageBytes) {
    return { ok: false, message: "Company storage is full. Add a seat on the invoice." };
  }
  return { ok: true };
}

export function assertGeometryRoom(input: {
  seats: number;
  usedBuilds: number;
}): { ok: true } | { ok: false; message: string } {
  const pool = seatPool(input.seats);
  if (input.seats > 0 && input.usedBuilds >= pool.geometryBuilds) {
    return { ok: false, message: "Geometry builds for this period are used. Add a seat on the invoice." };
  }
  return { ok: true };
}

export function isCiphertext(value: string | null | undefined): boolean {
  return CIPHER.test(String(value || "").trim());
}

export function memoryEventDraft(input: {
  surface: string;
  action: string;
  projectId?: string | null;
  byteSize?: number | null;
  note?: string | null;
}):
  | {
      ok: true;
      event: {
        surface: MemorySurface;
        action: string;
        projectId: string | null;
        byteSize: number | null;
      };
    }
  | { ok: false; message: string } {
  const surface = String(input.surface || "").trim() as MemorySurface;
  if (!(MEMORY_SURFACES as readonly string[]).includes(surface)) {
    return { ok: false, message: "Unknown memory surface." };
  }
  if (isCiphertext(input.note) || isCiphertext(input.action) || isCiphertext(input.projectId)) {
    return { ok: false, message: "Encrypted Line text is not stored in memory." };
  }
  const action = String(input.action || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "")
    .slice(0, 40);
  if (!action) return { ok: false, message: "Memory needs an action." };
  const projectId = String(input.projectId || "").trim();
  const bytes = Number(input.byteSize);
  return {
    ok: true,
    event: {
      surface,
      action,
      projectId: projectId && projectId.length <= 80 ? projectId : null,
      byteSize: Number.isFinite(bytes) && bytes >= 0 ? Math.round(bytes) : null,
    },
  };
}

/** Bytes or builds in this write that sit above the included pool. */
export function billableSlice(included: number, used: number, adding: number): number {
  const before = Math.max(0, used - included);
  const after = Math.max(0, used + Math.max(0, adding) - included);
  return Math.max(0, after - before);
}

export function storageInvoiceLine(input: {
  seats: number;
  usedBytes: number;
  addingBytes: number;
}): { extraBytes: number; cents: number } {
  if (input.seats <= 0) return { extraBytes: 0, cents: 0 };
  const extraBytes = billableSlice(seatPool(input.seats).storageBytes, input.usedBytes, input.addingBytes);
  if (extraBytes <= 0) return { extraBytes: 0, cents: 0 };
  const gib = 1024 * 1024 * 1024;
  const cents = Math.max(1, Math.ceil((extraBytes / gib) * STORAGE_OVERAGE_CENTS_PER_GIB));
  return { extraBytes, cents };
}

export function geometryInvoiceLine(input: {
  seats: number;
  usedBuilds: number;
}): { extraBuilds: number; cents: number } {
  if (input.seats <= 0) return { extraBuilds: 0, cents: 0 };
  if (input.usedBuilds < seatPool(input.seats).geometryBuilds) return { extraBuilds: 0, cents: 0 };
  return { extraBuilds: 1, cents: GEOMETRY_OVERAGE_CENTS };
}

/**
 * Team vault files already stored, plus memory bytes that are not those same vault files.
 * A vault push updates the vault byte count, so that push is not added a second time.
 */
export function meteredStorageBytes(input: {
  vaults: { id: string; bytes: number }[];
  memory: { surface: string; projectId: string | null; byteSize: number | null }[];
}): number {
  const attached = new Set(input.vaults.map((vault) => vault.id));
  const vaultTotal = input.vaults.reduce((sum, vault) => sum + Math.max(0, Number(vault.bytes) || 0), 0);
  const extra = input.memory.reduce((sum, row) => {
    const bytes = Math.max(0, Number(row.byteSize) || 0);
    if (row.surface === "vault" && row.projectId && attached.has(row.projectId)) return sum;
    return sum + bytes;
  }, 0);
  return vaultTotal + extra;
}

/**
 * A shape copy is made only after the person says yes.
 * A team or company seat also needs that organization's yes.
 */
export function shapeCopyAllowed(input: {
  personAllows: boolean;
  onOrgSeat: boolean;
  orgAllows: boolean;
}): { ok: true } | { ok: false; message: string } {
  if (!input.personAllows) {
    return { ok: false, message: "A shape copy needs the person's yes." };
  }
  if (input.onOrgSeat && !input.orgAllows) {
    return { ok: false, message: "A shape copy on a seat needs the company yes." };
  }
  return { ok: true };
}

/** Training samples require consent and the server ingest flag. Ciphertext never qualifies. */
export function trainingSampleAllowed(input: {
  consent: boolean;
  ingestEnabled: boolean;
  note?: string | null;
}): { ok: true } | { ok: false; message: string } {
  if (isCiphertext(input.note)) {
    return { ok: false, message: "Encrypted Line text is not training data." };
  }
  if (!input.consent) return { ok: false, message: "Training needs the person's consent." };
  if (!input.ingestEnabled) return { ok: false, message: "Model training ingest is disabled." };
  return { ok: true };
}
