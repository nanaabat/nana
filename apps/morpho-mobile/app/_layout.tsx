import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";

export default function RootLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: "#0c0c0d" }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#0c0c0d" },
          headerTintColor: "#f5f5f7",
          headerTitleStyle: { fontWeight: "600" },
          contentStyle: { backgroundColor: "#0c0c0d" },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Apraba" }} />
        <Stack.Screen name="sign-in" options={{ title: "Sign in" }} />
        <Stack.Screen name="timorph" options={{ title: "Timorph" }} />
      </Stack>
    </View>
  );
}
