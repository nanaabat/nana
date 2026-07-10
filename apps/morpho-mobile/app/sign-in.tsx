import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { signInWithPassword } from "@/lib/auth";
import { MORPHO_BRAND } from "@/lib/morpho";

export default function SignInScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit() {
    setBusy(true);
    setError(null);
    try {
      await signInWithPassword(email.trim(), password);
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Sign in to {MORPHO_BRAND.app}</Text>
      <Text style={styles.lede}>Same Esi account. Timorph from your phone onto your Morpho page.</Text>

      <Text style={styles.label}>Email</Text>
      <TextInput
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={styles.input}
        placeholder="you@studio.com"
        placeholderTextColor="rgba(245,245,247,0.35)"
      />

      <Text style={styles.label}>Password</Text>
      <TextInput
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={styles.input}
        placeholder="••••••••"
        placeholderTextColor="rgba(245,245,247,0.35)"
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable style={styles.primary} onPress={() => void onSubmit()} disabled={busy}>
        {busy ? <ActivityIndicator color="#0c0c0d" /> : <Text style={styles.primaryText}>Continue</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0c0c0d", padding: 24, gap: 8 },
  title: { color: "#f5f5f7", fontSize: 24, fontWeight: "700", marginBottom: 4 },
  lede: { color: "rgba(245,245,247,0.62)", fontSize: 14, lineHeight: 20, marginBottom: 16 },
  label: { color: "rgba(245,245,247,0.55)", fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase" },
  input: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#f5f5f7",
    marginBottom: 8,
  },
  primary: {
    marginTop: 12,
    backgroundColor: "#f5f5f7",
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryText: { color: "#0c0c0d", fontWeight: "700", fontSize: 16 },
  error: { color: "#ff8a80", marginTop: 4 },
});
