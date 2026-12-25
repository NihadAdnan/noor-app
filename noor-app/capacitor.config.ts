import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.noor.companion',
  appName: 'Noor',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    backgroundColor: '#262F6B'
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_noor',
      iconColor: '#414E9E'
    }
  }
};

export default config;
