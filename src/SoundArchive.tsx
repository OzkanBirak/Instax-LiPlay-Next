import {useAppTheme,type ThemePalette} from './AppTheme';
import React, { useState } from 'react';
import {Image,Linking,Platform,StyleSheet,View} from 'react-native';
import {Pressable,Text,TextInput} from './ui';
import * as DocumentPicker from 'expo-document-picker';
import { buildArchive, buildQr, buildSoundLinkQr, captureTime, readExifCapture, driveFolderLink, restoreArchive, MAX_ARCHIVE_BYTES, MAX_ZIP_BYTES, type Media, type Archive, type CaptureTime, type QrLayout } from './soundArchive';
import { readArchiveMedia, saveLocalArchive, shareLocalArchive, restoreArchivePhoto } from './archiveStorage';
import {dcfPairHint,inspectWave} from './protocol/cameraMedia';
import {importGalleryArchive} from './gallery/store';
import LegacySoundLookup from './LegacySoundLookup';
import { authorizeDrive, canUseDriveAuth, loadGoogleIdentity, uploadArchive } from './driveArchive';

type Picked=Media&{uri:string};
function Action({label,onPress,disabled=false,secondary=false}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);return <Pressable disabled={disabled} accessibilityRole="button" onPress={onPress} style={[s.action,secondary&&s.secondary,disabled&&{opacity:.42}]}><Text style={s.actionText}>{label}</Text></Pressable>;}
function Check({label,checked,onChange,disabled=false}:{label:string;checked:boolean;onChange:(v:boolean)=>void;disabled?:boolean}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);return <Pressable disabled={disabled} accessibilityRole="checkbox" accessibilityState={{checked,disabled}} onPress={()=>onChange(!checked)} style={s.check}><View style={[s.box,checked&&{backgroundColor:p.container}]}><Text>{checked?'✓':''}</Text></View><Text style={{flex:1,color:p.text,fontSize:13,lineHeight:19}}>{label}</Text></Pressable>;}
export default function SoundArchive({onApply}:{onApply:(photoUri:string,qr:QrLayout,capture:CaptureTime)=>void}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  const [expanded,setExpanded]=useState(false),[photo,setPhoto]=useState<Picked|null>(null),[sound,setSound]=useState<Picked|null>(null);
  const [time,setTime]=useState(''),[offset,setOffset]=useState(''),[exif,setExif]=useState(false),[paired,setPaired]=useState(false);
  const [customLink,setCustomLink]=useState(''),[customConfirmed,setCustomConfirmed]=useState(false);
  const [archive,setArchive]=useState<Archive|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[link,setLink]=useState(''),[confirmed,setConfirmed]=useState(false),[saved,setSaved]=useState(false),[publicLink,setPublicLink]=useState(false);
  const [clientId,setClientId]=useState(''),[prepared,setPrepared]=useState(false),[session,setSession]=useState<{token:string;expiresAt:number}|null>(null);
  const [waveInfo,setWaveInfo]=useState('');
  const invalidate=()=>{setArchive(null);setSaved(false);setConfirmed(false);setLink('');};
  async function pick(kind:'photo'|'sound'){
    setBusy(true);setMessage('');
    try{const result=await DocumentPicker.getDocumentAsync({type:kind==='photo'?'image/*':['audio/*','video/mp4','video/3gpp'],copyToCacheDirectory:true,multiple:false});
      if(result.canceled)return;const file=result.assets[0];if((file.size||0)>MAX_ARCHIVE_BYTES)throw Error('File exceeds 32 MB.');
      const bytes=await readArchiveMedia(file.uri);const item={uri:file.uri,name:file.name,mime:file.mimeType||'application/octet-stream',bytes};
      invalidate();setPaired(false);
      if(kind==='photo'){setPhoto(item);const c=readExifCapture(bytes);setTime(c?c.local.replace('T',' '):'');setOffset(c?.offset||'');setExif(!!c);}
      else {setSound(item);setWaveInfo('');if(/\.wav$/i.test(item.name)){try{const w=inspectWave(bytes);setWaveInfo('WAV header: format '+w.formatTag+', '+w.sampleRate+' Hz, '+w.channels+' channel(s), '+w.bitsPerSample+' bits'+(w.pcmDurationSeconds===null?'':', '+w.pcmDurationSeconds.toFixed(2)+' s PCM')+'. Original bytes unchanged.');}catch{setWaveInfo('WAV structure could not be validated. Verify the original file with an audio player.');}}}
    }catch(e){setMessage(String(e));}finally{setBusy(false);}
  }
  async function restore(){
    setBusy(true);setMessage('');
    try{
      const picked=await DocumentPicker.getDocumentAsync({type:['application/zip','application/x-zip-compressed','application/octet-stream'],copyToCacheDirectory:true,multiple:false});
      if(picked.canceled)return;
      const a=restoreArchive(await readArchiveMedia(picked.assets[0].uri,MAX_ZIP_BYTES));
      const uri=await restoreArchivePhoto(a);
      if(Platform.OS!=='web')await saveLocalArchive(a);
      const p=a.files[0],audio=a.files[1];
      setPhoto({...p,uri});setSound({...audio,uri:''});setTime(a.capture.local.replace('T',' '));setOffset(a.capture.offset||'');setExif(a.capture.source==='exif');setPaired(true);
      setWaveInfo('');setCustomConfirmed(false);setCustomLink('');setArchive(a);setSaved(true);setLink('');setConfirmed(false);try{await importGalleryArchive(a);setMessage('Backup restored; original photo and recording saved to Gallery. You can retry the Drive upload.');}catch{setMessage('Backup restored, but Gallery could not save its copy.');}
    }catch(e){setMessage(String(e));}finally{setBusy(false);}
  }
  async function backup(){
    if(!photo||!sound||!paired)return;
    setBusy(true);setMessage('');
    try{const a=buildArchive(photo,sound,captureTime(time,offset,exif?'exif':'user-confirmed'));
      await saveLocalArchive(a);setCustomConfirmed(false);setCustomLink('');setArchive(a);setSaved(true);setConfirmed(false);setLink('');try{await importGalleryArchive(a);setMessage(Platform.OS==='web'?'ZIP download requested and sound photo saved to Gallery. Verify the ZIP download.':'Local ZIP and sound photo saved to Gallery. Export a second copy before uploading.');}catch{setMessage('Backup prepared, but Gallery could not save its copy.');}
    }catch(e){setMessage(String(e));}finally{setBusy(false);}
  }
  async function sync(){
    if(!archive||!saved||!session||session.expiresAt<=Date.now()){setMessage('Authorize Google Drive and save the local backup first.');return;}
    setBusy(true);setConfirmed(false);setLink('');
    try{const url=await uploadArchive(archive,session.token,publicLink,setMessage);setLink(url);setConfirmed(true);setMessage('Photo, sound and manifest uploaded and checksums confirmed.');}
    catch(e){setMessage(String(e));}finally{setBusy(false);}
  }
  return <View style={s.container}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={s.header}><Text style={s.title}>Sound Archive</Text><Text style={s.title}>{expanded?'-':'+'}</Text></Pressable>
    {expanded&&<View style={s.content}>
      <Text style={s.heading}>Keep the sound with the photo</Text>
      <Text style={s.body}>Import your own photo and recorded sound. Save the original bytes and a capture-time manifest before creating a new sound QR. Direct camera sound extraction is not verified.</Text>
      <Action label="Restore saved Sound Archive ZIP" secondary disabled={busy} onPress={()=>void restore()}/>
      <Action label={photo?'Change photo: '+photo.name:'Select original photo'} disabled={busy} onPress={()=>void pick('photo')}/>
      {photo&&<Image source={{uri:photo.uri}} resizeMode="contain" style={{height:140,borderRadius:18,backgroundColor:p.container}}/>}
      <Action label={sound?'Change sound: '+sound.name:'Select sound file'} disabled={busy} onPress={()=>void pick('sound')}/>
      {!!waveInfo&&<Text style={s.body}>{waveInfo}</Text>}
      {photo&&sound&&dcfPairHint(photo.name,sound.name)!=='unknown'&&<Text style={s.body}>{dcfPairHint(photo.name,sound.name)==='matching-stem'?'LiPlay-style JPG/WAV filename stems match. Confirm the actual capture; filenames can repeat on different cards.':'LiPlay-style JPG/WAV filename stems differ. Check that these files are really from the same capture.'}</Text>}
      <Text style={s.label}>Capture time (YYYY-MM-DD HH:mm:ss)</Text>
      <TextInput accessibilityLabel="Capture time" editable={!busy} value={time} onChangeText={v=>{setTime(v);setExif(false);invalidate();}} placeholder="2026-12-12 14:37:26" style={s.input}/>
      <Text style={s.label}>{exif?'JPEG EXIF timestamp detected':'Confirm the actual camera capture time'} · Timezone offset (optional)</Text>
      <TextInput accessibilityLabel="Capture timezone offset" editable={!busy} value={offset} onChangeText={v=>{setOffset(v);setExif(false);invalidate();}} placeholder="+03:00 or leave unknown" style={s.input}/>
      <Check label="I confirm that this photo and audio are from the same capture, and the capture time is correct." checked={paired} disabled={busy} onChange={v=>{setPaired(v);invalidate();}}/>
      <Action label="Save local backup (ZIP)" disabled={busy||!photo||!sound||!paired||!time.trim()} onPress={()=>void backup()}/>
      {archive&&<><Text style={s.body}>Capture folder: {archive.folderName}</Text><Text style={s.body}>Original media preserved · SHA-256 manifest · {Math.round(archive.files.reduce((sum,f)=>sum+f.bytes.length,0)/1024)} KB of original media and metadata</Text>{Platform.OS!=='web'&&<Action label="Export backup to Files or Drive" secondary disabled={busy} onPress={()=>void shareLocalArchive(archive).catch(e=>setMessage(String(e)))}/>}</>}
      <Text style={s.heading}>Google Drive</Text>
      <Text style={s.body}>Private by default. Google Drive retention is not guaranteed forever. Keep an independent backup.</Text>
      {Platform.OS==='web'&&canUseDriveAuth()&&<><Text style={s.label}>Google Web OAuth client ID (optional)</Text><TextInput accessibilityLabel="Google Web OAuth client ID" editable={!busy} autoCapitalize="none" autoCorrect={false} value={clientId} onChangeText={v=>{setClientId(v);setSession(null);}} placeholder="...apps.googleusercontent.com" style={s.input}/>
      {!prepared?<Action label="Prepare Google sign-in" secondary disabled={busy} onPress={()=>{setBusy(true);void loadGoogleIdentity().then(()=>{setPrepared(true);setMessage('Google sign-in ready.');}).catch(e=>setMessage(String(e))).finally(()=>setBusy(false));}}/>:<Action label={session?'Authorize another session':'Authorize Google Drive'} secondary disabled={busy||!clientId.trim()} onPress={()=>{setBusy(true);void authorizeDrive(clientId).then(v=>{setSession(v);setConfirmed(false);setLink('');setMessage('Drive access granted for this session only.');}).catch(e=>setMessage(String(e))).finally(()=>setBusy(false));}}/>}
      <Check label="Anyone with the QR can access my photo and recorded audio. I explicitly choose link sharing." checked={publicLink} disabled={busy} onChange={v=>{setPublicLink(v);setConfirmed(false);setLink('');}}/>
      <Action label="Upload photo and sound to Drive" disabled={busy||!archive||!saved||!session} onPress={()=>void sync()}/>
      {!!session&&<Action label="Forget session token" secondary disabled={busy} onPress={()=>setSession(null)}/>}</>}
      <Text style={s.body}>Manual option (all platforms): Extract your saved ZIP, create a Drive folder named as above, upload the photo, sound and manifest, and copy the folder link. Set sharing yourself only if wanted. This app cannot verify manual uploads.</Text>
      <Action label="Open Google Drive" secondary disabled={busy} onPress={()=>void Linking.openURL('https://drive.google.com/drive/my-drive').catch(()=>setMessage('Could not open Google Drive.'))}/>
      <TextInput accessibilityLabel="Google Drive folder link" editable={!busy} value={link} onChangeText={v=>{setLink(v);setConfirmed(false);}} autoCapitalize="none" autoCorrect={false} placeholder="https://drive.google.com/drive/folders/..." style={s.input}/>
      <Check label="I have verified that both original files and the manifest are in this Drive folder and that the intended viewers can access it." checked={confirmed} disabled={busy||!archive||!saved||!link.trim()} onChange={setConfirmed}/>
      <Action label="Add Drive QR to Print Editor" disabled={busy||!photo||!archive||!saved||!confirmed||!link.trim()} onPress={()=>{try{onApply(photo!.uri,buildQr(driveFolderLink(link)),archive!.capture);}catch(e){setMessage(String(e));}}}/>
      <Text style={s.heading}>Other cloud or your own server</Text>
      <Text style={s.body}>Upload the saved recording or ZIP to Dropbox, OneDrive, Nextcloud, or your own HTTPS playback page. Use a stable sharing link and test access before printing. No automatic upload or credentials are required.</Text>
      <TextInput accessibilityLabel="Custom sound playback link" editable={!busy} value={customLink} onChangeText={v=>{setCustomLink(v);setCustomConfirmed(false);}} autoCapitalize="none" autoCorrect={false} placeholder="https://your-server.example/sound/..." style={s.input}/>
      <Check label="I verified this link plays the matching recording for its intended viewers. I understand that the printed QR is permanent." checked={customConfirmed} disabled={busy||!archive||!saved||!customLink.trim()} onChange={setCustomConfirmed}/>
      <Action label="Add custom sound QR to Print Editor" disabled={busy||!photo||!archive||!saved||!customConfirmed||!customLink.trim()} onPress={()=>{try{onApply(photo!.uri,buildSoundLinkQr(customLink),archive!.capture);}catch(e){setMessage(String(e));}}}/>
      <LegacySoundLookup key={(archive?.id||'none')+'|'+(confirmed?link:'')} disabled={busy} verifiedDriveLink={confirmed&&saved&&archive?link:null} captureId={archive?.id||null}/>
      <Text style={s.body}>New QR only. Existing Fujifilm QR codes cannot be redirected. Experimental Android HM1 printing verifies the new QR in the prepared JPEG; you can also export a 600 × 800 PNG for the official app.</Text>
      {!!message&&<Text accessibilityLiveRegion="polite" style={s.status}>{message}</Text>}
    </View>}
  </View>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({container:{marginTop:12,marginBottom:8},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:16,backgroundColor:p.surfaceHigh,borderRadius:24},title:{fontSize:16,fontWeight:'700',color:p.text},content:{gap:10,paddingVertical:12},heading:{fontSize:19,fontWeight:'700',marginTop:8,color:p.text},body:{fontSize:13,lineHeight:19,color:p.muted},label:{fontSize:12,fontWeight:'600',color:p.muted},input:{padding:12,borderRadius:16,backgroundColor:p.surface,borderWidth:1,borderColor:p.outline,color:p.text},action:{minHeight:48,borderRadius:24,backgroundColor:p.container,padding:12,alignItems:'center',justifyContent:'center'},secondary:{backgroundColor:p.container},actionText:{color:p.text,fontWeight:'700',textAlign:'center'},check:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:6},box:{width:27,height:27,borderWidth:1,borderColor:p.outline,borderRadius:8,alignItems:'center',justifyContent:'center'},status:{backgroundColor:p.surfaceHigh,padding:12,borderRadius:16,color:p.text,fontSize:13}});
