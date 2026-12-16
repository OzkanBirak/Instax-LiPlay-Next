import {Directory, File, Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {isFileKey} from './galleryModel';
function file(key:string){
  if(!isFileKey(key))throw Error('Invalid Gallery file key.');
  return new File(new Directory(Paths.document,'gallery-v1'),key);
}
export async function putGalleryFile(key:string,bytes:Uint8Array,_mime:string){
  const target=file(key);
  if(target.exists){if(target.size===bytes.length)return;throw Error('Existing Gallery file is damaged.');}
  const folder=new Directory(Paths.document,'gallery-v1');
  if(!folder.exists)folder.create({idempotent:true,intermediates:true});
  // Write to a staging path, then publish the original file, never a resized export.
  const staging=new File(folder,key+'.partial');
  try{if(staging.exists)staging.delete();staging.create();staging.write(bytes);staging.move(target);}
  catch(error){if(staging.exists&&staging.uri!==target.uri)staging.delete();throw error;}
}
export async function galleryFileUri(key:string){const target=file(key);if(!target.exists)throw Error('Original Gallery file is missing.');return target.uri;}
export async function readGalleryBytes(uri:string,max:number){const normalized=uri.startsWith('/')?'file://'+uri:uri;if(!/^(file|content):\/\//.test(normalized))throw Error('Choose a local media file.');const f=new File(normalized);if(!f.size||f.size>max)throw Error('Choose a nonempty file no larger than '+Math.floor(max/1048576)+' MB.');const bytes=await f.bytes();if(!bytes.length||bytes.length>max)throw Error('Invalid media size.');return bytes;}
export async function exportGalleryFile(uri:string,name:string,mime:string){
  if(!await Sharing.isAvailableAsync())throw Error('Sharing is unavailable.');
  const safe=name.replace(/[^a-zA-Z0-9_.-]/g,'_').slice(-120)||'media';
  const folder=new Directory(Paths.cache,'gallery-share-'+Date.now());folder.create({idempotent:true});
  const target=new File(folder,safe);
  new File(uri).copy(target);
  try{await Sharing.shareAsync(target.uri,{mimeType:mime,dialogTitle:'Save or share original'});}
  finally{try{folder.delete();}catch{}}
}
