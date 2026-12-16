import {Directory, File, Paths} from 'expo-file-system';
import {hash} from '../soundArchive';
import {assertMediaSize,fileKey,type MediaFile,type MediaInput} from './model';
const directory = () => new Directory(Paths.document,'gallery-v1');
const target = (file: MediaFile) => new File(directory(),fileKey(file));
export async function originalBytes(input: MediaInput): Promise<Uint8Array> {
  if (input.size != null) assertMediaSize(input.size);
  const uri = input.uri.startsWith('/') ? 'file://' + input.uri : input.uri;
  if (!/^(file|content):\/\//.test(uri)) throw Error('Select a local media file.');
  const file = new File(uri);
  if (file.size > 0) assertMediaSize(file.size);
  const bytes = await file.bytes(); assertMediaSize(bytes.length); return bytes;
}
export async function persistFile(file: MediaFile, bytes: Uint8Array): Promise<void> {
  const dir = directory(); if (!dir.exists) dir.create({intermediates:true,idempotent:true});
  const dest = target(file);
  if (dest.exists) {
    if (dest.size !== bytes.length || hash(await dest.bytes()) !== file.hash) throw Error('Stored original failed its integrity check.');
    return;
  }
  try { dest.create(); dest.write(bytes); if (dest.size !== bytes.length) throw Error('Incomplete media write.'); }
  catch (error) { try { if (dest.exists) dest.delete(); } catch {} throw error; }
}
export async function fileUri(file: MediaFile): Promise<string> {
  const dest = target(file);
  if (!dest.exists || dest.size !== file.size) throw Error('A stored original is missing or incomplete.');
  return dest.uri;
}
