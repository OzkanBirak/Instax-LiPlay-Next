import {Platform} from 'react-native';
import {File,Paths} from 'expo-file-system';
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
    await MediaLibrary.saveToLibraryAsync(target.uri);
  }finally{try{if(target.exists)target.delete();}catch{}}
}
