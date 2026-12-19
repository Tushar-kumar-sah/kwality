// Capacitor-ready wrapper configuration for Android / iOS native packaging.
// Run `npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios`
// when ready to publish native Kwality Rider apps.
const config = {
  appId: "com.kwalitybakersfield.rider",
  appName: "Kwality Rider",
  webDir: "out",
  server: {
    // Point to deployed HTTPS PWA URL for live updates, or remove for bundled static build
    androidScheme: "https",
    iosScheme: "https",
  },
  plugins: {
    Geolocation: {
      locationWhenInUsePermission:
        "Kwality Rider uses your location to route deliveries and verify branch arrival within 100 meters.",
    },
  },
};

export default config;
