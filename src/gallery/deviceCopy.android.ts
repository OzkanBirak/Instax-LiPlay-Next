import {File,Paths} from 'expo-file-system';
import {saveEditedPhoto} from '../photoSave';
import {jpegWithOrientation} from './metadata';
import type {GalleryRecord} from './model';
export async function copyToDevice(record:GalleryRecord,bytes:Uint8Array):Promise<'saved'>{
 const copy=record.photo.extension==='jpg'&&record.postviewRotation?jpegWithOrientation(bytes,record.postviewRotation):bytes;
 const suffix=record.id.slice(0,12)+'-'+Date.now()+'.'+record.photo.extension;
 const file=new File(Paths.cache,'mirror-'+suffix);
 try{file.create();file.write(copy);await saveEditedPhoto(file.uri,'Instax-'+suffix);return 'saved';}
 finally{try{if(file.exists)file.delete();}catch{}}
}
