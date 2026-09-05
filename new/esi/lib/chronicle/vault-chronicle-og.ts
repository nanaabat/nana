import {
  absoluteChronicleOgStillUrl,
  indexChronicleFrameByState,
  parseChronicleShareStateId,
} from "@/lib/chronicle/chronicle-share-landing";
import { listPublicChronicleFrames } from "@/lib/db/public-chronicle";
import {
  getPublicVaultPageByHandleSlug,
  getPublicVaultPageModel,
} from "@/lib/db/public-vault-page";
import { getSiteMetadataBase } from "@/lib/seo/site-metadata";

export type VaultChronicleOgPreview = {
  handle: string;
  title: string;
  slug: string;
  imageFetchUrl: string | null;
};

export async function loadVaultChronicleOgPreview(input: {
  handle: string;
  slug?: string | null;
  vaultId?: string | null;
  stateId?: string | null;
}): Promise<VaultChronicleOgPreview | null> {
  const handle = String(input.handle || "")
    .replace(/^@/, "")
    .trim();
  const slug = String(input.slug || "")
    .trim()
    .toLowerCase();
  const vaultId = String(input.vaultId || "").trim();
  const vault = slug
    ? await getPublicVaultPageByHandleSlug(handle, slug)
    : vaultId
      ? await getPublicVaultPageModel(vaultId, handle)
      : null;
  if (!vault) return null;

  const frames = await listPublicChronicleFrames(vault.id, 64);
  const idx = indexChronicleFrameByState(frames, parseChronicleShareStateId(input.stateId));
  const frame = frames[idx] ?? frames[frames.length - 1] ?? null;
  const origin = getSiteMetadataBase().origin;
  const still =
    frame?.previewKind === "image"
      ? absoluteChronicleOgStillUrl(frame.previewUrl, origin)
      : absoluteChronicleOgStillUrl(
          frames
            .slice()
            .reverse()
            .find((f) => f.previewKind === "image")?.previewUrl,
          origin,
        );

  return {
    handle: vault.owner_handle,
    title: vault.title,
    slug: vault.slug,
    imageFetchUrl: still,
  };
}
