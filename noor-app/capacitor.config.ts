import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.noor.companion',
  appName: 'Noor',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    backgroundColor: '#0F5C4D'
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_noor',
      iconColor: '#0F5C4D'
    }
  }
};

export default config;
