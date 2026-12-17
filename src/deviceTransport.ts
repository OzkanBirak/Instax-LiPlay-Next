// TypeScript fallback; Metro selects deviceTransport.android.ts for Android.
export { discoverPaired, connectDevice, disconnectDevice, subscribeDisconnected, readCameraStatus, writeBytes } from './deviceTransport.web';
