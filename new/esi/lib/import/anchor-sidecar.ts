export interface AnchorSidecarV1 {
  units?: string | null;
  bbox?: { min?: [number, number, number]; max?: [number, number, number] } | null;
  transformSignature?: { centroid?: [number, number, number]; orientationSignature?: string } | null;
  viewLabels?: string[] | null;
}

export function validateAnchorSidecar(
  lane: "model" | "drawings" | "presentation" | "other",
  sidecar: AnchorSidecarV1 | null | undefined
) {
  if (lane !== "model") return { ok: true, missing: [] as string[] };
  const missing: string[] = [];
  if (!sidecar?.units) missing.push("units");
  if (!sidecar?.bbox?.min || !sidecar?.bbox?.max) missing.push("bbox");
  if (!sidecar?.transformSignature?.centroid || !sidecar?.transformSignature?.orientationSignature) {
    missing.push("transformSignature");
  }
  return { ok: missing.length === 0, missing };
}
