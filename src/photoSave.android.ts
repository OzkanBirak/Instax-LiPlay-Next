import {Platform} from 'react-native';
import {File,Paths} from 'expo-file-system';
import {getAssetInfoAsync} from 'expo-media-library/legacy';
import * as MediaLibrary from 'expo-media-library';
export async function saveEditedPhoto(uri:string,name:string):Promise<void>{
  // Newer Android uses scoped storage; older Android and iOS may need write-only permission.
  if(Platform.OS!=='android'||Number(Platform.Version)<33){
    const permission=await MediaLibrary.requestPermissionsAsync(true,['photo']);
    if(!permission.granted)throw Error('Photo saving permission was denied. Use Share PNG to export instead.');
  }
  const target=new File(Paths.cache,name);
  if(target.exists)throw Error('A temporary export with this name already exists. Try saving again.');
  try{
    new File(uri).copy(target);
    await MediaLibrary.Asset.create(target.uri);
  }finally{try{if(target.exists)target.delete();}catch{}}
}

/** Use already granted access only; never request broad library access for timestamps. */
export async function readLibraryPhotoDate(assetId:string):Promise<number|undefined>{
  try{
    const permission=await MediaLibrary.getPermissionsAsync(false,['photo']);
    if(!permission.granted)return undefined;
    // ImagePicker supplies legacy asset identifiers and expects milliseconds.
    const {creationTime}=await getAssetInfoAsync(assetId,{shouldDownloadFromNetwork:false});
    return creationTime&&Number.isFinite(creationTime)&&creationTime>0?creationTime:undefined;
  }catch{return undefined;}
}
