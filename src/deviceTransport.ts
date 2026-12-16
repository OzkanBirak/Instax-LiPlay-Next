// TypeScript fallback; Metro selects deviceTransport.android.ts for Android.
export { discoverPaired, connectDevice, disconnectDevice, subscribeDisconnected, writeBytes } from './deviceTransport.web';
