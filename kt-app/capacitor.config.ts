import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.ktapp.companion',
  appName: 'KT Primer',
  webDir: 'dist',
  android: { allowMixedContent: false },
};

export default config;
