import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { postTimorph } from "@/lib/api";
import { MORPHO_ACTIVITY } from "@/lib/morpho";

type Picked = {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
};

const MAX_BYTES = 2 * 1024 * 1024;

export default function TimorphScreen() {
  const router = useRouter();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [caption, setCaption] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [viewRatio, setViewRatio] = useState<"portrait" | "landscape" | "story">("landscape");
  const [lane, setLane] = useState<"media" | "behind">("media");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function pick(from: "camera" | "library") {
    setError(null);
    setDone(false);
    const permission =
      from === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Permission needed to Timorph.");
      return;
    }

    const result =
      from === "camera"
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images", "videos"],
            quality: 0.7,
            videoMaxDuration: 30,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images", "videos"],
            quality: 0.7,
            videoMaxDuration: 30,
          });

    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.fileSize != null && asset.fileSize > MAX_BYTES) {
      setError("Media must be under 2 MB for now (same limit as web).");
      setPicked(null);
      return;
    }
    setPicked({
      uri: asset.uri,
      mimeType: asset.mimeType,
      fileName: asset.fileName,
      fileSize: asset.fileSize,
    });
  }

  async function submit() {
    if (!picked) {
      setError("Pick a photo or video first.");
      return;
    }
    if (!caption.trim()) {
      setError("Add a caption — what moment is this?");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await postTimorph({
        caption: caption.trim(),
        visibility,
        uri: picked.uri,
        mimeType: picked.mimeType,
        fileName: picked.fileName,
        viewRatio,
        kind: lane,
      });
      setDone(true);
      setCaption("");
      setPicked(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Timorph failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{MORPHO_ACTIVITY.timorph}</Text>
      <Text style={styles.lede}>
        Stamp you + this moment into II.I. Public moments appear on your Morphreel and Morphline.
      </Text>

      <View style={styles.row}>
        <Pressable style={styles.chip} onPress={() => void pick("camera")}>
          <Text style={styles.chipText}>Camera</Text>
        </Pressable>
        <Pressable style={styles.chip} onPress={() => void pick("library")}>
          <Text style={styles.chipText}>Library</Text>
        </Pressable>
      </View>

      {picked ? (
        <Image
          source={{ uri: picked.uri }}
          style={[
            styles.preview,
            viewRatio === "landscape"
              ? styles.previewLandscape
              : viewRatio === "story"
                ? styles.previewStory
                : styles.previewPortrait,
          ]}
          resizeMode="cover"
        />
      ) : (
        <View
          style={[
            styles.placeholder,
            viewRatio === "landscape"
              ? styles.previewLandscape
              : viewRatio === "story"
                ? styles.previewStory
                : styles.previewPortrait,
          ]}
        >
          <Text style={styles.placeholderText}>No media yet</Text>
        </View>
      )}

      <Text style={styles.label}>Caption</Text>
      <TextInput
        value={caption}
        onChangeText={setCaption}
        style={[styles.input, styles.caption]}
        multiline
        placeholder="Paris in July — still figuring the line…"
        placeholderTextColor="rgba(245,245,247,0.35)"
      />

      <View style={styles.row}>
        <Pressable
          style={[styles.chip, viewRatio === "portrait" && styles.chipOn]}
          onPress={() => setViewRatio("portrait")}
        >
          <Text style={[styles.chipText, viewRatio === "portrait" && styles.chipTextOn]}>4:5</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, viewRatio === "landscape" && styles.chipOn]}
          onPress={() => setViewRatio("landscape")}
        >
          <Text style={[styles.chipText, viewRatio === "landscape" && styles.chipTextOn]}>1.91:1</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, viewRatio === "story" && styles.chipOn]}
          onPress={() => setViewRatio("story")}
        >
          <Text style={[styles.chipText, viewRatio === "story" && styles.chipTextOn]}>9:16</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Pressable
          style={[styles.chip, lane === "media" && styles.chipOn]}
          onPress={() => setLane("media")}
        >
          <Text style={[styles.chipText, lane === "media" && styles.chipTextOn]}>Process</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, lane === "behind" && styles.chipOn]}
          onPress={() => setLane("behind")}
        >
          <Text style={[styles.chipText, lane === "behind" && styles.chipTextOn]}>Behind</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Pressable
          style={[styles.chip, visibility === "public" && styles.chipOn]}
          onPress={() => setVisibility("public")}
        >
          <Text style={[styles.chipText, visibility === "public" && styles.chipTextOn]}>Public</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, visibility === "private" && styles.chipOn]}
          onPress={() => setVisibility("private")}
        >
          <Text style={[styles.chipText, visibility === "private" && styles.chipTextOn]}>Private</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {done ? <Text style={styles.ok}>Posted. Check your II.I page.</Text> : null}

      <Pressable style={styles.primary} onPress={() => void submit()} disabled={busy}>
        {busy ? (
          <ActivityIndicator color="#0c0c0d" />
        ) : (
          <Text style={styles.primaryText}>Timorph it</Text>
        )}
      </Pressable>

      <Pressable style={styles.ghost} onPress={() => router.back()}>
        <Text style={styles.ghostText}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0c0c0d", padding: 24, gap: 8 },
  title: { color: "#f5f5f7", fontSize: 24, fontWeight: "700" },
  lede: { color: "rgba(245,245,247,0.62)", fontSize: 14, lineHeight: 20, marginBottom: 8 },
  row: { flexDirection: "row", gap: 8, marginVertical: 4 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: "#f5f5f7", borderColor: "#f5f5f7" },
  chipText: { color: "#f5f5f7", fontWeight: "600" },
  chipTextOn: { color: "#0c0c0d" },
  preview: { width: "100%", borderRadius: 8, marginVertical: 8 },
  previewPortrait: { aspectRatio: 4 / 5 },
  previewLandscape: { aspectRatio: 1.91 },
  previewStory: { aspectRatio: 9 / 16, maxHeight: 360, alignSelf: "center", width: "55%" },
  placeholder: {
    width: "100%",
    borderRadius: 8,
    marginVertical: 8,
    backgroundColor: "#1a1a1c",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: { color: "rgba(245,245,247,0.4)" },
  label: { color: "rgba(245,245,247,0.55)", fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase" },
  input: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#f5f5f7",
  },
  caption: { minHeight: 88, textAlignVertical: "top" },
  primary: {
    marginTop: 12,
    backgroundColor: "#f5f5f7",
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryText: { color: "#0c0c0d", fontWeight: "700", fontSize: 16 },
  ghost: { marginTop: 10, alignItems: "center", padding: 8 },
  ghostText: { color: "rgba(245,245,247,0.5)" },
  error: { color: "rgba(245,245,247,0.75)" },
  ok: { color: "rgba(245,245,247,0.75)" },
});
