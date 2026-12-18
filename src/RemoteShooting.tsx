import {deviceCopyMessage,type GalleryItem} from './gallery/model';
import {useAppTheme,type ThemePalette} from './AppTheme';
import React,{useEffect,useRef,useState} from 'react';
import {AppState,Image,Platform,StyleSheet,View,type LayoutChangeEvent} from 'react-native';
import {Pressable,Text} from './ui';
import {Image as PreviewImage} from 'expo-image';
import {Ionicons} from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import {C,type DeviceProfile} from './theme';
import {localStampNow} from './printAnnotations';
import RememberedScroll,{type ScrollMemory} from './RememberedScroll';
import type {EditorLayout,Rect} from './adaptiveLayout';
import {remoteRequest,type Flash,type Timer} from './protocol/remoteShootingCodec';
import {previewDataUri,copyCompletedHm1Postview,type CompletedHm1Postview,type PreviewOptions,type PreviewResult} from './protocol/hm1Preview';
import {DEFAULT_PREVIEW_ROTATION,rotatePreview,previewAspectRatio,previewImageGeometry,type PreviewRotation} from './previewOrientation';

type Props={layout:EditorLayout;scrollMemory:ScrollMemory;device?:DeviceProfile;deviceBusy:boolean;onPreview:(device:DeviceProfile,options:PreviewOptions)=>Promise<PreviewResult>;onSavePostview:(photo:CompletedHm1Postview,rotation:PreviewRotation)=>Promise<GalleryItem>;onPrintPostview:(photo:CompletedHm1Postview,rotation:PreviewRotation)=>Promise<void>;onGallery:()=>void;onBack:()=>void;onDevices:()=>void;onEdit:(uri:string,shutterTime:string)=>void};
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0').toUpperCase()).join(' ');
export default function RemoteShooting({layout,scrollMemory,device,deviceBusy,onPreview,onSavePostview,onPrintPostview,onGallery,onBack,onDevices,onEdit}:Props){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
 const [flash,setFlash]=useState<Flash>('auto'),[timer,setTimer]=useState<Timer>(0),[remoteTimer,setRemoteTimer]=useState<Timer>(0);
 const [appliedFlash,setAppliedFlash]=useState<Flash|null>(null),[pendingFlash,setPendingFlash]=useState<Flash|null>(null);
 const flashQueue=useRef<Flash|null>(null),flashBusy=useRef(false);
 const [demo,setDemo]=useState(false),[sample,setSample]=useState<string|null>(null),[captured,setCaptured]=useState(false),[remaining,setRemaining]=useState<number|null>(null),[message,setMessage]=useState('');
 const [shutterTime,setShutterTime]=useState<string|null>(null);
 const [liveUri,setLiveUri]=useState<string|null>(null);
 const [review,setReview]=useState<{photo:CompletedHm1Postview;uri:string}|null>(null);
 const [saved,setSaved]=useState(false),[saving,setSaving]=useState(false);
 const queued=useRef<Timer|null>(null),requested=useRef(false),saveLock=useRef(false);
 const cancelRequested=useRef(false),captureStarted=useRef(false);
 const [cancelPending,setCancelPending]=useState(false);
 const [rotation,setRotation]=useState<PreviewRotation>(DEFAULT_PREVIEW_ROTATION);
 const [finderSize,setFinderSize]=useState({width:0,height:0});
 const measureFinder=(event:LayoutChangeEvent)=>{const {width,height}=event.nativeEvent.layout;setFinderSize(old=>old.width===width&&old.height===height?old:{width,height});};
 const [previewState,setPreviewState]=useState<'idle'|'starting'|'live'|'countdown'|'capturing'|'stopping'>('idle');
 const preview=useRef<AbortController|null>(null),mounted=useRef(true),renderFailed=useRef(false);
 const previewActive=previewState!=='idle';
 const stopPreview=()=>{if(preview.current){preview.current.abort();setPreviewState('stopping');setLiveUri(null);setRemaining(null);}};
 useEffect(()=>{
   mounted.current=true;
   const subscription=AppState.addEventListener('change',state=>{
     if(state!=='active'&&preview.current){preview.current.abort();setPreviewState('stopping');setLiveUri(null);setRemaining(null);}
   });
   return ()=>{mounted.current=false;preview.current?.abort();subscription.remove();};
 },[]);
 const startPreview=async()=>{
   if(Platform.OS!=='android'||!device?.connected||deviceBusy||preview.current||demo||review)return;
   const controller=new AbortController();preview.current=controller;renderFailed.current=false;queued.current=null;requested.current=false;cancelRequested.current=false;captureStarted.current=false;setCancelPending(false);setRemaining(null);flashQueue.current=null;flashBusy.current=false;setAppliedFlash(null);setPendingFlash(null);
   setLiveUri(null);setMessage('Checking HM1 identity and firmware…');setPreviewState('starting');
   let last=0,lastUri:string|null=null;
   const active=()=>mounted.current&&preview.current===controller;
   try{
     const result=await onPreview(device,{
       signal:controller.signal,
       onStarted:()=>{if(active()&&!controller.signal.aborted){setPreviewState('live');setMessage('Live preview started. Wait for an image before taking a photo.');}},
       takeFlash:()=>{const value=flashQueue.current;flashQueue.current=null;return value;},
       onFlashApplied:value=>{flashBusy.current=false;if(active()&&!controller.signal.aborted){
         setAppliedFlash(value);setPendingFlash(null);setMessage('Camera acknowledged flash '+value+'.');
       }},
       takeCapture:()=>{const take=queued.current;queued.current=null;return take;},
       onCountdown:seconds=>{if(active()&&!controller.signal.aborted&&!cancelRequested.current)setRemaining(seconds);},
       isCountdownCancelled:()=>cancelRequested.current,
       onCountdownCancelled:()=>{if(active()&&!controller.signal.aborted){
         requested.current=false;cancelRequested.current=false;setCancelPending(false);setRemaining(null);setPreviewState('live');setMessage('Self-timer cancelled. No shutter command was sent.');
       }},
       onCaptureStarted:()=>{captureStarted.current=true;if(active()){setRemaining(null);setCancelPending(false);setPreviewState('capturing');setMessage('Taking one digital photo and receiving its post-view…');}},
       onCaptured:photo=>{if(active()&&!controller.signal.aborted){
         setReview({photo,uri:previewDataUri(copyCompletedHm1Postview(photo))});setSaved(false);
       }},
       onFrame:jpeg=>{
         if(!active()||controller.signal.aborted||captureStarted.current||Date.now()-last<65)return;
         const uri=previewDataUri(jpeg);
         if(uri!==lastUri){last=Date.now();lastUri=uri;setLiveUri(uri);}
       }
     });
     if(active())setMessage(renderFailed.current?'Could not display a preview JPEG. Preview stopped.':result.reason==='captured'?'Photo received. Save the post-view to Gallery.':result.reason==='time-limit'?'60-second preview finished. Start another when ready.':'Preview stopped. Camera stays connected if the session is healthy.');
   }catch(e){if(active())setMessage('Camera session: '+String(e)+' Return to Devices and reconnect.');}
   finally{queued.current=null;flashQueue.current=null;flashBusy.current=false;requested.current=false;cancelRequested.current=false;captureStarted.current=false;if(active()){setPreviewState('idle');setRemaining(null);setCancelPending(false);setLiveUri(null);setPendingFlash(null);setAppliedFlash(null);}if(preview.current===controller)preview.current=null;}
 };
 const readyToCapture=previewState==='live'&&!!liveUri&&!requested.current&&!pendingFlash&&!flashBusy.current;
 const flashReady=Platform.OS==='android'&&!demo&&readyToCapture;
 const flashSelected=demo?flash:appliedFlash;
 const chooseFlash=(v:Flash)=>{
   if(demo){setFlash(v);return;}
   if(!flashReady||!preview.current||preview.current.signal.aborted||flashBusy.current||requested.current)return;
   flashBusy.current=true;flashQueue.current=v;setPendingFlash(v);setMessage('Applying flash '+v+'…');
 };
 const takePhoto=()=>{if(!readyToCapture||!preview.current||preview.current.signal.aborted||requested.current||flashBusy.current)return;
   requested.current=true;cancelRequested.current=false;captureStarted.current=false;queued.current=remoteTimer;
   if(remoteTimer>0){setRemaining(remoteTimer);setPreviewState('countdown');setMessage('Phone self-timer running…');}
   else{setPreviewState('capturing');setMessage('Waiting for the camera to take one photo…');}
 };
 const cancelRemoteCountdown=()=>{
   if(previewState!=='countdown'||!requested.current||captureStarted.current||cancelRequested.current)return;
   cancelRequested.current=true;setCancelPending(true);setMessage('Cancelling self-timer…');
 };
 const saveReview=async()=>{if(!review||saved||saveLock.current||previewActive)return;
   saveLock.current=true;setSaving(true);
   try{const item=await onSavePostview(review.photo,rotation);if(mounted.current){setSaved(true);setMessage(deviceCopyMessage(item)+' No print requested.');}}
   catch(e){if(mounted.current)setMessage('Could not save the post-view. Try saving again: '+String(e));}
   finally{saveLock.current=false;if(mounted.current)setSaving(false);}
 };
 const timeout=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timeout.current!==null)clearTimeout(timeout.current);},[]);
 const cancel=()=>{if(timeout.current!==null)clearTimeout(timeout.current);timeout.current=null;setRemaining(null);};
 const captureDemo=()=>{if(!demo||!sample||remaining!==null)return;setCaptured(false);setMessage('');const tick=(n:number)=>{if(n===0){timeout.current=null;setRemaining(null);setShutterTime(localStampNow());setCaptured(true);setMessage('Demo capture complete. No camera command was sent.');return;}setRemaining(n);timeout.current=setTimeout(()=>tick(n-1),1000);};tick(timer);};
 const pick=async()=>{try{const r=await DocumentPicker.getDocumentAsync({type:'image/*',multiple:false,copyToCacheDirectory:true});if(!r.canceled&&r.assets[0]){setSample(r.assets[0].uri);setCaptured(false);setMessage('Demo image loaded. This is not a live camera feed.');}}catch{setMessage('Could not open the image.');}};
 const hardwareFinder=Platform.OS==='android'&&!demo;
 const displayRatio=hardwareFinder?previewAspectRatio(rotation):4/3;
 const geometry=previewImageGeometry(finderSize.width,finderSize.height,rotation);
 const finderUri=review?.uri||liveUri;
 const finderImage=finderUri&&geometry?<PreviewImage source={{uri:finderUri}} contentFit="contain" cachePolicy="none" transition={0} style={{position:'absolute',width:geometry.width,height:geometry.height,left:geometry.left,top:geometry.top,transform:[{rotate:geometry.rotate}]}} onError={()=>{if(review){setMessage('Could not display the post-view JPEG. Its received bytes are still available.');}else{renderFailed.current=true;stopPreview();}}}/>:demo&&sample?<Image source={{uri:sample}} resizeMode="contain" style={StyleSheet.absoluteFillObject}/>:<View style={s.placeholder}><Ionicons name="camera-outline" size={56} color={p.muted}/><Text style={s.label}>{previewState==='starting'?'Connecting to live preview…':previewState==='live'?'Waiting for camera image…':previewState==='capturing'?'Receiving photograph…':previewState==='stopping'?'Stopping preview…':'Live view unavailable'}</Text><Text style={s.small}>{Platform.OS==='android'?'Connect an HM1 camera, then start preview':'Android native build required'}</Text></View>;
 const timerSelected=demo?timer:remoteTimer;
 const timerDisabled=demo?(remaining!==null||previewActive):Platform.OS!=='android'||!!review||requested.current||!!pendingFlash||(previewActive&&previewState!=='live');
 const finderBadge=demo?'DEMO · LOCAL IMAGE':review?(rotation%180===0?'POST-VIEW · 800 × 600':'POST-VIEW · 600 × 800'):(previewState==='live'||previewState==='countdown')?(rotation%180===0?'CAMERA PREVIEW · 160 × 120':'CAMERA PREVIEW · 120 × 160'):previewActive?'EXPERIMENTAL SESSION':device?.connected?'CAMERA CONNECTED':'CAMERA OFFLINE';
 const split=layout.mode!=='stacked';
 const pos=(r:Rect)=>({position:'absolute' as const,left:r.x,top:r.y,width:r.width,height:r.height});
 return <View style={{flex:1,backgroundColor:p.surface}}>
  {split&&<View style={[pos(layout.preview),{padding:8}]} accessibilityLabel="Remote preview">
  <View onLayout={measureFinder} style={[s.finder,{flex:1,aspectRatio:undefined,borderRadius:16}]}>
   {finderImage}
   <View style={s.badge}><Text style={s.badgeText}>{finderBadge}</Text></View>
   {remaining!==null&&<View style={s.count}><Text style={{fontSize:50,color:'#FFFFFF',fontWeight:'800'}}>{remaining}</Text></View>}
  </View>
</View>}
  <RememberedScroll key={split?'remote-split':'remote-stacked'} memory={scrollMemory} slot={split?'remote-tools':'remote-stacked'} style={pos(split?layout.tools:layout.area)} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
  <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={s.round}><Ionicons name="chevron-back" size={25} color={p.text}/></Pressable><Text style={s.headerText}>Remote Shooting</Text><View style={{width:48}}/></View>
  <Text style={s.title}>Frame the{'\n'}moment.</Text>
  <View style={s.status}><Ionicons name="bluetooth-outline" color={p.primary} size={22}/><View style={{flex:1}}><Text style={s.label}>{device?.name||'No camera selected'}</Text><Text style={s.small}>{device?.connected?'RFCOMM connected; experimental HM1 remote shooting available':'Camera not connected'}</Text></View><Pressable accessibilityRole="button" onPress={onDevices}><Text style={s.link}>Devices</Text></Pressable></View>

  {!split&&<View onLayout={measureFinder} style={[s.finder,{aspectRatio:displayRatio}]}>
   {finderImage}
   <View style={s.badge}><Text style={s.badgeText}>{finderBadge}</Text></View>
   {remaining!==null&&<View style={s.count}><Text style={{fontSize:50,color:'#FFFFFF',fontWeight:'800'}}>{remaining}</Text></View>}
  </View>}
  {Platform.OS==='android'&&!demo&&<>{previewActive?
    <Pressable accessibilityRole="button" disabled={previewState==='stopping'||previewState==='capturing'} onPress={stopPreview} style={s.secondary}><Text style={s.label}>{previewState==='stopping'?'Stopping camera…':previewState==='capturing'?'Receiving photograph…':'Stop live preview'}</Text></Pressable>:
    !review&&<Pressable accessibilityRole="button" disabled={!device?.connected||deviceBusy} onPress={()=>void startPreview()} style={[s.primary,(!device?.connected||deviceBusy)&&{opacity:.45}]}><Text style={s.primaryText}>Start live preview</Text></Pressable>}
    <Pressable accessibilityRole="button" accessibilityLabel="Rotate preview" disabled={saving||saved} onPress={()=>setRotation(rotatePreview)} style={s.secondary}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><Ionicons name="refresh-outline" size={20} color={p.primary}/><Text style={s.label}>Rotate preview · {rotation}°</Text></View></Pressable>
    {!review&&<Pressable accessibilityRole="button" accessibilityLabel="Take photo" disabled={!readyToCapture} onPress={takePhoto} style={[s.primary,!readyToCapture&&{opacity:.45}]}><Text style={s.primaryText}>{previewState==='capturing'?'Taking photo…':previewState==='countdown'?'Self-timer running…':'Take photo'}</Text></Pressable>}
    {previewState==='countdown'&&<Pressable accessibilityRole="button" accessibilityLabel="Cancel self-timer" disabled={cancelPending} onPress={cancelRemoteCountdown} style={[s.secondary,cancelPending&&{opacity:.5}]}><Text style={s.label}>{cancelPending?'Cancelling…':'Cancel self-timer'}</Text></Pressable>}
    {review&&<View style={s.info}><Text style={s.label}>Captured photograph</Text><Text style={s.small}>Camera post-view: {rotation%180===0?'800 × 600':'600 × 800'}. Gallery keeps this orientation and preserves the original JPEG separately. No film print requested.</Text>
     {!saved&&<Pressable accessibilityRole="button" disabled={saving||previewActive} onPress={()=>void saveReview()} style={[s.primary,(saving||previewActive)&&{opacity:.45}]}><Text style={s.primaryText}>{saving?'Saving…':'Save post-view to Gallery'}</Text></Pressable>}
     <Pressable accessibilityRole="button" disabled={saving||previewActive||deviceBusy||!device?.connected} onPress={()=>{setSaving(true);void onPrintPostview(review.photo,rotation).catch(e=>setMessage(String(e))).finally(()=>{if(mounted.current)setSaving(false);});}} style={[s.primary,(saving||previewActive||deviceBusy||!device?.connected)&&{opacity:.45}]}><Text style={s.primaryText}>Print photo</Text></Pressable>
     {saved&&<Pressable accessibilityRole="button" onPress={onGallery} style={s.primary}><Text style={s.primaryText}>Open Gallery</Text></Pressable>}
     <Pressable accessibilityRole="button" disabled={saving||previewActive} onPress={()=>{setReview(null);setSaved(false);setMessage('Review cleared. Start another preview when ready.');}} style={s.secondary}><Text style={s.label}>{saved?'Close review':'Discard unsaved review'}</Text></Pressable>
    </View>}
    <Text style={s.small}>HM1 firmware 3.09 only. Preview runs for up to 60 seconds. One explicit digital shutter per session; no print command. Flash changes are sent only when you select a mode. The self-timer runs on your phone, never sends a nonzero hardware timer. Leaving interrupts the session and discards any unsaved review.</Text>
  </>}
  <Text style={s.label}>Flash {demo?'(demo only)':Platform.OS==='android'?'(experimental hardware)':'(Android only)'}</Text>
  <View style={s.chips}>{(['auto','on','off'] as const).map(v=>{
    const disabled=demo?remaining!==null||previewActive:!flashReady;
    return <Pressable key={v} accessibilityLabel={'Flash '+v} accessibilityRole="button" accessibilityState={{selected:flashSelected===v,disabled}} disabled={disabled} onPress={()=>chooseFlash(v)} style={[s.chip,flashSelected===v&&s.selected,disabled&&{opacity:.5}]}><Ionicons name={v==='off'?'flash-off-outline':'flash-outline'} size={18} color={flashSelected===v?p.text:p.text}/><Text style={[s.chipText,flashSelected===v&&{color:p.text}]}>{v==='auto'?'Auto':v==='on'?'On':'Off'}</Text></Pressable>;
  })}</View>
  {!demo&&Platform.OS==='android'&&<Text accessibilityLiveRegion="polite" style={s.small}>{pendingFlash?'Applying flash '+pendingFlash+'…':appliedFlash?'Camera acknowledged: '+appliedFlash+'. Timer off requested.':flashReady?'Choose a mode. Current camera flash is unknown.':'Start live preview to enable flash controls.'}</Text>}
  <Text style={s.label}>Self-timer {demo?'(demo only)':Platform.OS==='android'?'(phone countdown)':'(Android only)'}</Text>
  <View style={s.chips}>{([0,2,10] as const).map(v=><Pressable key={v} accessibilityLabel={'Self-timer '+(v===0?'off':v+' seconds')} accessibilityRole="button" accessibilityState={{selected:timerSelected===v,disabled:timerDisabled}} disabled={timerDisabled} onPress={()=>{if(demo)setTimer(v);else if(!requested.current)setRemoteTimer(v);}} style={[s.chip,timerSelected===v&&s.selected,timerDisabled&&{opacity:.5}]}><Ionicons name="timer-outline" size={18} color={timerSelected===v?p.text:p.text}/><Text style={[s.chipText,timerSelected===v&&{color:p.text}]}>{v===0?'Off':v+' s'}</Text></Pressable>)}</View>
  {(demo||Platform.OS!=='android')&&<View style={s.shutterRow}><Pressable accessibilityRole="button" accessibilityLabel="Demo shutter" disabled={!demo||!sample||remaining!==null} onPress={captureDemo} style={[s.shutterOuter,(!demo||!sample||remaining!==null)&&{opacity:.35}]}><View style={s.shutter}/></Pressable><Text style={s.small}>{demo?'Demo shutter':'Camera shutter disabled'}</Text></View>}
  {demo&&remaining!==null&&<Pressable accessibilityRole="button" onPress={cancel} style={s.secondary}><Text style={s.label}>Cancel timer</Text></Pressable>}
  {!demo?<Pressable accessibilityRole="button" disabled={previewActive||!!review} onPress={()=>setDemo(true)} style={[s.primary,(previewActive||!!review)&&{opacity:.45}]}><Text style={s.primaryText}>Try offline demo</Text></Pressable>:<><Pressable accessibilityRole="button" disabled={remaining!==null} onPress={()=>void pick()} style={s.secondary}><Text style={s.label}>Choose demo image from Files</Text></Pressable>{captured&&sample&&shutterTime&&<Pressable accessibilityRole="button" onPress={()=>onEdit(sample,shutterTime)} style={s.primary}><Text style={s.primaryText}>Open in Print Studio</Text></Pressable>}<Pressable accessibilityRole="button" onPress={()=>{cancel();setDemo(false);setCaptured(false);setSample(null);setMessage('');}} style={s.secondary}><Text style={s.label}>Exit demo</Text></Pressable></>}
  {!!message&&<Text accessibilityLiveRegion="polite" style={s.small}>{message}</Text>}
  <View style={s.info}><Text style={s.label}>Protocol research</Text><Text style={s.small}>Official-app HM1 captures confirm preview and one digital shutter with JPEG post-view retrieval. These Android trials are experimental. Flash settings use observed zero-timer packets. The phone self-timer delays the observed shutter command. No nonzero hardware timer, printing or camera archive transfer is enabled. The command bytes below are for offline analysis only.</Text><Text selectable style={s.mono}>Start: {hex(remoteRequest.start())}{'\n'}Settings: {hex(remoteRequest.settings(demo?flash:appliedFlash??'auto',demo?timer:0))}{'\n'}Shutter: {hex(remoteRequest.shutter())}{'\n'}Stop: {hex(remoteRequest.stop())}</Text></View>

  </RememberedScroll>
 </View>;

}
const makeS=(p:ThemePalette)=>StyleSheet.create({content:{width:'100%',maxWidth:900,alignSelf:'center',padding:22,paddingBottom:96,gap:14,backgroundColor:p.surface},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},round:{width:48,height:48,borderRadius:24,backgroundColor:p.surfaceHigh,alignItems:'center',justifyContent:'center'},headerText:{fontSize:17,fontWeight:'700',color:p.text},title:{fontSize:37,lineHeight:42,fontWeight:'800',color:p.text},status:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:p.surfaceHigh,borderRadius:22,padding:14},label:{fontSize:14,fontWeight:'700',color:p.text},small:{fontSize:12,lineHeight:18,color:p.muted},link:{fontSize:13,fontWeight:'700',color:p.primary},finder:{aspectRatio:4/3,borderRadius:28,backgroundColor:p.surface,overflow:'hidden',justifyContent:'center',alignItems:'center'},placeholder:{alignItems:'center',gap:7,padding:16},badge:{position:'absolute',top:12,left:12,backgroundColor:p.surface,borderRadius:18,paddingHorizontal:10,paddingVertical:7},badgeText:{fontSize:10,fontWeight:'700',color:p.primary},count:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,0.38)'},chips:{flexDirection:'row',gap:7},chip:{minHeight:48,flex:1,borderRadius:22,backgroundColor:p.surfaceHigh,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},selected:{backgroundColor:p.container},chipText:{color:p.text,fontWeight:'700'},shutterRow:{alignItems:'center',gap:8,padding:8},shutterOuter:{width:78,height:78,borderRadius:39,borderWidth:3,borderColor:p.outline,padding:5},shutter:{flex:1,borderRadius:40,backgroundColor:p.primary},primary:{minHeight:52,borderRadius:28,backgroundColor:p.primary,alignItems:'center',justifyContent:'center',padding:12},primaryText:{fontSize:15,fontWeight:'800',color:p.onPrimary},secondary:{minHeight:48,borderRadius:24,backgroundColor:p.surfaceHigh,alignItems:'center',justifyContent:'center',padding:12},info:{padding:15,borderRadius:20,backgroundColor:p.surfaceHigh,gap:8},mono:{fontSize:12,lineHeight:18,color:p.primary}});
