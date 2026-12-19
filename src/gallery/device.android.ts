import {File,Paths} from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import {Platform} from 'react-native';
import {nativePhotoMetadata} from './metadata';
import * as MediaLibrary from 'expo-media-library/legacy';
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
function normalized(uri?:string|null):string|undefined{
 if(!uri)return undefined;
 if(uri.startsWith('/'))return 'file://'+uri;
 return /^(file|content|ph|assets-library):\/\//.test(uri)?uri:undefined;
}
async function deviceSources(photo:DevicePhoto){
 // Android's file:// DCIM path may be inaccessible under scoped storage,
 // even if its MediaStore thumbnail is visible. Use the authorized item URI.
 const info=await MediaLibrary.getAssetInfoAsync(photo.id,{shouldDownloadFromNetwork:false}).catch(()=>null);
 const content=Platform.OS==='android'&&/^\d+$/.test(photo.id)?'content://media/external/images/media/'+photo.id:undefined;
 const uris=[content,normalized(info?.localUri),normalized(info?.uri),normalized(photo.uri)].filter((v):v is string=>!!v);
 return {uris:[...new Set(uris)],info};
}
export async function deviceViewSources(photo:DevicePhoto):Promise<string[]>{
 const result=await deviceSources(photo);return result.uris;
}
export async function deviceOriginal(photo:DevicePhoto):Promise<MediaInput> {
 const {uris,info}=await deviceSources(photo);
 const name=info?.filename||photo.name;
 for(const uri of [...uris].sort((a,b)=>Number(!a.startsWith('file://'))-Number(!b.startsWith('file://')))){
  if(uri.startsWith('file://')){
   try{const file=new File(uri);if(file.exists&&file.size>0)return {uri,name,metadata:nativePhotoMetadata(info?.exif,info?.location)};}catch{}
  }
  if(uri.startsWith('content://')){
   const ext=name.match(/\.[a-z0-9]{1,8}$/i)?.[0]||'.jpg';
   const dest=new File(Paths.cache,'instax-device-'+photo.id.replace(/[^a-z0-9_-]/gi,'_')+'-'+Date.now()+ext);
   try{
    try{new File(uri).copy(dest);}catch{if(dest.exists)dest.delete();await LegacyFileSystem.copyAsync({from:uri,to:dest.uri});}
    if(!dest.exists||dest.size<=0||dest.size>64*1024*1024)throw Error('Original cannot be read or exceeds 64 MiB.');
    return {uri:dest.uri,name,size:dest.size,metadata:nativePhotoMetadata(info?.exif,info?.location)};
   }catch{try{if(dest.exists)dest.delete();}catch{}}
  }
 }
 throw Error('This original is not available locally. Check the photo permission or use the system photo picker.');
}
