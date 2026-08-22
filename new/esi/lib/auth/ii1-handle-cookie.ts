import { cookies } from "next/headers";
import {
  II1_HANDLE_COOKIE,
  II1_HANDLE_MAX_AGE,
  II1_PENDING_HANDLE_COOKIE,
  II1_PENDING_HANDLE_MAX_AGE,
  sanitizeIi1Handle,
} from "@/lib/auth/ii1-handle";

function cookieBase() {
  return {
    path: "/",
    sameSite: "lax" as const,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  };
}

export async function readRememberedIi1Handle(): Promise<string | null> {
  const store = await cookies();
  return sanitizeIi1Handle(store.get(II1_HANDLE_COOKIE)?.value);
}

export async function readPendingIi1Handle(): Promise<string | null> {
  const store = await cookies();
  return sanitizeIi1Handle(store.get(II1_PENDING_HANDLE_COOKIE)?.value);
}

export async function setRememberedIi1Handle(handle: string): Promise<void> {
  const safe = sanitizeIi1Handle(handle);
  if (!safe) return;
  const store = await cookies();
  store.set(II1_HANDLE_COOKIE, safe, {
    ...cookieBase(),
    maxAge: II1_HANDLE_MAX_AGE,
  });
}

export async function setPendingIi1Handle(handle: string): Promise<void> {
  const safe = sanitizeIi1Handle(handle);
  if (!safe) return;
  const store = await cookies();
  store.set(II1_PENDING_HANDLE_COOKIE, safe, {
    ...cookieBase(),
    maxAge: II1_PENDING_HANDLE_MAX_AGE,
  });
}

export async function clearPendingIi1Handle(): Promise<void> {
  const store = await cookies();
  store.delete(II1_PENDING_HANDLE_COOKIE);
}

export async function clearRememberedIi1Handle(): Promise<void> {
  const store = await cookies();
  store.delete(II1_HANDLE_COOKIE);
}
