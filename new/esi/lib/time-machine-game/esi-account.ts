import { headers } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { AUTH_INTENT_COOKIE, type AuthIntent } from "@/lib/auth/auth-intent";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
import {
  OAUTH_FLOW_COOKIE,
  OAUTH_FLOW_MAX_AGE_SECONDS,
  createPkcePair,
  gotrueRequestEmailOtp,
  isGoTruePublicConfigured,
  sealOAuthFlow,
} from "@/lib/auth/gotrue-oauth-flow";
import { gotruePublicUrl } from "@/lib/auth/gotrue-session-cookies";
import { productLoginDestination } from "@/lib/auth/vault-entry";
import { env } from "@/config/env";
import {
  ensureProfileForUser,
  getProfileByUserId,
  isProfileHandleAvailable,
  isValidProfileHandle,
  normalizeProfileHandle,
  updateProfileForUser,
} from "@/lib/db/profiles";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  claimPlayerForUser,
  playerSignupBlock,
  rememberPlayerUser,
} from "@/lib/time-machine-game/player-store";
import { TIME_TRAVEL_ENTER_PATH } from "@/lib/time-machine-game/verified-account-email";

export type PlayAuthIssued = {
  ok: true;
  flow: string;
  intent: AuthIntent;
  secure: boolean;
};

export type PlayAuthFailure = { ok: false; status: number; error: string };

type AuthHit = {
  id: string;
  email: string;
  user_metadata: Record<string, unknown>;
};

const NO_ACCOUNT = "No account found for that email. Sign up first, then sign in.";

function isNoAccountError(message: string): boolean {
  return /signups? not allowed|user not found|unable to validate|otp.*disabled|email not found/i.test(message);
}

function isExistingAccountError(message: string): boolean {
  return /already|registered|exists|duplicate/i.test(message);
}

function failure(status: number, error: string): PlayAuthFailure {
  return { ok: false, status, error };
}

function claimFailure(reason: "unavailable" | "username" | "email"): PlayAuthFailure {
  if (reason === "username") return failure(409, "That name is taken.");
  if (reason === "email") return failure(409, "That email is already playing. Sign in.");
  return failure(503, "Player store is not configured.");
}

export function withPlayAuthCookies(response: NextResponse, issued: PlayAuthIssued): NextResponse {
  const base = {
    path: "/",
    maxAge: OAUTH_FLOW_MAX_AGE_SECONDS,
    sameSite: "lax" as const,
    httpOnly: true,
    secure: issued.secure,
  };
  response.cookies.set(OAUTH_FLOW_COOKIE, issued.flow, base);
  response.cookies.set(AUTH_INTENT_COOKIE, issued.intent, base);
  return response;
}

