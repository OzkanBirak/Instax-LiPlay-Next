import type {Asset,PermissionResponse,PagedInfo} from 'expo-media-library';
export type DevicePhoto=Asset;
export type LibraryPermission=PermissionResponse;
export const deviceGallerySupported=false;
export async function photoPermission(_request=false):Promise<LibraryPermission>{throw Error('Automatic device-library browsing is unavailable on this platform. Select local files instead.');}
export async function devicePhotoPage(_after?:string):Promise<PagedInfo<DevicePhoto>>{throw Error('Device gallery is unavailable.');}
export async function originalDevicePhoto(_asset:DevicePhoto):Promise<string>{throw Error('Device gallery is unavailable.');}
export async function managePhotoAccess():Promise<void>{throw Error('Device gallery is unavailable.');}
export function observePhotos(_refresh:()=>void):()=>void{return ()=>{};}
