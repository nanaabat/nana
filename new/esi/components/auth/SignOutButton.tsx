"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";

export function SignOutButton() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Ensure server-rendered HTML matches initial client render.
  // We only decide to show/hide after mount.
  if (!mounted) return null;
  if (!isSupabaseConfigured()) return null;

  async function handleSignOut() {
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } catch {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      className="esi-sidebar__sign-out text-left text-sm text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
    >
      Sign out
    </button>
  );
}
