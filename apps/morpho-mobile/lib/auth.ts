import * as SecureStore from "expo-secure-store";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { config, isAuthConfigured } from "@/lib/config";

const ACCESS_KEY = "morpho.access_token";
const REFRESH_KEY = "morpho.refresh_token";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isAuthConfigured()) return null;
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        storage: {
          getItem: (key) => SecureStore.getItemAsync(key),
          setItem: (key, value) => SecureStore.setItemAsync(key, value),
          removeItem: (key) => SecureStore.deleteItemAsync(key),
        },
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

export async function saveSessionTokens(session: Session | null): Promise<void> {
  if (!session) {
    await SecureStore.deleteItemAsync(ACCESS_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
    return;
  }
  await SecureStore.setItemAsync(ACCESS_KEY, session.access_token);
  if (session.refresh_token) {
    await SecureStore.setItemAsync(REFRESH_KEY, session.refresh_token);
  }
}

export async function getAccessToken(): Promise<string | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) {
      await saveSessionTokens(data.session);
      return data.session.access_token;
    }
  }
  return SecureStore.getItemAsync(ACCESS_KEY);
}

export async function signInWithPassword(email: string, password: string): Promise<Session> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and ANON_KEY.");
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    throw new Error(error?.message || "Sign-in failed");
  }
  await saveSessionTokens(data.session);
  return data.session;
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    await supabase.auth.signOut();
  }
  await saveSessionTokens(null);
}

export async function getCurrentSession(): Promise<Session | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (data.session) await saveSessionTokens(data.session);
  return data.session;
}
