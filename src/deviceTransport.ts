// TypeScript fallback; Metro selects deviceTransport.android.ts for Android.
export { discoverPaired, connectDevice, disconnectDevice, subscribeDisconnected, readCameraStatus,runCameraPreview, writeBytes } from './deviceTransport.web';
