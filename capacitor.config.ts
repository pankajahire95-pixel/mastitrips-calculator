import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mastitrips.calculator',
  appName: 'MastiTrips Package Calc',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
