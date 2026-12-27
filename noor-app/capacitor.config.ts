import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.noor.companion',
  appName: 'Noor',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    backgroundColor: '#080D22'
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_noor',
      iconColor: '#26388C'
    }
  }
};

export default config;
