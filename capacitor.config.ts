import type { CapacitorConfig } from "@capacitor/cli";

const site = process.env.FIT_TRACKR_ANDROID_URL ?? "https://fit-trackr-rho.vercel.app";

if (new URL(site).protocol !== "https:") {
  throw new Error("Set FIT_TRACKR_ANDROID_URL to your HTTPS fit-trackr deployment.");
}

const config: CapacitorConfig = {
  appId: "com.fittrackr.app",
  appName: "Fit Trackr",
  webDir: "public",
  android: { adjustMarginsForEdgeToEdge: "auto", backgroundColor: "#0b0d10" },
  server: { url: new URL(site).origin },
};

export default config;
