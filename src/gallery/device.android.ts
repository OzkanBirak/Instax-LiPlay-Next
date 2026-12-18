import {nativePhotoMetadata} from './metadata';
import * as MediaLibrary from 'expo-media-library';
import type {DevicePhoto,MediaInput} from './model';
export type DevicePermission = 'all' | 'limited' | 'denied' | 'blocked' | 'unsupported';
type Permission = Awaited<ReturnType<typeof MediaLibrary.getPermissionsAsync>>;
function classify(p:Permission):DevicePermission {
  if (p.accessPrivileges==='limited') return 'limited';
  return p.granted ? 'all' : p.canAskAgain ? 'denied' : 'blocked';
}
export async function devicePermission(request=false):Promise<DevicePermission> {
  if (!await MediaLibrary.isAvailableAsync())return 'unsupported';
  const p=request?await MediaLibrary.requestPermissionsAsync(false,['photo']):await MediaLibrary.getPermissionsAsync(false,['photo']);
  return classify(p);
}
export async function manageDeviceSelection():Promise<void> {await MediaLibrary.presentPermissionsPickerAsync(['photo']);}
export async function devicePage(after?:string):Promise<{photos:DevicePhoto[];cursor?:string;total:number}> {
  const page=await MediaLibrary.getAssetsAsync({mediaType:'photo',first:60,after,sortBy:[['creationTime',false]]});
  return {photos:page.assets.map(a=>({id:a.id,uri:a.uri,name:a.filename,width:a.width,height:a.height,date:a.creationTime>0?a.creationTime:undefined})),
    cursor:page.hasNextPage?page.endCursor:undefined,total:page.totalCount};
}
export function subscribeDevicePhotos(refresh:()=>void):()=>void {
  const sub=MediaLibrary.addListener(refresh);return ()=>sub.remove();
}
export async function deviceOriginal(photo:DevicePhoto):Promise<MediaInput> {
  const info=await MediaLibrary.getAssetInfoAsync(photo.id,{shouldDownloadFromNetwork:false});
  const uri=info?.localUri||info?.uri;
  if(!uri||!(/^(file|content):\/\//.test(uri)||uri.startsWith('/')))throw Error('This original is not available locally. Download it to the device first.');
  return {uri,name:info.filename||photo.name,metadata:nativePhotoMetadata(info.exif,info.location)};
}
