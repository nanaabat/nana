import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { EchoPageClient } from "@/components/echo/EchoPageClient";
import "@/app/signup-chronicle.css";

export default async function EchoPage() {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) redirect("/login?next=/echo");

  return <EchoPageClient />;
}
