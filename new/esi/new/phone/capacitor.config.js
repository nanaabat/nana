/**
 * II.I Phone native shell (Capacitor).
 * Same idea as Desk on Windows: a real installed app that opens the ESI product.
 *
 * Default origin is esi-test. Production binaries set ESI_II1_PHONE_ORIGIN=https://tryesi.com
 */
const origin = String(
  process.env.ESI_II1_PHONE_ORIGIN || "https://m7k9n2.tryesi.com",
).replace(/\/$/, "");

const startUrl = `${origin}/explore`;

/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
  appId: "com.esi.ii1",
  appName: "II.I",
  webDir: "www",
  server: {
    url: startUrl,
    androidScheme: "https",
    allowNavigation: [
      "tryesi.com",
      "www.tryesi.com",
      "*.tryesi.com",
      "esi-test.vercel.app",
      "esi-main.vercel.app",
      "*.supabase.co",
      "auth.tryesi.com",
    ],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 200,
      launchAutoHide: true,
      backgroundColor: "#f5f5f7",
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: true,
    },
  },
};

module.exports = config;
