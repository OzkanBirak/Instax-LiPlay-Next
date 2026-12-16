import * as MediaLibrary from 'expo-media-library';
import {PAGE_SIZE} from './galleryModel';
export type DevicePhoto=MediaLibrary.Asset;
export type LibraryPermission=MediaLibrary.PermissionResponse;
export const deviceGallerySupported=true;
export function photoPermission(request=false){return request?MediaLibrary.requestPermissionsAsync(false,['photo']):MediaLibrary.getPermissionsAsync(false,['photo']);}
export function devicePhotoPage(after?:string){return MediaLibrary.getAssetsAsync({first:PAGE_SIZE,after,mediaType:['photo'],sortBy:[['creationTime',false]]});}
export async function originalDevicePhoto(asset:DevicePhoto){const info=await MediaLibrary.getAssetInfoAsync(asset,{shouldDownloadFromNetwork:true});return info.localUri||info.uri;}
export async function managePhotoAccess(){await MediaLibrary.presentPermissionsPickerAsync(['photo']);}
export function observePhotos(refresh:()=>void){const sub=MediaLibrary.addListener(refresh);return ()=>sub.remove();}