async function findAuthUserByEmail(email: string): Promise<AuthHit | null | "unavailable"> {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const root = gotruePublicUrl();
  if (!key || !root) return "unavailable";
  const url = new URL(`${root}/auth/v1/admin/users`);
  url.searchParams.set("filter", email);
  url.searchParams.set("per_page", "200");
  try {
    const response = await fetch(url, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return "unavailable";
    const data = (await response.json()) as {
      users?: Array<{ id?: string; email?: string; user_metadata?: Record<string, unknown> | null }>;
    };
    const user = data.users?.find((row) => row.id && row.email?.toLowerCase() === email);
    if (!user?.id) return null;
    return { id: user.id, email, user_metadata: user.user_metadata ?? {} };
  } catch {
    return "unavailable";
  }
}

async function findAuthUserAfterCreate(email: string): Promise<AuthHit | null | "unavailable"> {
  const first = await findAuthUserByEmail(email);
  if (first !== null) return first;
  await new Promise((resolve) => setTimeout(resolve, 250));
  return findAuthUserByEmail(email);
}

async function sendAuthEmail(
  email: string,
  intent: AuthIntent,
  createUser: boolean,
): Promise<PlayAuthIssued | PlayAuthFailure> {
  if (!isGoTruePublicConfigured()) return failure(503, "Auth is not configured.");
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || headerStore.get("host")?.trim() || "tryesi.com";
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const origin = canonicalWebOrigin(`${proto}://${host}`);
  const { verifier, challenge } = createPkcePair();
  const flow = sealOAuthFlow({
    verifier,
    intent,
    next: productLoginDestination(host, TIME_TRAVEL_ENTER_PATH),
  });
  const redirectTo = buildAuthCallbackUrl(origin, intent, flow);
  const { error } = await gotrueRequestEmailOtp({ email, createUser, redirectTo, challenge });
  if (error) {
    if (intent === "login" && isNoAccountError(error)) return failure(400, NO_ACCOUNT);
    return failure(400, error);
  }
  return { ok: true, flow, intent, secure: origin.startsWith("https:") };
}

async function handleForNewProfile(
  username: string,
  excludeUserId?: string,
): Promise<"ok" | "reserved" | "username" | "unavailable"> {
  const handle = normalizeProfileHandle(username);
  if (!isValidProfileHandle(handle)) return "reserved";
  try {
    const free = await isProfileHandleAvailable(handle, excludeUserId);
    if (!free) return "username";
  } catch {
    return "unavailable";
  }
  return "ok";
}

async function writeNewProfile(
  account: AuthHit,
  username: string,
): Promise<"ok" | "reserved" | "username" | "unavailable"> {
  const gate = await handleForNewProfile(username, account.id);
  if (gate !== "ok") return gate;
  const handle = normalizeProfileHandle(username);
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return "unavailable";
  const user_metadata = { ...account.user_metadata, username };
  await admin.auth.admin.updateUserById(account.id, { user_metadata }).catch(() => undefined);
  const user = {
    id: account.id,
    email: account.email,
    aud: "authenticated",
    app_metadata: {},
    user_metadata,
    created_at: new Date().toISOString(),
  } as User;
  let profile = null;
  try {
    profile = await ensureProfileForUser(user);
  } catch (error) {
    console.error("[tm-esi] profile", error instanceof Error ? error.message : "error");
    return "unavailable";
  }
  if (!profile) return "unavailable";
  try {
    if (normalizeProfileHandle(profile.handle) !== handle) {
      await updateProfileForUser(account.id, {
        handle,
        display_name: username,
        signup_provider: "email",
      });
    } else {
      await updateProfileForUser(account.id, {
        display_name: username,
        signup_provider: "email",
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/already taken/i.test(message)) return "username";
    console.error("[tm-esi] handle", message || "error");
    return "unavailable";
  }
  return "ok";
}

function profileFailure(reason: "reserved" | "username" | "unavailable"): PlayAuthFailure {
  if (reason === "reserved") return failure(400, "That name is reserved.");
  if (reason === "username") return failure(409, "That name is taken.");
  return failure(503, "Could not finish account setup.");
}

/**
 * Let's Play: store username and email, create or attach an ESI user, then send
 * the same magic-link mail the rest of Doud uses. The link lands on
 * /time-travel/play/enter after the account is verified.
 */
export async function joinTimeTravel(input: {
  email: string;
  username: string;
}): Promise<PlayAuthIssued | PlayAuthFailure> {
  if (!isGoTruePublicConfigured() || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return failure(503, "Auth is not configured.");
  }

  let account = await findAuthUserByEmail(input.email);
  if (account === "unavailable") return failure(503, "Auth is not configured.");

  let mailed: PlayAuthIssued | null = null;
  if (!account) {
    const handleGate = await handleForNewProfile(input.username);
    if (handleGate !== "ok") return profileFailure(handleGate);
    const nameGate = await playerSignupBlock(input.email, input.username);
    if (nameGate) return nameGate === "unavailable" ? claimFailure("unavailable") : claimFailure(nameGate);

    const created = await sendAuthEmail(input.email, "signup", true);
    if (!created.ok) {
      if (!isExistingAccountError(created.error)) return created;
    } else {
      mailed = created;
    }
    account = await findAuthUserAfterCreate(input.email);
    if (account === "unavailable") return failure(503, "Auth is not configured.");
    if (!account) return failure(503, "Could not finish account setup.");
  }

  let profile = null;
  try {
    profile = await getProfileByUserId(account.id);
  } catch (error) {
    console.error("[tm-esi] profile lookup", error instanceof Error ? error.message : "error");
    return failure(503, "Could not finish account setup.");
  }
  if (!profile) {
    const written = await writeNewProfile(account, input.username);
    if (written !== "ok") return profileFailure(written);
  }

  const nameGate = await playerSignupBlock(input.email, input.username);
  if (nameGate) return nameGate === "unavailable" ? claimFailure("unavailable") : claimFailure(nameGate);
  const claimed = await claimPlayerForUser({
    username: input.username,
    email: input.email,
    userId: account.id,
  });
  if (!claimed.ok) return claimFailure(claimed.reason);

  if (mailed) return mailed;
  const intent: AuthIntent = profile ? "login" : "signup";
  return sendAuthEmail(input.email, intent, false);
}

/**
 * I've played before. Finds the ESI user for this email and sends the login link.
 * Does not create an account when the email is new.
 */
export async function signInTimeTravel(email: string): Promise<PlayAuthIssued | PlayAuthFailure> {
  if (!isGoTruePublicConfigured() || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return failure(503, "Auth is not configured.");
  }
  const account = await findAuthUserByEmail(email);
  if (account === "unavailable") return failure(503, "Auth is not configured.");
  if (!account) return failure(400, NO_ACCOUNT);
  let profile = null;
  try {
    profile = await getProfileByUserId(account.id);
  } catch (error) {
    console.error("[tm-esi] sign-in profile", error instanceof Error ? error.message : "error");
    return failure(503, "Auth is not configured.");
  }
  if (!profile) return failure(400, NO_ACCOUNT);
  await rememberPlayerUser(email, account.id);
  return sendAuthEmail(email, "login", false);
}
