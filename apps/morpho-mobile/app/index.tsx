import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { fetchProfile, type MorphoProfile } from "@/lib/api";
import { getCurrentSession, signOut } from "@/lib/auth";
import { isAuthConfigured, morphoPublicUrl } from "@/lib/config";
import { MORPHO_ACTIVITY, MORPHO_BRAND } from "@/lib/morpho";

export default function HomeScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<MorphoProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!isAuthConfigured()) {
        setSignedIn(false);
        setProfile(null);
        setError("Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env");
        return;
      }
      const session = await getCurrentSession();
      if (!session) {
        setSignedIn(false);
        setProfile(null);
        return;
      }
      setSignedIn(true);
      const state = await fetchProfile();
      setProfile(state.public);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Morpho");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#f5f5f7" />
      </View>
    );
  }

  if (!signedIn) {
    return (
      <View style={styles.screen}>
        <Text style={styles.brand}>{MORPHO_BRAND.app}</Text>
        <Text style={styles.tagline}>{MORPHO_BRAND.tagline}</Text>
        <Text style={styles.lede}>{MORPHO_BRAND.lede}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Link href="/sign-in" asChild>
          <Pressable style={styles.primary}>
            <Text style={styles.primaryText}>Sign in</Text>
          </Pressable>
        </Link>
      </View>
    );
  }

  const publicUrl = profile?.handle ? morphoPublicUrl(profile.handle) : null;

  return (
    <View style={styles.screen}>
      <Text style={styles.brand}>{MORPHO_BRAND.app}</Text>
      <Text style={styles.tagline}>{MORPHO_BRAND.tagline}</Text>
      {profile ? (
        <>
          <Text style={styles.handle}>@{profile.handle}</Text>
          <Text style={styles.name}>{profile.displayName}</Text>
          {profile.tagline ? <Text style={styles.bio}>{profile.tagline}</Text> : null}
        </>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable style={styles.primary} onPress={() => router.push("/timorph")}>
        <Text style={styles.primaryText}>{MORPHO_ACTIVITY.timorph}</Text>
      </Pressable>
      <Text style={styles.hint}>Capture you + the work. It lands on your Morphline.</Text>

      {publicUrl ? (
        <Pressable style={styles.secondary} onPress={() => void Linking.openURL(publicUrl)}>
          <Text style={styles.secondaryText}>Open your Morpho page</Text>
        </Pressable>
      ) : null}

      <Pressable
        style={styles.ghost}
        onPress={async () => {
          await signOut();
          setSignedIn(false);
          setProfile(null);
        }}
      >
        <Text style={styles.ghostText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0c0c0d" },
  screen: {
    flex: 1,
    backgroundColor: "#0c0c0d",
    paddingHorizontal: 24,
    paddingTop: 28,
    gap: 10,
  },
  brand: {
    color: "#f5f5f7",
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  tagline: {
    color: "rgba(245,245,247,0.58)",
    fontSize: 13,
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  lede: {
    color: "rgba(245,245,247,0.72)",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 12,
  },
  handle: { color: "#f5f5f7", fontSize: 22, fontWeight: "600", marginTop: 12 },
  name: { color: "rgba(245,245,247,0.85)", fontSize: 16 },
  bio: { color: "rgba(245,245,247,0.58)", fontSize: 14, lineHeight: 20 },
  primary: {
    marginTop: 20,
    backgroundColor: "#f5f5f7",
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryText: { color: "#0c0c0d", fontWeight: "700", fontSize: 16 },
  hint: { color: "rgba(245,245,247,0.5)", fontSize: 13, lineHeight: 18 },
  secondary: {
    marginTop: 8,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  secondaryText: { color: "#f5f5f7", fontWeight: "600" },
  ghost: { marginTop: 18, alignItems: "center", padding: 8 },
  ghostText: { color: "rgba(245,245,247,0.5)" },
  error: { color: "#ff8a80", marginTop: 8, lineHeight: 18 },
});
