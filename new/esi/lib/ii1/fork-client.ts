import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { ii1ForkDraftHref, ii1ForkSignInHref } from "@/lib/ii1/fork-copy";

export {
  II1_FORK_LABEL,
  canShowIi1Fork,
  ii1ForkDraftHref,
  ii1ForkSignInHref,
  isIi1MediaForkPost,
  isIi1MediaForkMoment,
  isIi1ForkDraftMoment,
} from "@/lib/ii1/fork-copy";

export async function requestIi1MediaFork(momentId: string): Promise<{ id: string }> {
  const res = await fetch(`/api/moments/${encodeURIComponent(momentId)}/fork`, {
    method: "POST",
    credentials: "include",
  });
  const data = await readJsonResponse(res);
  if (!res.ok) {
    throw new Error(apiErrorMessage(data, "Could not Fork"));
  }
  const id =
    typeof data.moment === "object" && data.moment && "id" in data.moment
      ? String((data.moment as { id?: unknown }).id ?? "")
      : "";
  if (!id) throw new Error("Could not Fork");
  return { id };
}

export function goIi1ForkSignIn(next = "/explore"): void {
  window.location.href = ii1ForkSignInHref(next);
}

export function goIi1ForkDraftComposer(momentId: string): void {
  window.location.href = ii1ForkDraftHref(momentId);
}
