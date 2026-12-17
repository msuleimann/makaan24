import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.makaan24.app',
  appName: 'Makaan24',
  webDir: 'out',
  android: {
    // Only allow plain HTTP for local development builds; production must use HTTPS.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#F7F6F2',
      showSpinner: false,
    },
  },
};

export default config;
