// TypeScript fallback; Metro selects deviceTransport.android.ts for Android.
export { discoverPaired, connectDevice, disconnectDevice, writeBytes } from './deviceTransport.web';
