"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { signOutFromBrowser } from "@/lib/auth/sign-out-client";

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
      await signOutFromBrowser();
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
      className="text-left text-[inherit] hover:text-[var(--esi-text)]"
    >
      Sign out
    </button>
  );
}
