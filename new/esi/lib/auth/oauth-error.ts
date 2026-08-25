/**
 * Supabase Auth error query params (Site URL / redirect_to landings).
 * Example: ?error=invalid_request&error_code=bad_oauth_state&error_description=...
 */

export const OAUTH_RECOVERY_ERROR = "oauth_expired" as const;

const SUPABASE_OAUTH_ERROR_CODES = new Set([
  "bad_oauth_state",
  "bad_oauth_callback",
  "flow_state_not_found",
  "flow_state_expired",
  "provider_error",
  "unexpected_failure",
]);

export type SupabaseAuthErrorParams = {
  error: string | null;
  errorCode: string | null;
  errorDescription: string | null;
};

export function readSupabaseAuthErrorParams(
  searchParams: URLSearchParams,
): SupabaseAuthErrorParams {
  return {
    error: searchParams.get("error"),
    errorCode: searchParams.get("error_code"),
    errorDescription: searchParams.get("error_description"),
  };
}

/** True when the URL is a Supabase Auth failure redirect (not our app's ?error=auth). */
export function isSupabaseAuthErrorRedirect(
  params: SupabaseAuthErrorParams,
): boolean {
  if (params.errorCode && SUPABASE_OAUTH_ERROR_CODES.has(params.errorCode)) {
    return true;
  }
  if (!params.error) return false;
  // GoTrue uses error=invalid_request with oauth/flow error_code; also bare descriptions.
  if (params.error === "invalid_request" && params.errorDescription) {
    return /oauth|flow.?state|expired|provider/i.test(params.errorDescription);
  }
  return false;
}

/** Map GoTrue error_code → short login query value we already handle in LoginForm. */
export function loginErrorFromSupabaseAuth(
  params: SupabaseAuthErrorParams,
): typeof OAUTH_RECOVERY_ERROR | "auth" {
  if (
    params.errorCode === "bad_oauth_state" ||
    params.errorCode === "flow_state_not_found" ||
    params.errorCode === "flow_state_expired" ||
    /oauth.?state|flow.?state|expired/i.test(params.errorDescription ?? "")
  ) {
    return OAUTH_RECOVERY_ERROR;
  }
  return "auth";
}
