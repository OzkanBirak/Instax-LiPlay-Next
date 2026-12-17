// TypeScript fallback; Metro selects deviceTransport.android.ts for Android.
export { discoverPaired, connectDevice, disconnectDevice, subscribeDisconnected, readCameraStatus,runCameraPreview,runCameraPrint,receiveCameraPrintedPhoto, writeBytes } from './deviceTransport.web';
