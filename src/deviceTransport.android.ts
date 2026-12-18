import { PermissionsAndroid, Platform } from 'react-native';
import BluetoothClassic,{type BluetoothDevice} from 'react-native-bluetooth-classic';
import type { DeviceProfile } from './theme';
import {readLiPlayStatus,decodeBinaryChunk,packetHex,type LiPlayStatus,type ReadOnlyLink} from './protocol/liplayStatusSession';

import {runHm1Preview,type PreviewOptions,type PreviewResult} from './protocol/hm1Preview';

let binaryAddress:string|null=null;
type Handler={receive:(bytes:Uint8Array)=>void;fail:(error:Error)=>void};
let session:{device:BluetoothDevice;data?:{remove:()=>void};handler?:Handler}|null=null;
const listeners=new Set<(address:string|null)=>void>();
function invalidate(address:string|null,error:Error){
 if(session&&(!address||session.device.address===address)){
  const old=session;session=null;binaryAddress=null;old.data?.remove();old.handler?.fail(error);
 }
 for(const listener of listeners)listener(address);
}
BluetoothClassic.onDeviceDisconnected(event=>invalidate(event.device?.address||null,Error('Camera disconnected.')));
BluetoothClassic.onBluetoothDisabled(()=>invalidate(null,Error('Bluetooth disabled.')));
let idleClosing:Promise<unknown>|null=null;
let reading=false;
let previewing=false;
let printing=false;
let receiving=false;

async function ensurePermissions(quiet=false) {
  if(quiet){const required=Number(Platform.Version)>=31?[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN]:[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];if(!(await Promise.all(required.map(p=>PermissionsAndroid.check(p)))).every(Boolean))throw Error('Bluetooth permission required.');return;}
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
  if(binaryAddress&&!connected.has(binaryAddress))invalidate(binaryAddress,Error('Camera socket closed.'));
  return devices.filter(device => /INSTAX|LIPLAY/i.test(device.name || '')).map(device => ({ id:device.address, address:device.address, name:device.name || 'Instax LiPlay', connected:binaryAddress===device.address&&connected.has(device.address) }));
}
export async function connectDevice(profile:DeviceProfile,quiet=false):Promise<void> {
  if(reading||previewing||printing||receiving)throw Error('Finish the active camera operation first.');
  if(idleClosing)await idleClosing;
  await ensurePermissions(quiet);
  if (!await BluetoothClassic.isBluetoothEnabled()) throw new Error('Turn on Bluetooth on your Galaxy first.');
  const bonded = await BluetoothClassic.getBondedDevices();
  const device = bonded.find(d=> d.address === profile.address);
  if (!device) throw new Error('Complete camera pairing registration first; use the official app if required.');
  if(session){if(session.device.address===profile.address&&await device.isConnected())return;throw Error('Disconnect the previous camera first.');}
  const connected = await device.connect({connectionType:'binary',secureSocket:true,SECURE_SOCKET:true});
  if (!connected) throw new Error('Could not establish an RFCOMM connection.');
  binaryAddress=profile.address;
  const current:{device:BluetoothDevice;data?:{remove:()=>void};handler?:Handler}={device};
  session=current;
  try{
    current.data=device.onDataReceived(event=>{
      if(session!==current)return;
      try{
        const bytes=decodeBinaryChunk(event.data);
        if(!current.handler)throw Error('Unexpected camera data while idle.');
        current.handler.receive(bytes);
      }catch(e){
        const error=e instanceof Error?e:Error(String(e));
        if(current.handler)current.handler.fail(error);
        else{invalidate(profile.address,error);const closing=device.disconnect().catch(()=>{});idleClosing=closing;void closing.finally(()=>{if(idleClosing===closing)idleClosing=null;});}
      }
    });
    if(session!==current){current.data.remove();throw Error('Camera sent unexpected data at connection.');}
  }catch(e){await closeDevice(profile);throw e;}
}
export async function disconnectDevice(profile:DeviceProfile):Promise<void> {
  if(reading||previewing||printing||receiving)throw Error('Finish the active camera operation first.');
  return closeDevice(profile);
}
async function closeDevice(profile:DeviceProfile):Promise<void> {
  if(binaryAddress===profile.address)invalidate(profile.address,Error('Camera socket closed.'));
  const connected = await BluetoothClassic.getConnectedDevices();
  const device = connected.find(d=>d.address === profile.address);
  if (device && !await device.disconnect() && await device.isConnected()) throw new Error('Could not close the RFCOMM socket.');
}

/** Native events are local socket state, not a verified camera handshake. */
export function subscribeDisconnected(listener:(address:string|null)=>void):()=>void {
  listeners.add(listener);
  return ()=>{listeners.delete(listener);};
}

/** One permanent receiver routes bytes to one scoped, exclusive operation.
 * Unsolicited idle bytes invalidate the socket instead of contaminating another request. */
async function binaryLink(profile:DeviceProfile):Promise<ReadOnlyLink>{
 const current=session;
 if(!current||binaryAddress!==profile.address||!await current.device.isConnected()||session!==current)throw Error('Camera socket closed. Reconnect first.');
 return {
   write:bytes=>{if(session!==current||!current.handler)throw Error('Camera session closed.');return current.device.write(packetHex(bytes),'hex');},
   subscribe:(receive,fail)=>{
     if(session!==current||current.handler)throw Error('Camera session is unavailable or busy.');
     const handler={receive,fail};current.handler=handler;
     return ()=>{if(current.handler===handler)current.handler=undefined;};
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
/** Keep only clean acknowledged sessions. No automatic reconnect or retry. */
export async function runCameraPreview(profile:DeviceProfile,options:PreviewOptions):Promise<PreviewResult>{
  if(reading||previewing||printing||receiving)throw Error('A camera operation is already running.');
  previewing=true;
  try{return await runHm1Preview(await binaryLink(profile),options);}
  catch(e){try{await closeDevice(profile);}catch{throw Error('Preview failed and disconnect could not be confirmed; disconnect in Android Bluetooth settings.');}throw e;}finally{previewing=false;}
}

import {runHm1Print,type PrintOptions,type PrintResult} from './protocol/hm1Print';
export async function runCameraPrint(profile:DeviceProfile,jpeg:Uint8Array,options:PrintOptions):Promise<PrintResult>{
  if(reading||previewing||printing||receiving)throw Error('A camera operation is already running.');
  printing=true;
  try{return await runHm1Print(await binaryLink(profile),jpeg,options);}
  catch(e){try{await closeDevice(profile);}catch{throw Error('Print failed and disconnect could not be confirmed. Check the camera and film before trying again.');}throw e;}finally{printing=false;}
}

import {runHm1PrintedPhoto,type ReceiveOptions,type ReceivedHm1Photo} from './protocol/hm1PrintedPhoto';
export async function receiveCameraPrintedPhoto(profile:DeviceProfile,options:ReceiveOptions):Promise<ReceivedHm1Photo>{
 if(reading||previewing||printing||receiving)throw Error('A camera operation is already running.');
 receiving=true;
 try{return await runHm1PrintedPhoto(await binaryLink(profile),options);}
 catch(e){try{await closeDevice(profile);}catch{throw Error('Transfer failed and disconnect could not be confirmed. Disconnect in Android Bluetooth settings.');}throw e;}finally{receiving=false;}
}

// Fail-closed API: no raw device writer is exposed in this release.
import { rejectUnverifiedWrite } from './protocol/capabilities';
export async function writeBytes(_profile:DeviceProfile, bytes:Uint8Array):Promise<never> {
  return rejectUnverifiedWrite(bytes);
}
