import type { DeviceProfile } from './theme';
export const discoverPaired = async (): Promise<DeviceProfile[]> => { throw new Error('Paired device discovery requires the Android native build.'); };
export function subscribeDisconnected(_listener:(address:string|null)=>void):()=>void {return ()=>{};}
export const connectDevice = async (_profile: DeviceProfile, _quiet=false): Promise<void> => { throw new Error('A Bluetooth RFCOMM bridge for Windows, Linux, and the web is not implemented yet.'); };
export const disconnectDevice = async (_profile: DeviceProfile): Promise<void> => {};

// Fail-closed API: no raw device writer is exposed in this release.
import { rejectUnverifiedWrite } from './protocol/capabilities';
export async function writeBytes(_profile:DeviceProfile, bytes:Uint8Array):Promise<never> {
  return rejectUnverifiedWrite(bytes);
}

import type {LiPlayStatus} from './protocol/liplayStatusSession';
export async function readCameraStatus(_profile:DeviceProfile):Promise<LiPlayStatus>{throw Error('Use the Android native build or the Nobara read-only diagnostic.');}

import type {PreviewOptions,PreviewResult} from './protocol/hm1Preview';
export async function runCameraPreview(_profile:DeviceProfile,_options:PreviewOptions):Promise<PreviewResult>{throw Error('Experimental live preview requires the Android native build.');}

import type {PrintOptions,PrintResult} from './protocol/hm1Print';
export async function runCameraPrint(_profile:DeviceProfile,_jpeg:Uint8Array,_options:PrintOptions):Promise<PrintResult>{throw Error('Experimental direct printing requires the Android native build.');}

import type {ReceiveOptions,ReceivedHm1Photo} from './protocol/hm1PrintedPhoto';
export async function receiveCameraPrintedPhoto(_profile:DeviceProfile,_options:ReceiveOptions):Promise<ReceivedHm1Photo>{throw Error('Experimental printed-photo retrieval requires the Android native build.');}
