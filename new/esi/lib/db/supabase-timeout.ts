export const SUPABASE_AUTH_TIMEOUT_MS = 8_000;

export async function withSupabaseTimeout<T>(
  label: string,
  promise: PromiseLike<T>,
  ms = SUPABASE_AUTH_TIMEOUT_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${ms}ms`)),
      ms,
    );
  });
  try {
    return await Promise.race([Promise.resolve(promise), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Supabase SSR stores session chunks in `sb-*` cookies. */
export function hasSupabaseAuthCookies(
  cookies: ReadonlyArray<{ name: string }>,
): boolean {
  return cookies.some((c) => c.name.startsWith("sb-"));
}
