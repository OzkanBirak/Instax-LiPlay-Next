import {useAppTheme,type ThemePalette} from './AppTheme';
import React,{useRef,useState} from 'react';
import {Linking,View} from 'react-native';
import {Pressable,Text,TextInput} from './ui';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {legacySoundUrl} from './protocol/cameraMedia';
import {driveFolderLink,hash} from './soundArchive';

const prefix='liplay-legacy-sound-v1:';
function key(value:string){const url=legacySoundUrl(value);return prefix+hash(Uint8Array.from(url,c=>c.charCodeAt(0)));}
function actionStyle(disabled:boolean,p:ThemePalette){return {minHeight:48,padding:12,borderRadius:24,backgroundColor:p.container,justifyContent:'center' as const,opacity:disabled?.45:1};}
function Action({label,disabled=false,onPress}:{label:string;disabled?:boolean;onPress:()=>void}){
 const p=useAppTheme().palette;
 return <Pressable accessibilityRole="button" disabled={disabled} style={actionStyle(disabled,p)} onPress={onPress}><Text style={{color:p.text,fontWeight:'700',textAlign:'center'}}>{label}</Text></Pressable>;
}
/** Manual owner association only. No DNS, network interception, automatic opening or server lookup. */
export default function LegacySoundLookup({verifiedDriveLink,captureId,disabled=false}:{verifiedDriveLink:string|null;captureId:string|null;disabled?:boolean}){
 const p=useAppTheme().palette;
 const [raw,setRaw]=useState(''),[agreed,setAgreed]=useState(false),[result,setResult]=useState<string|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const run=async(mode:'save'|'find'|'delete')=>{
  if(lock.current)return;lock.current=true;setBusy(true);setResult(null);setStatus('');
  try{
   const id=key(raw);
   if(mode==='save'){
    if(!agreed||!verifiedDriveLink||!captureId)throw Error('Confirm the matching archive first.');
    const target=driveFolderLink(verifiedDriveLink),existing=await AsyncStorage.getItem(id);
    const record=JSON.stringify({version:1,captureId,drive:target});
    if(existing&&existing!==record)throw Error('A different archive is already linked. Remove that association first.');
    await AsyncStorage.setItem(id,record);setStatus('Association saved on this installation only.');
   }else if(mode==='delete'){await AsyncStorage.removeItem(id);setAgreed(false);setStatus('Local association removed. Drive files and printed QR are unchanged.');}
   else{
    const stored=await AsyncStorage.getItem(id);if(!stored){setStatus('No local association found. Restore your own archive or use the official download option.');return;}
    const record=JSON.parse(stored);if(record.version!==1||typeof record.captureId!=='string'||!/^[a-f0-9]{64}$/.test(record.captureId)||typeof record.drive!=='string')throw Error('Invalid local association.');
    setResult(driveFolderLink(record.drive));setStatus('Local match found. Drive permissions still apply.');
   }
  }catch(e){setStatus(String(e));}finally{lock.current=false;setBusy(false);}
 };
 const unavailable=busy||disabled;
 return <View style={{gap:10,padding:12,backgroundColor:p.surfaceHigh,borderRadius:20}}>
  <Text style={{fontSize:16,fontWeight:'700',color:p.text}}>Existing Sound Print lookup</Text>
  <Text style={{fontSize:13,color:p.muted}}>For your own old prints, copy the original QR URL from a scanner and paste it here. Match it to a confirmed archive. Normal QR scanners still open Fujifilm. This feature never downloads from or impersonates Fujifilm.</Text>
  <TextInput accessibilityLabel="Original Fujifilm Sound Print QR URL" editable={!unavailable} autoCapitalize="none" autoCorrect={false} value={raw} onChangeText={v=>{setRaw(v);setAgreed(false);setResult(null);setStatus('');}} placeholder="https://sound.instax.com/..." style={{padding:12,minHeight:48,borderRadius:16,backgroundColor:p.surface,borderWidth:1,borderColor:p.outline,color:p.text}}/>
  <Pressable accessibilityRole="checkbox" accessibilityState={{checked:agreed,disabled:unavailable||!verifiedDriveLink}} disabled={unavailable||!verifiedDriveLink} onPress={()=>setAgreed(v=>!v)} style={{minHeight:48,flexDirection:'row',alignItems:'center',gap:8}}><Text style={{fontSize:20,color:p.text}}>{agreed?'[x]':'[ ]'}</Text><Text style={{flex:1,color:p.muted}}>I own this Sound Print and confirm that the currently selected archive is the same capture.</Text></Pressable>
  <Action label="Save local QR association" disabled={unavailable||!raw.trim()||!agreed||!verifiedDriveLink||!captureId} onPress={()=>void run('save')}/>
  <Action label="Find my archived Sound Print" disabled={unavailable||!raw.trim()} onPress={()=>void run('find')}/>
  <Action label="Remove local QR association" disabled={unavailable||!raw.trim()} onPress={()=>void run('delete')}/>
  {result&&<Action label="Open matched Drive folder" disabled={unavailable} onPress={()=>void Linking.openURL(result).catch(()=>setStatus('Could not open Drive folder.'))}/>}
  <Text style={{fontSize:12,color:p.muted}}>The old URL is hashed; the Drive link and capture hash are stored in ordinary local app storage, not encrypted. Clearing app data loses these associations. No automatic synchronization or recovery. Keep your own backup; never share private QR links.</Text>
  {!!status&&<Text accessibilityLiveRegion="polite" style={{fontSize:13,color:p.text}}>{status}</Text>}
 </View>;
}
