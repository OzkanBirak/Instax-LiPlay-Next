import { PermissionsAndroid, Platform } from 'react-native';
import BluetoothClassic from 'react-native-bluetooth-classic';
import type { DeviceProfile } from './theme';

async function ensurePermissions() {
  if (Number(Platform.Version) >= 31) {
    const result = await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT, PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN]);
    if (Object.values(result).some(v => v !== PermissionsAndroid.RESULTS.GRANTED)) throw new Error('Bluetooth permissions are required.');
  } else {
    const status = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    if (status !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Location permission is required for Bluetooth discovery.');
  }
}
export async function discoverPaired(): Promise<DeviceProfile[]> {
  await ensurePermissions();
  const devices = await BluetoothClassic.getBondedDevices();
  return devices.filter(device => /INSTAX|LIPLAY/i.test(device.name || '')).map(device => ({ id:device.address, address:device.address, name:device.name || 'Instax LiPlay', connected:false }));
}
export async function connectDevice(profile:DeviceProfile):Promise<void> {
  await ensurePermissions();
  const bonded = await BluetoothClassic.getBondedDevices();
  const device = bonded.find(d=> d.address === profile.address);
  if (!device) throw new Error('Pair the camera in Android Bluetooth settings first.');
  const connected = await device.connect();
  if (!connected) throw new Error('Could not establish an RFCOMM connection.');
  // Do not call write() until the camera protocol has been verified.
}
export async function disconnectDevice(profile:DeviceProfile):Promise<void> {
  const connected = await BluetoothClassic.getConnectedDevices();
  const device = connected.find(d=>d.address === profile.address);
  if (device) await device.disconnect();
}

// Fail-closed API: no raw device writer is exposed in this release.
import { rejectUnverifiedWrite } from './protocol/capabilities';
export async function writeBytes(_profile:DeviceProfile, bytes:Uint8Array):Promise<never> {
  return rejectUnverifiedWrite(bytes);
}
