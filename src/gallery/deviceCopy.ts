import type {GalleryRecord} from './model';
export async function copyToDevice(_record:GalleryRecord,_bytes:Uint8Array):Promise<'unsupported'|'saved'> {return 'unsupported';}
