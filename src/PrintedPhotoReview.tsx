import {deviceCopyMessage,type GalleryItem} from './gallery/model';
import {useAppTheme,type ThemePalette} from './AppTheme';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Image,Modal,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import {Pressable,Text} from './ui';
import {C,type DeviceProfile} from './theme';
import {useKeepAwake} from 'expo-keep-awake';
import {copyReceivedHm1Photo,type ReceiveOptions,type ReceiveProgress,type ReceivedHm1Photo} from './protocol/hm1PrintedPhoto';
import {previewDataUri} from './protocol/hm1Preview';
import {defaultPrintedTransferRotation,rotatePreview,orientedImageDimensions,printedReviewGeometry,type PreviewRotation} from './previewOrientation';

type Props={device:DeviceProfile;connected:boolean;onReceive:(device:DeviceProfile,options:ReceiveOptions)=>Promise<ReceivedHm1Photo>;onSave:(photo:ReceivedHm1Photo,rotation:PreviewRotation)=>Promise<GalleryItem>;onClose:()=>void;onGallery:()=>void};
export default function PrintedPhotoReview({device,connected,onReceive,onSave,onClose,onGallery}:Props){
 const {palette:p,reducedMotion}=useAppTheme();
 const s=React.useMemo(()=>makeS(p),[p]);
 useKeepAwake('hm1-printed-photo-review');
 const [progress,setProgress]=useState<ReceiveProgress|null>(null),[photo,setPhoto]=useState<ReceivedHm1Photo|null>(null);
 const [rotation,setRotation]=useState<PreviewRotation>(0);
 const [saveMessage,setSaveMessage]=useState('');
 const [error,setError]=useState(''),[cancelled,setCancelled]=useState(false),[decoded,setDecoded]=useState(false),[saving,setSaving]=useState(false),[saved,setSaved]=useState(false);
 const started=useRef(false),active=useRef(false),saveLock=useRef(false),controller=useRef<AbortController|null>(null);
 const uri=useMemo(()=>photo?previewDataUri(copyReceivedHm1Photo(photo)):null,[photo]);
 const {height,width}=useWindowDimensions();
 const dims=photo?orientedImageDimensions(photo.width,photo.height,rotation):{width:1,height:1};
 const geometry=printedReviewGeometry(photo?.width??1,photo?.height??1,rotation,Math.max(1,Math.min(340,width-76)),Math.max(1,height*.42));
 const {displayWidth:photoWidth,displayHeight:photoHeight,imageWidth,imageHeight,left,top}=geometry;
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{if(state!=='active')controller.current?.abort();});
  return()=>{sub.remove();controller.current?.abort();};
 },[]);
 const start=async()=>{
  if(started.current||!connected||AppState.currentState!=='active')return;
  started.current=true;active.current=true;const abort=new AbortController();controller.current=abort;setProgress({stage:'checking'});
  try{const received=await onReceive(device,{signal:abort.signal,onProgress:setProgress});if(!abort.signal.aborted){setRotation(defaultPrintedTransferRotation(received.width,received.height));setPhoto(received);}else setCancelled(true);}
  catch(e){setError(String(e));}
  finally{active.current=false;controller.current=null;setProgress(null);}
 };
 const cancel=()=>{if(active.current){setCancelled(true);controller.current?.abort();}};
 const close=()=>{if(!active.current&&!saveLock.current)onClose();};
 const save=async()=>{
  if(!photo||!decoded||saveLock.current||saved)return;
  saveLock.current=true;setSaving(true);setError('');
  try{const item=await onSave(photo,rotation);setSaveMessage(deviceCopyMessage(item));setSaved(true);}
  catch(e){setError('Could not save the photograph: '+String(e));}
  finally{saveLock.current=false;setSaving(false);}
 };
 const busy=progress!==null;
 const label=cancelled?'Cancelling…':progress?.stage==='checking'?'Checking camera identity…':progress?.stage==='listing'?'Checking camera transfer queue…':progress?.stage==='waiting'?'Waiting for camera · '+progress.secondsLeft+' s':progress?.stage==='receiving'?'Receiving image · '+progress.received+' / '+progress.total:'Finishing transfer…';
 return <Modal visible animationType={reducedMotion?"none":"fade"} transparent onRequestClose={close}><View style={s.overlay}><View style={s.panel}><ScrollView contentContainerStyle={s.content}>
  <Text style={s.title}>Transfer printed photo</Text>
  <Text style={s.muted}>{device.name} · HM1 3.09 trial</Text>
  {!started.current&&<Text style={s.muted}>Start the receiver, then select and send one previously printed photo using the camera's printed-image transfer menu. No print or shutter command is sent.</Text>}
  {busy&&<View accessibilityLiveRegion="polite" style={{gap:8}}><Text style={s.white}>{label}</Text>
   {progress.stage==='waiting'&&<View style={{gap:8}}>
    <Text style={s.muted}>On the LiPlay: open MENU/OK, choose the printed-image transfer option, select one previously printed photo and confirm transfer on the camera.</Text>
    <Text style={s.muted}>Keep this screen open. Do not choose reprint or press the print button.</Text>
    {progress.otherMarkers>0&&<Text style={s.muted}>Other camera markers are present; waiting for the supported one-photo selection.</Text>}
   </View>}
   {progress.stage==='receiving'&&<View style={s.track}><View style={[s.fill,{width:`${100*progress.received/progress.total}%` as `${number}%`}]}/></View>}
  </View>}
  {photo&&uri&&<View style={{gap:12}}>
   <View style={{width:photoWidth,height:photoHeight,alignSelf:'center',overflow:'hidden',backgroundColor:p.surface}}>
    <Image accessibilityLabel="Received printed photograph" source={{uri}} resizeMode="contain" style={{position:'absolute',width:imageWidth,height:imageHeight,left,top,transform:[{rotate:`${rotation}deg`}]}} onLoad={()=>setDecoded(true)} onError={()=>{setDecoded(false);setError('The photograph could not be decoded. Nothing was saved.');}}/>
   </View>
   <Text style={s.muted}>View: {dims.width} × {dims.height} · Original JPEG: {photo.width} × {photo.height} · {Math.ceil(photo.bytes/1024)} KiB</Text>
   <Pressable accessibilityRole="button" accessibilityLabel="Rotate photo" disabled={saving||saved} onPress={()=>setRotation(rotatePreview)} style={[s.secondary,(saving||saved)&&{opacity:.45}]}><Text style={s.white}>Rotate photo · {rotation}°</Text></Pressable>
   <Text style={s.muted}>The selected orientation is saved as a separate view. The original camera JPEG is preserved.</Text>
  </View>}
  {!!error&&<Text style={s.warning}>{error}</Text>}
  {!started.current&&<Pressable accessibilityRole="button" disabled={!connected} style={[s.primary,!connected&&{opacity:.45}]} onPress={()=>void start()}><Text style={s.primaryText}>{connected?'Start waiting for camera':'Connect camera first'}</Text></Pressable>}
  {busy&&<Pressable accessibilityRole="button" disabled={cancelled} onPress={cancel} style={[s.secondary,cancelled&&{opacity:.45}]}><Text style={s.white}>Cancel transfer</Text></Pressable>}
  {photo&&!saved&&<Pressable accessibilityRole="button" disabled={!decoded||saving} onPress={()=>void save()} style={[s.primary,(!decoded||saving)&&{opacity:.45}]}><Text style={s.primaryText}>{saving?'Saving…':decoded?'Save to Gallery':'Checking image…'}</Text></Pressable>}
  {saved&&<><Text style={s.white}>{saveMessage}</Text><Pressable accessibilityRole="button" style={s.primary} onPress={onGallery}><Text style={s.primaryText}>Open Gallery</Text></Pressable></>}
  {!busy&&<Pressable accessibilityRole="button" disabled={saving} onPress={close} style={s.secondary}><Text style={s.white}>{photo&&!saved?'Discard unsaved photo':started.current?'Close':'Cancel'}</Text></Pressable>}
 </ScrollView></View></View></Modal>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({
 overlay:{flex:1,backgroundColor:'rgba(0,0,0,.75)',alignItems:'center',justifyContent:'center',padding:16},
 panel:{width:'100%',maxWidth:480,maxHeight:'94%',backgroundColor:p.surface,borderRadius:28,overflow:'hidden'},
 content:{padding:20,gap:14},title:{color:p.text,fontSize:24,fontWeight:'700'},muted:{color:p.muted,fontSize:13,lineHeight:20},
 warning:{color:p.primary,fontSize:14,lineHeight:21},white:{color:p.text,fontSize:14,lineHeight:21,fontWeight:'600',textAlign:'center'},
 primary:{backgroundColor:p.primary,padding:15,minHeight:48,borderRadius:24,alignItems:'center',justifyContent:'center'},primaryText:{color:p.onPrimary,fontWeight:'700',textAlign:'center'},
 secondary:{backgroundColor:p.surface,padding:15,minHeight:48,borderRadius:24,alignItems:'center'},track:{height:8,borderRadius:5,backgroundColor:p.surfaceHigh,overflow:'hidden'},fill:{height:8,borderRadius:5,backgroundColor:p.container}
});
