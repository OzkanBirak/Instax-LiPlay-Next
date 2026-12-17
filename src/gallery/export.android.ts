import {Directory,File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type {MediaFile} from './model';
export async function exportOriginal(uri:string,file:MediaFile):Promise<void>{
  if(!await Sharing.isAvailableAsync())throw Error('Sharing originals is unavailable on this device.');
  const stem=(file.name.split(/[\\/]/).pop()||'original.'+file.extension).replace(/\.[a-zA-Z0-9]+$/,'').replace(/[^a-zA-Z0-9._ -]/g,'_').replace(/^\.+|\.+$/g,'').trim().slice(0,120);
  const name=(stem||'original')+'.'+file.extension;
  // A cache copy keeps the original filename without exposing the private Gallery directory.
  const dir=new Directory(Paths.cache,'gallery-export-'+Date.now()+'-'+Math.random().toString(36).slice(2,8));
  dir.create({intermediates:true});const target=new File(dir,name);
  new File(uri).copy(target);
  await Sharing.shareAsync(target.uri,{mimeType:file.mime,dialogTitle:'Export original media'});
}
