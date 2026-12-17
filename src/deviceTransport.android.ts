import { PermissionsAndroid, Platform } from 'react-native';
import BluetoothClassic from 'react-native-bluetooth-classic';
import type { DeviceProfile } from './theme';
import {readLiPlayStatus,decodeBinaryChunk,packetHex,type LiPlayStatus,type ReadOnlyLink} from './protocol/liplayStatusSession';

import {runHm1Preview,type PreviewOptions,type PreviewResult} from './protocol/hm1Preview';

let binaryAddress:string|null=null;
let reading=false;
let previewing=false;
let printing=false;
let receiving=false;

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
  if (!await BluetoothClassic.isBluetoothEnabled()) throw new Error('Turn on Bluetooth on your Galaxy first.');
  const devices = await BluetoothClassic.getBondedDevices();
  const connected = new Set((await BluetoothClassic.getConnectedDevices()).map(d=>d.address));
  return devices.filter(device => /INSTAX|LIPLAY/i.test(device.name || '')).map(device => ({ id:device.address, address:device.address, name:device.name || 'Instax LiPlay', connected:connected.has(device.address) }));
}
export async function connectDevice(profile:DeviceProfile):Promise<void> {
  if(reading||previewing||printing||receiving)throw Error('Finish the active camera operation first.');
  await ensurePermissions();
  if (!await BluetoothClassic.isBluetoothEnabled()) throw new Error('Turn on Bluetooth on your Galaxy first.');
  const bonded = await BluetoothClassic.getBondedDevices();
  const device = bonded.find(d=> d.address === profile.address);
  if (!device) throw new Error('Complete camera pairing registration first; use the official app if required.');
  const connected = await device.connect({connectionType:'binary',secureSocket:true,SECURE_SOCKET:true});
  if (!connected) throw new Error('Could not establish an RFCOMM connection.');
  binaryAddress=profile.address;
  // Application-level reads are explicit; no command runs on connection.
}
export async function disconnectDevice(profile:DeviceProfile):Promise<void> {
  if(reading||previewing||printing||receiving)throw Error('Finish the active camera operation first.');
  return closeDevice(profile);
}
async function closeDevice(profile:DeviceProfile):Promise<void> {
  if(binaryAddress===profile.address)binaryAddress=null;
  const connected = await BluetoothClassic.getConnectedDevices();
  const device = connected.find(d=>d.address === profile.address);
  if (device && !await device.disconnect() && await device.isConnected()) throw new Error('Could not close the RFCOMM socket.');
}

/** Native events are local socket state, not a verified camera handshake. */
export function subscribeDisconnected(listener:(address:string|null)=>void):()=>void {
  const disconnected=BluetoothClassic.onDeviceDisconnected(event=>{const address=event.device?.address||null;if(!address||address===binaryAddress)binaryAddress=null;listener(address);});
  const disabled=BluetoothClassic.onBluetoothDisabled(()=>{binaryAddress=null;listener(null);});
  return ()=>{disconnected.remove();disabled.remove();};
}

/** Only the private scoped camera functions get the binary link. */
async function binaryLink(profile:DeviceProfile):Promise<ReadOnlyLink>{
  if(binaryAddress!==profile.address)throw Error('Reconnect from LiPlay Next to establish a binary socket.');
  const device=(await BluetoothClassic.getConnectedDevices()).find(d=>d.address===profile.address);
  if(!device||!await device.isConnected())throw Error('Camera socket closed.');
  return {
    write:bytes=>device.write(packetHex(bytes),'hex'),
    subscribe:(receive,fail)=>{
      const disconnected=subscribeDisconnected(address=>{if(!address||address===profile.address)fail(Error('Camera disconnected.'));});
      try{
        const data=device.onDataReceived(event=>{
          try{receive(decodeBinaryChunk(event.data));}catch(e){fail(e instanceof Error?e:Error(String(e)));}
        });
        return ()=>{data.remove();disconnected();};
      }catch(e){disconnected();throw e;}
    }
  };
}
export async function readCameraStatus(profile:DeviceProfile):Promise<LiPlayStatus>{
  if(reading||previewing||printing||receiving)throw Error('A camera operation is already running.');
  reading=true;
  try{return await readLiPlayStatus(await binaryLink(profile));}
  catch(e){
    try{await closeDevice(profile);}catch{throw Error('Status read failed and disconnect could not be confirmed; disconnect in Android Bluetooth settings.');}
    throw e;
  }finally{reading=false;}
}
/** Always close this experimental socket on normal stop, cancellation, or fault.
 * No raw request channel, implicit shutter or automatic reconnect. */
export async function runCameraPreview(profile:DeviceProfile,options:PreviewOptions):Promise<PreviewResult>{
  if(reading||previewing||printing||receiving)throw Error('A camera operation is already running.');
  previewing=true;
  try{return await runHm1Preview(await binaryLink(profile),options);}
  finally{
    try{await closeDevice(profile);}
    catch{throw Error('Preview ended but disconnect could not be confirmed; disconnect in Android Bluetooth settings.');}
    finally{previewing=false;}
  }
}

import {runHm1Print,type PrintOptions,type PrintResult} from './protocol/hm1Print';
export async function runCameraPrint(profile:DeviceProfile,jpeg:Uint8Array,options:PrintOptions):Promise<PrintResult>{
  if(reading||previewing||printing||receiving)throw Error('A camera operation is already running.');
  printing=true;
  try{return await runHm1Print(await binaryLink(profile),jpeg,options);}
  finally{
    try{await closeDevice(profile);}
    catch{throw Error('Print session ended but disconnect could not be confirmed. Check the camera and film before trying again.');}
    finally{printing=false;}
  }
}

import {runHm1PrintedPhoto,type ReceiveOptions,type ReceivedHm1Photo} from './protocol/hm1PrintedPhoto';
export async function receiveCameraPrintedPhoto(profile:DeviceProfile,options:ReceiveOptions):Promise<ReceivedHm1Photo>{
 if(reading||previewing||printing||receiving)throw Error('A camera operation is already running.');
 receiving=true;
 try{return await runHm1PrintedPhoto(await binaryLink(profile),options);}
 finally{
  try{await closeDevice(profile);}
  catch{throw Error('Transfer ended but disconnect could not be confirmed. Disconnect in Android Bluetooth settings.');}
  finally{receiving=false;}
 }
}

// Fail-closed API: no raw device writer is exposed in this release.
import { rejectUnverifiedWrite } from './protocol/capabilities';
export async function writeBytes(_profile:DeviceProfile, bytes:Uint8Array):Promise<never> {
  return rejectUnverifiedWrite(bytes);
}
