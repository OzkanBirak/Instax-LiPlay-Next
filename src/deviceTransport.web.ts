import type { DeviceProfile } from './theme';
export const discoverPaired = async (): Promise<DeviceProfile[]> => [];
export const connectDevice = async (_profile: DeviceProfile): Promise<void> => { throw new Error('Windows/Linux/web Bluetooth RFCOMM köprüsü henüz geliştirilmedi.'); };
export const disconnectDevice = async (_profile: DeviceProfile): Promise<void> => {};
