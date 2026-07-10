/** Morpho mobile config — point at staging by default while we publish as we go. */

const DEFAULT_API_URL = "https://m7k9n2.tryesi.com";
const DEFAULT_WEB_URL = "https://m7k9n2.tryesi.com";

export const config = {
  apiUrl: (process.env.EXPO_PUBLIC_ESI_API_URL || DEFAULT_API_URL).replace(/\/$/, ""),
  webUrl: (process.env.EXPO_PUBLIC_ESI_WEB_URL || DEFAULT_WEB_URL).replace(/\/$/, ""),
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || "",
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "",
};

export function morphoPublicUrl(handle: string): string {
  return `${config.webUrl}/u/${encodeURIComponent(handle)}`;
}

export function isAuthConfigured(): boolean {
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}
