import {Text as PrintText} from 'react-native';
import ThemeSettings from './ThemeSettings';
import {AppThemeProvider,useAppTheme,type ThemePalette} from './AppTheme';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {Animated,Alert,AppState,BackHandler,Image,Linking,Platform,ScrollView,StatusBar,StyleSheet,View,useWindowDimensions} from 'react-native';
import {Text,TextInput,TouchableOpacity,useEntrance} from './ui';
import Svg,{G,Rect,Circle} from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { C, DEFAULT_PRESETS, HEIGHT, WIDTH, uid, type BorderName, type DeviceProfile, type FilterName, type FramePreset, type FrameTextLayer, type PrintLayout, type Sticker } from './theme';
import { connectDevice, disconnectDevice, discoverPaired, subscribeDisconnected, readCameraStatus, runCameraPreview, runCameraPrint, receiveCameraPrintedPhoto } from './deviceTransport';
import BleResearchPanel from './BleResearchPanel';
import DesktopStatusPanel,{hasDesktopStatus} from './DesktopStatusPanel';
import type {LiPlayStatus} from './protocol/liplayStatusSession';
import {LIPLAY_CAPABILITIES, type Capability} from './protocol/capabilities';

import { analyzePixels, recommendLook, renderLooks, MAIN_LOOKS, OTHER_LOOKS, LOOKS, type Analysis, type LookId, type LookApplication } from './imageEngine';
import { processImageNative } from './imageRender';
import CameraSpecifications from './CameraSpecifications';
import MiniFilms from './MiniFilms';
import SoundArchive from './SoundArchive';
import Gallery from './gallery/Gallery';
import {readPhotoMetadata,combineMetadata,nativePhotoMetadata,type PhotoMetadata,type LocationTag} from './gallery/metadata';
import {deviceCopyMessage} from './gallery/model';
import {DEFAULT_CAMERA_PREFS,parseCameraPreferences,batteryKey,BATTERY_LABEL,reconnectDelay,type BatteryLevel} from './cameraPreferences';
import {enableTransferLocation,transferLocation} from './gallery/transferLocation';
import {importGalleryPhoto,saveHm1Postview,saveHm1PrintedCopy,saveHm1PrintedTransfer,stageHm1PrintedTransfer} from './gallery/store';
import ArchiveQr from './ArchiveQr';
import { qrRuns, verifyPrintQr, type QrLayout } from './soundArchive';
import { finalizeNativeAnnotations, readArchiveMedia } from './archiveStorage';
import { readExifCapture } from './soundArchive';
import {preparePrintJpeg} from './printJpeg';
import {printGeometry,coverRect,DEFAULT_PRINT_LAYOUT,DEFAULT_PRINT_BORDER,LEGACY_FRAME_LAYOUT,type PrintRect} from './printComposition';
import {prepareNativePrint} from './printImage';
import PrintReview from './PrintReview';
import PrintedPhotoReview from './PrintedPhotoReview';
import type {ReceiveOptions,ReceivedHm1Photo} from './protocol/hm1PrintedPhoto';
import type {PrintOptions,PrintResult} from './protocol/hm1Print';
import {automaticStamp,editedPhotoName,type PhotoTiming,type AutomaticStamp,type StampSource} from './photoTiming';
import {readLibraryPhotoDate} from './photoSave';
import AnnotationOverlay from './AnnotationOverlay';
import InkSurface from './InkSurface';
import AnnotationControls from './AnnotationControls';
import { DEFAULT_STAMP, MAX_STROKES, MAX_TOTAL_POINTS, appendPoints, eraseInkAt, dateStampLayout, localStampNow, paintAnnotations, type InkStroke, type InkEvent, type StampOptions, type StampLayout } from './printAnnotations';
import Acknowledgements from './Acknowledgements';
import AboutProject from './AboutProject';
import RemoteShooting from './RemoteShooting';
import type {PreviewOptions,PreviewResult} from './protocol/hm1Preview';
import Onboarding from './Onboarding';
import { ONBOARDING_KEY, ONBOARDING_DONE, shouldShowOnboarding } from './onboardingModel';
import FeedbackPanel from './FeedbackPanel';
import StickerLibrary from './StickerLibrary';
import { PhotographyTipCard, PhotographyTipsSettings, usePhotographyTips } from './PhotographyTips';
import { LIBRARY_KEY, MAX_LAYERS, readLibraryIndex, type LibrarySticker } from './stickerModel';
import { useIncomingStickers } from './incomingStickers';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { FoldObserver } from './foldObserver';
import AdaptiveEditor from './AdaptiveEditor';
import RememberedScroll,{type ScrollMemory} from './RememberedScroll';
import { getEditorLayout, validFold, singleArea, navigationRailWidth, fitPrintPreview, type FoldInfo } from './adaptiveLayout';

type Screen = 'home' | 'connect' | 'devices' | 'editor' | 'frames' | 'shortcuts' | 'settings' | 'remote' | 'gallery';
type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Shortcut = { frameId: string; filter: FilterName };
const FILTERS: FilterName[] = ['normal', 'warm', 'cool', 'mono'];
const BORDERS: BorderName[] = ['classic', 'double', 'neon', 'none'];
const STORE_KEY = 'liplay-next-state-v1';
const SHOW_TOAST_MS = 0; // Messages remain visible until the next action, no timers needed.

function Round({ name, onPress, inverted=false, selected=false, size=54, disabled=false }: { name:IconName; onPress:()=>void; inverted?:boolean; selected?:boolean; size?:number; disabled?:boolean }) {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={name.replace(/-outline$/,'').replace(/-/g,' ')} accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} style={[styles.round, {width:Math.max(48,size),height:Math.max(48,size),borderRadius:Math.max(48,size)/2}, inverted && styles.roundDark, selected && styles.roundSelected, disabled && {opacity:0.4}]}>
    <Ionicons name={name} size={Math.round(size*0.36)} color={inverted?p.muted:p.text}/>
  </TouchableOpacity>;
}
function Pill({ children, onPress, dark=false, outline=false, icon, disabled=false }: {children:React.ReactNode;onPress:()=>void;dark?:boolean;outline?:boolean;icon?:IconName;disabled?:boolean}) {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.pill, dark?{backgroundColor:p.surfaceHigh}: {backgroundColor:p.primary}, outline && {backgroundColor:'transparent',borderWidth:1,borderColor:p.outline},disabled&&{opacity:.5}]}>
    {icon && <Ionicons name={icon} size={16} color={dark||outline?p.text:p.onPrimary}/>}
    <Text style={[styles.pillText,{color:dark||outline?p.text:p.onPrimary}]}>{children}</Text>
  </TouchableOpacity>;
}
function SectionHeading({ title, caption }: {title:string;caption?:string}) {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  return <View style={{marginTop:26,marginBottom:16}}><Text style={styles.sectionTitle}>{title}</Text>{caption && <Text style={styles.sectionCaption}>{caption}</Text>}</View>;
}
function Chip({ children, active, onPress }: {children:string;active:boolean;onPress:()=>void}) {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{selected:active}} onPress={onPress} style={[styles.chip,active && {backgroundColor:p.container,borderColor:p.primary}]}><Text style={{fontSize:13,color:p.text,fontWeight:active?'700':'500'}}>{children}</Text></TouchableOpacity>;
}
function CameraArtwork() {
 const p=useAppTheme().palette;
 // Original project-supplied LiPlay silhouette, recolored with the active theme.
 return <Svg width={118} height={155} viewBox="0 0 320 420" accessibilityLabel="Instax mini LiPlay camera">
  <G fill="none" stroke={p.onContainer}><Rect x={21} y={21} width={278} height={378} rx={57} strokeWidth={26}/><Rect x={117.5} y={134} width={151} height={151} rx={51} strokeWidth={18}/></G>
  <G fill={p.onContainer}><Rect x={51} y={75.5} width={49} height={49} rx={14}/><Circle cx={193} cy={209.5} r={37}/><Circle cx={239.5} cy={330} r={29}/></G>
 </Svg>;
}
function FilmRemaining({count}:{count:number|null}){
 const p=useAppTheme().palette;
 return <View style={{width:'100%',gap:8}} accessible accessibilityLabel={count===null?'Film remaining unknown':count+' of 10 film sheets remaining'}>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}><Text style={{color:p.onContainer,fontWeight:'600'}}>Film remaining</Text><Text style={{color:p.onContainer,fontWeight:'700'}}>{count===null?'—':count+' / 10'}</Text></View>
  <View style={{flexDirection:'row',gap:4}}>{Array.from({length:10},(_,i)=><View key={i} style={{flex:1,height:12,borderRadius:4,backgroundColor:count!==null&&i<count?p.onContainer:p.surfaceHigh,borderWidth:1,borderColor:p.outline}}/>)}</View>
 </View>;
}
function ShortcutThumbnail({slot,preset,library,onPress}:{slot:number;preset?:FramePreset;library:LibrarySticker[];onPress:()=>void}){
 const p=useAppTheme().palette;
 const scale=54/600;
 return <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Preview shortcut '+slot} onPress={onPress} style={{width:94,height:104,backgroundColor:p.surfaceHigh,borderColor:p.outline,borderWidth:1,borderRadius:20,alignItems:'center',justifyContent:'center',gap:4}}>
   <View style={{width:66,height:66,borderRadius:10,backgroundColor:p.surface,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
    <View style={{width:54,height:60,borderRadius:4,overflow:'hidden',borderWidth:preset?.border==='none'?0:3,borderColor:preset?.color||p.outline,backgroundColor:p.container}}>
     {preset?.stickers?.map(st=>{const asset=library.find(a=>a.id===st.assetId);return asset?<Image key={st.id} source={{uri:asset.uri}} style={{position:'absolute',left:st.x*scale,top:st.y*scale,width:st.size*scale,height:st.size*scale}} resizeMode="contain"/>:null;})}
     {!!preset?.caption&&<PrintText numberOfLines={1} style={{position:'absolute',bottom:2,left:2,right:2,fontSize:7,color:p.onContainer,textAlign:'center'}}>{preset.caption}</PrintText>}
    </View>
    <View style={{position:'absolute',left:2,top:2,width:23,height:23,borderRadius:8,backgroundColor:p.primary,alignItems:'center',justifyContent:'center'}}><Text style={{color:p.onPrimary,fontWeight:'700'}}>{slot}</Text></View>
   </View><Text numberOfLines={1} style={{fontSize:11,color:p.text,maxWidth:80}}>{preset?.name||'Unassigned'}</Text>
 </TouchableOpacity>;
}
function FilmPreview({ photo, border, color, caption, filter, stickers, textLayers=[], layout=DEFAULT_PRINT_LAYOUT, qr=null, full=false, previewWidth=246, shotRef, ink=[], stamp=null, drawing=false, penOnly=false, onInk }: {
  photo:string|null; border:BorderName; color:string; caption:string;filter:FilterName;stickers:Sticker[];textLayers?:FrameTextLayer[];layout?:PrintLayout;qr?:QrLayout|null;full?:boolean;previewWidth?:number;shotRef?:React.Ref<React.ComponentRef<typeof View>>;ink?:InkStroke[];stamp?:StampLayout|null;drawing?:boolean;penOnly?:boolean;onInk?:(e:InkEvent)=>void;
}) {
  const w=full?600:previewWidth, h=w*800/600, s=w/600;
  const g=printGeometry(layout,border,caption);
  const rect=(r:PrintRect)=>({position:'absolute' as const,left:r.x*s,top:r.y*s,width:r.width*s,height:r.height*s});
  const frameColor=border==='neon'?C.neon:color;
  const tint=filter==='warm'?'rgba(255,161,81,0.16)':filter==='cool'?'rgba(66,143,245,0.17)':filter==='mono'?'rgba(0,0,0,0.08)':'transparent';
  return <View style={{width:w,height:h,position:'relative',overflow:'hidden'}}><View ref={shotRef} testID="print-composition" collapsable={false} style={{width:w,height:h,backgroundColor:g.digital?C.white:'#EAEAEA',overflow:'hidden'}}>
    {g.borderWidth>0&&<View pointerEvents="none" style={[rect(g.frame),{backgroundColor:frameColor}]}/>}
    <View testID="print-composition-image" style={[rect(g.image),{overflow:'hidden',backgroundColor:'#EAEAEA'}]}>
      {photo ? <Image source={{uri:photo}} resizeMode="cover" style={[StyleSheet.absoluteFill,filter==='mono' && Platform.OS==='web'?({filter:'grayscale(100%)'} as any):null]}/> : <View style={[StyleSheet.absoluteFill,{alignItems:'center',justifyContent:'center'}]}><Ionicons name="image-outline" color="#B0B0B0" size={38*s}/></View>}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:tint}]}/>
      {g.doubleLine&&<View pointerEvents="none" style={[rect({x:g.doubleLine.x-g.image.x,y:g.doubleLine.y-g.image.y,width:g.doubleLine.width,height:g.doubleLine.height}),{borderWidth:2*s,borderColor:color}]}/>}
      {stickers.map(st=><Image key={st.id} source={{uri:st.uri}} resizeMode="contain" style={{position:'absolute',left:st.x*s,top:st.y*s,width:st.size*s,height:st.size*s}}/>)}
    </View>
    {g.captionBox&&caption.trim().length>0&&<View style={[rect(g.captionBox),{justifyContent:'center',alignItems:'center',backgroundColor:g.digital?'transparent':'rgba(0,0,0,0.58)',borderRadius:g.digital?0:8*s,paddingHorizontal:6*s}]}>
      <PrintText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{fontSize:21*s,color:g.digital?C.ink:C.white,fontWeight:'600',textAlign:'center'}}>{caption}</PrintText>
    </View>}
    {textLayers.map(layer=><PrintText key={layer.id} numberOfLines={1} style={{position:'absolute',left:layer.x*s,top:layer.y*s,maxWidth:(WIDTH-layer.x)*s,fontSize:layer.size*s,lineHeight:layer.size*1.2*s,fontWeight:'600',color:layer.color}}>{layer.text}</PrintText>)}
    </View>
    <AnnotationOverlay strokes={ink} stamp={stamp}/>
    {qr&&<ArchiveQr qr={qr} scale={s}/>}
    {drawing&&onInk&&<InkSurface width={w} height={h} penOnly={penOnly} onInk={onInk}/>}
  </View>;
}
function MonoButton({ name, label, onPress }: {name:IconName;label:string;onPress:()=>void}) {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} style={styles.monoButton} onPress={onPress}><Ionicons name={name} size={22} color={p.text}/><Text style={{fontWeight:'600',fontSize:13,marginTop:8}}>{label}</Text></TouchableOpacity>;
}
export default function App(){return <SafeAreaProvider><AppThemeProvider><Workspace/></AppThemeProvider></SafeAreaProvider>;}
function Workspace() {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  const photographyTips=usePhotographyTips();
  const editorReturn=useRef<'home'|'gallery'|'frames'>('home');
  const galleryReturn=useRef<'home'|'frames'>('home');
  const [screen,setScreen]=useState<Screen>('home');
  const entrance=useEntrance(screen);
  const scrollMemory=useRef<ScrollMemory>({}).current;
  const [photo,setPhoto]=useState<string|null>(null);
  const [archiveQr,setArchiveQr]=useState<QrLayout|null>(null);
  const [ink,setInk]=useState<InkStroke[]>([]),[draft,setDraft]=useState<InkStroke|null>(null);
  const draftRef=useRef<InkStroke|null>(null);
  const [drawing,setDrawing]=useState(false),[penOnly,setPenOnly]=useState(false),[inkColor,setInkColor]=useState('#171717'),[inkWidth,setInkWidth]=useState(6);
  const [erasing,setErasing]=useState(false);
  const hardwareEraser=useRef(false);
  const [stampOptions,setStampOptions]=useState<StampOptions>(DEFAULT_STAMP);
  const [stampTime,setStampTime]=useState(''),[stampSource,setStampSource]=useState<StampSource>('auto');
  const [photoTiming,setPhotoTiming]=useState<PhotoTiming|null>(null);
  const [automatic,setAutomatic]=useState<AutomaticStamp>(()=>automaticStamp(null));
  const stampTouched=useRef(false);
  const timingRevision=useRef(0);
  const [metadataPending,setMetadataPending]=useState(false);
  const [saving,setSaving]=useState(false);
  const [printReview,setPrintReview]=useState<{jpeg:Uint8Array;device:DeviceProfile;layout:PrintLayout;sourceMetadata?:PhotoMetadata}|null>(null);
  const [printedPhotoReview,setPrintedPhotoReview]=useState<DeviceProfile|null>(null);
  const savingRef=useRef(false);
  // Keep metadata associated with the selected original, never the filtered copy.
  const sourceMetadataRef=useRef<{uri:string;originalUri?:string;metadata?:PhotoMetadata}|null>(null);
  const loadPhoto=useCallback((uri:string,timing:PhotoTiming,preserveFrame=false)=>{
    sourceMetadataRef.current=null;
    editorReturn.current='home';stampTouched.current=false;timingRevision.current++;
    setMetadataPending(!['archive','remote-demo','remote-camera'].includes(timing.origin));
    const initial=automaticStamp(timing);
    setPhoto(uri);setPhotoTiming(timing);setAutomatic(initial);setStampTime(initial.value);setStampSource('auto');
    if(!preserveFrame)setInk([]);draftRef.current=null;setDraft(null);setDrawing(false);
    if(timing.origin==='remote-demo'||timing.origin==='remote-camera')setStampOptions(old=>({...old,enabled:true}));
  },[]);
  useEffect(()=>{
    let active=true;const revision=timingRevision.current;
    if(photo&&photoTiming&&!['archive','remote-demo','remote-camera'].includes(photoTiming.origin)){
      void (async()=>{
        const original=await readArchiveMedia(photo).then(readExifCapture).catch(()=>null);
        let timing=photoTiming;
        if(timing.origin==='gallery'&&!automaticStamp(timing,original).isCaptureTime&&timing.assetId){
          const libraryDate=await readLibraryPhotoDate(timing.assetId);
          if(libraryDate!==undefined)timing={...timing,libraryDate};
        }
        if(!active||revision!==timingRevision.current)return;
        const result=automaticStamp(timing,original);
        setAutomatic(result);if(!stampTouched.current)setStampTime(result.value);
      })().catch(()=>{}).finally(()=>{if(active&&revision===timingRevision.current)setMetadataPending(false);});
    }
    return()=>{active=false;};
  },[photo,photoTiming]);
  const chooseStampSource=(source:StampSource)=>{
    stampTouched.current=source!=='auto';setStampSource(source);
    if(source==='auto')setStampTime(automatic.value);else if(source==='now')setStampTime(localStampNow());
  };
  const handleInk=(event:InkEvent)=>{
    if(event.phase==='start')hardwareEraser.current=!!event.eraser;
    if(erasing||hardwareEraser.current){if(event.phase==='start'||event.phase==='move')setInk(old=>event.points.reduce((strokes,p)=>eraseInkAt(strokes,p),old));else hardwareEraser.current=false;return;}
    if(event.phase==='cancel'){draftRef.current=null;setDraft(null);return;}
    if(event.phase==='start'){const remaining=MAX_TOTAL_POINTS-ink.reduce((n,s)=>n+s.points.length,0);if(ink.length>=MAX_STROKES||remaining<=0){setMessage('Handwriting limit reached. Undo or clear strokes.');return;}draftRef.current=appendPoints({color:inkColor,width:inkWidth,points:[]},event.points,remaining);setDraft(draftRef.current);return;}
    if(!draftRef.current)return;
    if(event.phase==='move'){draftRef.current=appendPoints(draftRef.current,event.points,MAX_TOTAL_POINTS-ink.reduce((n,s)=>n+s.points.length,0));setDraft(draftRef.current);}
    else if(event.phase==='end'){const finished=draftRef.current;draftRef.current=null;setDraft(null);if(finished.points.length)setInk(old=>[...old,finished]);}
  };
  const toggleDrawing=(value:boolean)=>{hardwareEraser.current=false;draftRef.current=null;setDraft(null);setDrawing(value);};
  const [metrics,setMetrics]=useState<Analysis|null>(null);
  const [lookStack,setLookStack]=useState<LookApplication[]>([]);
  const [lookHistory,setLookHistory]=useState<LookApplication[][]>([]);
  const [selectedLook,setSelectedLook]=useState<LookId>('portrait');
  const [showOtherLooks,setShowOtherLooks]=useState(false);
  const [compareOriginal,setCompareOriginal]=useState(false);
  const [strengthDraft,setStrengthDraft]=useState('100');
  const [processed,setProcessed]=useState<string|null>(null);
  const [processedFor,setProcessedFor]=useState<string|null>(null);
  const processingKey=photo?photo+'|'+JSON.stringify(lookStack):null;
  const processedCurrent=processedFor===processingKey?processed:null;
  const recommendation=metrics?recommendLook(metrics):null;
  const recommendedLabel=MAIN_LOOKS.find(l=>l.id===recommendation)?.label;
  useEffect(()=>{setLookStack([]);setLookHistory([]);setMetrics(null);setProcessed(null);setProcessedFor(null);setCompareOriginal(false);},[photo]);
  const webSource=useRef<{uri:string,pixels:ImageData,metrics:Analysis}|null>(null);
  useEffect(()=>{
    if(Platform.OS!=='web'||!photo)return;
    let cancelled=false;
    const im=new window.Image();
    const render=()=>{if(cancelled)return;try{
      const cv=document.createElement('canvas');cv.width=WIDTH;cv.height=HEIGHT;
      const ctx=cv.getContext('2d');if(!ctx)return;
      if(webSource.current?.uri!==photo){
        const scale=Math.max(WIDTH/im.width,HEIGHT/im.height);
        ctx.drawImage(im,(WIDTH-im.width*scale)/2,(HEIGHT-im.height*scale)/2,im.width*scale,im.height*scale);
        const original=ctx.getImageData(0,0,WIDTH,HEIGHT);
        webSource.current={uri:photo,pixels:original,metrics:analyzePixels(original.data,WIDTH,HEIGHT)};
      }
      const {pixels:original,metrics:measured}=webSource.current;
      const pixels=ctx.createImageData(WIDTH,HEIGHT);pixels.data.set(original.data);
      setMetrics(measured);
      if(lookStack.length){
        const rendered=renderLooks(pixels.data,WIDTH,HEIGHT,lookStack);
        pixels.data.set(rendered);
        ctx.putImageData(pixels,0,0);
        setProcessed(cv.toDataURL('image/png'));
        setProcessedFor(photo+'|'+JSON.stringify(lookStack));
      }else {setProcessed(null);setProcessedFor(null);}
    }catch(e){setMetrics(null);setProcessed(null);show('Filter processing error: '+String(e));}};
    im.onerror=()=>{if(!cancelled)show('Could not open the image for photo analysis.');};
    const timer=setTimeout(()=>{if(webSource.current?.uri===photo)render();else{im.onload=render;im.src=photo;}},lookStack.length?120:0);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[photo,lookStack]);
  useEffect(()=>{
    if(!['android','ios'].includes(Platform.OS)||!photo)return;
    let cancelled=false;
    setProcessed(null);
    setProcessedFor(null);
    const timer=setTimeout(()=>{void processImageNative(photo,lookStack,WIDTH,HEIGHT).then(result=>{
      if(cancelled)return;
      setMetrics(result.metrics);
      setProcessed(result.uri);
      setProcessedFor(photo+'|'+JSON.stringify(lookStack));
    }).catch(err=>{
      if(cancelled)return;
      setProcessed(null);
      setProcessedFor(null);
      setMessage('Image processing error: '+String(err));
    });},lookStack.length?180:0);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[photo,lookStack]);
  const changeLooks=(next:LookApplication[])=>{
    setLookHistory(old=>[...old.slice(-29),lookStack]);
    setLookStack(next);
  };
  const toggleLook=(id:LookId)=>{
    setSelectedLook(id);
    const exists=lookStack.some(l=>l.id===id);
    const next=exists?lookStack.filter(l=>l.id!==id):[...lookStack.filter(l=>LOOKS.find(x=>x.id===l.id)?.category==='smart'||LOOKS.find(x=>x.id===id)?.category==='smart'),{id,strength:1}];
    setStrengthDraft('100');
    changeLooks(next);
  };
  const setLookStrength=(strength:number)=>{
    const v=Math.max(0,Math.min(100,Math.round(strength)));
    const previous=lookStack.find(l=>l.id===selectedLook);
    if(!previous)return;
    if(previous.strength===v/100)return;
    changeLooks(lookStack.map(l=>l.id===selectedLook?{...l,strength:v/100}:l));
    setStrengthDraft(String(v));
  };
  const undoLook=()=>{
    if(!lookHistory.length)return;
    setLookStack(lookHistory[lookHistory.length-1]);
    setLookHistory(old=>old.slice(0,-1));
  };
  const resetLooks=()=>{if(lookStack.length)changeLooks([]);};
  const [devices,setDevices]=useState<DeviceProfile[]>([]);
  const [activeId,setActiveId]=useState<string|null>(null);
  const [cameraPrefs,setCameraPrefs]=useState(DEFAULT_CAMERA_PREFS);
  const [nameEdit,setNameEdit]=useState<string|null>(null),[nameDraft,setNameDraft]=useState('');
  const [reconnecting,setReconnecting]=useState(false);
  const [reconnectBlocked,setReconnectBlocked]=useState(false);
  const transferTags=useRef(new WeakMap<object,Promise<LocationTag|undefined>>());
  const [deviceBusy,setDeviceBusy]=useState(false);
  const deviceBusyRef=useRef(false);
  const [cameraStatus,setCameraStatus]=useState<{id:string;data:LiPlayStatus}|null>(null);
  const disconnectedEpoch=useRef(0);
  useEffect(()=>subscribeDisconnected(address=>{
    disconnectedEpoch.current++;
    setCameraStatus(old=>!address||old?.id===address?null:old);
    setDevices(list=>list.map(d=>!address||d.address===address?{...d,connected:false}:d));
    setActiveId(id=>!address||id===address?null:id);
  }),[]);
  const [presets,setPresets]=useState<FramePreset[]>(DEFAULT_PRESETS);
  const [shortcuts,setShortcuts]=useState<Shortcut[]>(Array.from({length:3},()=>({frameId:'classic',filter:'normal'})));
  const [border,setBorder]=useState<BorderName>(DEFAULT_PRINT_BORDER);
  const [printLayout,setPrintLayout]=useState<PrintLayout>(DEFAULT_PRINT_LAYOUT);
  const [borderColor,setBorderColor]=useState('#FFFFFF');
  const [filter,setFilter]=useState<FilterName>('normal');
  const [caption,setCaption]=useState('');
  const [textLayers,setTextLayers]=useState<FrameTextLayer[]>([]);
  const [selectedText,setSelectedText]=useState<string|null>(null);
  const textLayer=textLayers.find(layer=>layer.id===selectedText);
  const updateTextLayer=(updates:Partial<FrameTextLayer>)=>setTextLayers(old=>old.map(layer=>layer.id===selectedText?{...layer,...updates}:layer));
  const geometry=printGeometry(printLayout,border,caption);
  const stampLayout=dateStampLayout(stampOptions,stampTime,archiveQr?{x:archiveQr.x,y:archiveQr.y,width:archiveQr.side,height:archiveQr.side}:null,0,geometry.stampArea);
  const choosePrintLayout=(layout:PrintLayout)=>{if(savingRef.current)return;setPrintLayout(layout);if(layout==='full-bleed')setBorder('none');};
  const [frameName,setFrameName]=useState('New frame');
  const [stickers,setStickers]=useState<Sticker[]>([]);
  const [selectedSticker,setSelectedSticker]=useState<string|null>(null);
  const [library,setLibrary]=useState<LibrarySticker[]>([]);
  const [libraryReady,setLibraryReady]=useState(false);
  const [libraryOpen,setLibraryOpen]=useState(false);
  const incomingStickers=useIncomingStickers();
  useEffect(()=>{let active=true;AsyncStorage.getItem(LIBRARY_KEY).then(raw=>{if(active){setLibrary(readLibraryIndex(raw));setLibraryReady(true);}}).catch(()=>{if(active)setMessage('Could not read the sticker library. Existing data was not overwritten.');});return()=>{active=false;};},[]);
  useEffect(()=>{if(incomingStickers.pending)setLibraryOpen(true);},[incomingStickers.pending]);
  const [message,setMessage]=useState('');
  const [loaded,setLoaded]=useState(false);
  const [tourVisible,setTourVisible]=useState(false);
  useEffect(()=>{let active=true;AsyncStorage.getItem(ONBOARDING_KEY).then(v=>{if(active)setTourVisible(shouldShowOnboarding(v));}).catch(()=>{if(active)setTourVisible(true);});return()=>{active=false;};},[]);
  const finishTour=()=>{setTourVisible(false);AsyncStorage.setItem(ONBOARDING_KEY,ONBOARDING_DONE).catch(()=>setMessage('Could not save onboarding preference. The tour may appear again.'));};
  const previewRef=useRef<React.ComponentRef<typeof View>>(null);
  const windowSize=useWindowDimensions();
  const [rootSize,setRootSize]=useState<{width:number;height:number}|null>(null);
  const [reportedFold,setReportedFold]=useState<FoldInfo|null>(null);
  const [swapped,setSwapped]=useState(false);
  const [frameToolsOpen,setFrameToolsOpen]=useState(false);
  const {width:viewportWidth,height:viewportHeight}=rootSize||windowSize;
  const fold=validFold(reportedFold,viewportWidth,viewportHeight);
  const railWidth=navigationRailWidth(viewportWidth,viewportHeight,fold,Platform.OS==='web',screen==='editor'||screen==='remote'||screen==='connect');
  const mainWidth=Math.max(1,viewportWidth-railWidth);
  const editorLayout=getEditorLayout(mainWidth,viewportHeight,fold,swapped);
  useEffect(()=>{draftRef.current=null;setDraft(null);},[screen,editorLayout.mode,editorLayout.preview.width,editorLayout.preview.height,swapped]);
  const ordinaryArea=singleArea(mainWidth,viewportHeight,fold);
  const remoteLayout=getEditorLayout(mainWidth,viewportHeight,fold,false);
  const wideHome=ordinaryArea.width>=760;
  const activeDevice=devices.find(d=>d.id===activeId);
  const displayName=(d:DeviceProfile)=>cameraPrefs.names[d.address]||d.name;
  const currentBatteryKey=activeDevice?.connected&&cameraStatus?.id===activeId?batteryKey(activeDevice.address,cameraStatus.data):null;
  const batteryPercent=activeDevice?.connected&&cameraStatus?.id===activeId&&cameraStatus.data.model==='HM1'&&cameraStatus.data.firmware==='3.09'&&cameraStatus.data.batteryLevelCode>=0&&cameraStatus.data.batteryLevelCode<=100?cameraStatus.data.batteryLevelCode:null;
  const currentBattery=currentBatteryKey?cameraPrefs.battery[currentBatteryKey]:undefined;
  const show=(m:string)=>setMessage(m);
  const filmCount=activeDevice?.connected&&cameraStatus?.id===activeId&&cameraStatus.data.model==='HM1'&&cameraStatus.data.firmware==='3.09'&&(cameraStatus.data.printerFlags&0xf0)===0x30&&cameraStatus.data.filmRemainingCandidate<=10?cameraStatus.data.filmRemainingCandidate:null;

  useEffect(()=>{ AsyncStorage.getItem(STORE_KEY).then(value=>{
    if(value) { const saved=JSON.parse(value); setCameraPrefs(parseCameraPreferences(saved.cameraPrefs)); if(Array.isArray(saved.devices))setDevices(saved.devices.map((d:DeviceProfile)=>({...d,connected:false})));
      if(Array.isArray(saved.presets))setPresets(saved.presets);
      if(Array.isArray(saved.shortcuts)&&saved.shortcuts.length===3)setShortcuts(saved.shortcuts);
    }
  }).catch(()=>{}).finally(()=>setLoaded(true)); },[]);
  useEffect(()=>{if(loaded)AsyncStorage.setItem(STORE_KEY,JSON.stringify({devices:devices.map(d=>({...d,connected:false})),presets,shortcuts,cameraPrefs})).catch(()=>{});},[devices,presets,shortcuts,cameraPrefs,loaded]);

  const openFile=useCallback(async (mode:'photo'|'sticker'|'instax')=>{
    if(mode==='sticker'){setLibraryOpen(true);return;}
    try {
      const res=await DocumentPicker.getDocumentAsync({type:'image/*',copyToCacheDirectory:true,multiple:false});
      if(res.canceled||!res.assets?.[0])return;
      const asset=res.assets[0];
      setArchiveQr(null);loadPhoto(asset.uri,{origin:mode==='instax'?'instax':'file',eventTime:localStampNow(),fileModified:asset.lastModified});setScreen('editor');setMessage(mode==='instax'?'Original LiPlay file loaded. Checking capture metadata.':'Image loaded from Files.');
    } catch(e){show('Could not select file: '+String(e));}
  },[loadPhoto]);
  const openGallery=useCallback(async(destination:'editor'|'frames'='editor')=>{
    try {
      const res=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:false,quality:1,exif:true});
      if(!res.canceled && res.assets?.[0]){const asset=res.assets[0];setArchiveQr(null);loadPhoto(asset.uri,{origin:'gallery',eventTime:localStampNow(),pickerExif:asset.exif,fileModified:asset.file?.lastModified,assetId:asset.assetId||undefined},destination==='frames');sourceMetadataRef.current={uri:asset.uri,metadata:nativePhotoMetadata(asset.exif)};setScreen(destination);show('Photo selected from gallery.');}
    } catch(e){show('Could not open gallery: '+String(e));}
  },[loadPhoto]);
  const openDeviceCamera=useCallback(async()=>{
    try{
      const permission=await ImagePicker.requestCameraPermissionsAsync();if(!permission.granted){show('Camera permission was denied.');return;}
      const result=await ImagePicker.launchCameraAsync({mediaTypes:['images'],allowsEditing:false,quality:1,exif:true});
      if(result.canceled||!result.assets?.[0])return;
      const asset=result.assets[0];setArchiveQr(null);loadPhoto(asset.uri,{origin:'device-camera',eventTime:localStampNow(),pickerExif:asset.exif});setScreen('editor');show('Device camera photo loaded.');
    }catch(e){show('Could not open the device camera: '+String(e));}
  },[loadPhoto]);
  const syncDevices=useCallback(async()=>{
    if(Platform.OS!=='android'||deviceBusyRef.current)return;
    deviceBusyRef.current=true;setDeviceBusy(true);
    try{
      const found=await discoverPaired();
      const connected=found.find(d=>d.connected);
      setDevices(old=>{const table=new Map<string,DeviceProfile>(old.map(d=>[d.address,{...d,connected:false}]));found.forEach(d=>table.set(d.address,d));return Array.from(table.values());});
      setActiveId(connected?.id||null);if(!connected)setCameraStatus(null);
      show(found.length?found.length+' paired Instax devices found.':'No paired LiPlay found. Follow the camera pairing guide first.');
    }catch(e){show('Bluetooth: '+String(e));}
    finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  },[]);
  const toggleConnect=useCallback(async(d:DeviceProfile)=>{
    if(Platform.OS!=='android'||deviceBusyRef.current)return;
    deviceBusyRef.current=true;setDeviceBusy(true);setCameraStatus(null);
    try {
      if(d.connected){setCameraPrefs(old=>({...old,lastAddress:null}));setReconnectBlocked(false);await disconnectDevice(d);setDevices(list=>list.map(x=>x.id===d.id?{...x,connected:false}:x));setActiveId(id=>id===d.id?null:id);show('Connection closed.');}
      else {
        // One experimental socket at a time; never replace an existing session silently.
        if(activeId&&activeId!==d.id)throw Error('Disconnect the active camera first.');
        await connectDevice(d);setReconnectBlocked(false);setCameraPrefs(old=>({...old,lastAddress:d.address}));setDevices(list=>list.map(x=>({...x,connected:x.id===d.id})));setActiveId(d.id);
        show('Camera connected. Checking camera status.');
      }
    }catch(e){show('Connection: '+String(e));}
    finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  },[activeId]);
  useEffect(()=>{
    if(Platform.OS!=='android'||!loaded||!cameraPrefs.autoConnect||!cameraPrefs.lastAddress||activeId||reconnectBlocked)return;
    const target=devices.find(d=>d.address===cameraPrefs.lastAddress);
    if(!target)return;
    let stopped=false,attempt=0,timer:ReturnType<typeof setTimeout>|undefined;
    const schedule=()=>{if(!stopped)timer=setTimeout(()=>void run(),reconnectDelay(attempt));};
    const run=async()=>{
      if(stopped)return;
      if(AppState.currentState!=='active'||deviceBusyRef.current||savingRef.current){schedule();return;}
      if(attempt>=4){setReconnectBlocked(true);return;}
      attempt++;deviceBusyRef.current=true;setDeviceBusy(true);setReconnecting(true);
      try{
        await connectDevice(target,true);
        if(stopped){await disconnectDevice(target);return;}
        setDevices(old=>old.map(x=>({...x,connected:x.address===target.address})));setActiveId(target.id);setMessage('Camera reconnected.');
      }catch{schedule();}finally{deviceBusyRef.current=false;setDeviceBusy(false);setReconnecting(false);}
    };
    schedule();
    const sub=AppState.addEventListener('change',state=>{if(state==='active'&&!stopped&&attempt>=4){attempt=0;schedule();}});
    return ()=>{stopped=true;if(timer)clearTimeout(timer);sub.remove();};
  },[loaded,cameraPrefs.autoConnect,cameraPrefs.lastAddress,activeId,reconnectBlocked]);
  const refreshCameraStatus=async(quiet=false)=>{
    if(Platform.OS!=='android'||deviceBusyRef.current||!activeDevice?.connected)return;
    const device=activeDevice,epoch=disconnectedEpoch.current;
    deviceBusyRef.current=true;setDeviceBusy(true);
    try{
      const data=await readCameraStatus(device);
      if(epoch!==disconnectedEpoch.current)throw Error('Camera disconnected during status read.');
      setCameraStatus({id:device.id,data});if(!quiet)show('Camera replied to the read-only status queries.');
    }catch(e){
      setDevices(list=>list.map(d=>d.id===device.id?{...d,connected:false}:d));setActiveId(id=>id===device.id?null:id);
      setCameraStatus(null);show('Camera status: '+String(e));
    }finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  };
  // Read-only foreground refresh, never during another camera operation.
  const refreshRef=useRef(refreshCameraStatus);refreshRef.current=refreshCameraStatus;
  useEffect(()=>{
    if(Platform.OS!=='android'||!activeDevice?.connected||printedPhotoReview)return;
    const poll=()=>{if((AppState.currentState==='active'||AppState.currentState===null)&&!deviceBusyRef.current)void refreshRef.current(true);};
    const first=setTimeout(poll,300),timer=setInterval(poll,45000);
    return ()=>{clearTimeout(first);clearInterval(timer);};
  },[activeId,activeDevice?.connected,!!printedPhotoReview]);
  const cameraFailed=(device:DeviceProfile)=>{
    setReconnectBlocked(true);
    setCameraStatus(null);setDevices(list=>list.map(d=>d.id===device.id?{...d,connected:false}:d));setActiveId(id=>id===device.id?null:id);
  };
  const startCameraPreview=async(device:DeviceProfile,options:PreviewOptions):Promise<PreviewResult>=>{
    if(Platform.OS!=='android'||deviceBusyRef.current||activeId!==device.id||!activeDevice?.connected)throw Error('Connect the camera and finish any active operation first.');
    deviceBusyRef.current=true;setDeviceBusy(true);
    try{return await runCameraPreview(device,{...options,onCaptured:result=>{transferTags.current.set(result,transferLocation(cameraPrefs.autoGeotag));options.onCaptured?.(result);}});}
    catch(e){cameraFailed(device);show('Camera preview: '+String(e));throw e;}
    finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  };
  const startCameraPrint=async(device:DeviceProfile,jpeg:Uint8Array,options:PrintOptions):Promise<PrintResult>=>{
    if(Platform.OS!=='android'||deviceBusyRef.current||activeId!==device.id||!activeDevice?.connected)throw Error('Connect the selected camera before printing.');
    deviceBusyRef.current=true;setDeviceBusy(true);
    try{
      const result=await runCameraPrint(device,jpeg,options);
      setCameraStatus(old=>old?.id===device.id?{id:device.id,data:{...old.data,filmRemainingCandidate:result.filmAfter,printerFlags:0x30|result.filmAfter}}:old);
      return result;
    }catch(e){cameraFailed(device);throw e;}
    finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  };
  const startPrintedPhotoReceive=async(device:DeviceProfile,options:Omit<ReceiveOptions,'persistOriginal'>):Promise<ReceivedHm1Photo>=>{
    if(Platform.OS!=='android'||deviceBusyRef.current||activeId!==device.id||!activeDevice?.connected)throw Error('Connect the selected camera before receiving a photo.');
    deviceBusyRef.current=true;setDeviceBusy(true);
    try{const result=await receiveCameraPrintedPhoto(device,{...options,persistOriginal:async photo=>{transferTags.current.set(photo,transferLocation(cameraPrefs.autoGeotag));await stageHm1PrintedTransfer(photo);}});return result;}
    catch(e){cameraFailed(device);throw e;}
    finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  };
  const applyPreset=(p:FramePreset)=>{const layers:Sticker[]=[];for(const layer of p.stickers||[]){const asset=library.find(x=>x.id===layer.assetId);if(!asset){show('A sticker used by this frame is missing. Restore the sticker library first.');return;}layers.push({...layer,uri:asset.uri,name:asset.name});}setStickers(layers);setSelectedSticker(null);setBorder(p.border);setPrintLayout(p.layout==='full-bleed'?'full-bleed':LEGACY_FRAME_LAYOUT);setBorderColor(p.color);setCaption(p.caption);setTextLayers(p.textLayers||[]);setSelectedText(null);setInk(p.ink||[]);setFilter(p.filter);setScreen(screen==='frames'?'frames':'editor');show(p.name+' applied.');};
  const saveFrame=()=>{
    const preset:FramePreset={id:uid(),name:frameName.trim()||'New frame',border,color:borderColor,caption,filter,layout:printLayout,ink,textLayers,stickers:stickers.map(st=>({...st,uri:''}))};
    setPresets(list=>[...list,preset]);show('Frame saved. Assign it on the Shortcuts screen.');
  };
  const updateShortcut=(slot:number,p:FramePreset)=>setShortcuts(old=>old.map((v,i)=>i===slot?{frameId:p.id,filter:p.filter}:v));
  const exportImage=async(destination:'save'|'share'|'jpeg'|'print'='save')=>{
    if(savingRef.current||printReview)return;
    if(destination==='print'&&(Platform.OS!=='android'||!activeDevice?.connected||deviceBusyRef.current||!photo)){show('Connect your HM1 camera in Devices and select a photo first.');return;}
    savingRef.current=true;setSaving(true);
    try {
      const name=editedPhotoName(new Date(),uid());
      const knownSource=sourceMetadataRef.current?.uri===photo?sourceMetadataRef.current:undefined;
      const sourceMetadata=photo?combineMetadata(await readArchiveMedia(knownSource?.originalUri||photo).then(readPhotoMetadata).catch(()=>({exifPresent:false,unreadable:true})),knownSource?.metadata):undefined;
      if(draftRef.current)throw Error('Finish the current handwriting stroke before exporting.');
      if(stampOptions.enabled&&stampSource==='auto'&&metadataPending)throw Error('Photo date metadata is still being checked. Choose Manual or Current time to override.');
      if(stampOptions.enabled&&!stampLayout)throw Error('Enter a valid date and time before exporting.');
      if(lookStack.length>0&&!processedCurrent)
        throw new Error('The selected filters have not finished processing, or processing failed.');
      if(compareOriginal&&lookStack.length>0)throw new Error('Turn off Original preview to export the edited image.');
      if(Platform.OS==='web'){
        const cv=document.createElement('canvas');cv.width=WIDTH;cv.height=HEIGHT;
        const ctx=cv.getContext('2d');if(!ctx)throw new Error('Canvas is unavailable.');
        const g=geometry;
        ctx.fillStyle=g.digital?'#FFFFFF':'#EAEAEA';ctx.fillRect(0,0,WIDTH,HEIGHT);
        if(g.borderWidth){ctx.fillStyle=border==='neon'?C.neon:borderColor;ctx.fillRect(g.frame.x,g.frame.y,g.frame.width,g.frame.height);}
        const {x:imageX,y:imageY,width:imageW,height:imageH}=g.image;
        ctx.fillStyle='#EAEAEA';ctx.fillRect(imageX,imageY,imageW,imageH);
        const load=(url:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{const im=new window.Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=url;});
        ctx.save();ctx.beginPath();ctx.rect(imageX,imageY,imageW,imageH);ctx.clip();
        if(photo){const im=await load(processedCurrent||photo);const r=coverRect(im.width,im.height,g.image);
          ctx.save();if(filter==='mono')ctx.filter='grayscale(100%)';ctx.drawImage(im,r.x,r.y,r.width,r.height);ctx.restore();}
        ctx.fillStyle=filter==='warm'?'rgba(255,161,81,0.16)':filter==='cool'?'rgba(66,143,245,0.17)':filter==='mono'?'rgba(0,0,0,0.08)':'rgba(0,0,0,0)';
        ctx.fillRect(imageX,imageY,imageW,imageH);
        if(g.doubleLine){ctx.lineWidth=2;ctx.strokeStyle=borderColor;const r=g.doubleLine;ctx.strokeRect(r.x+1,r.y+1,r.width-2,r.height-2);}
        for(const sticker of stickers){const im=await load(sticker.uri);const w=im.width,h=im.height,k=Math.min(sticker.size/w,sticker.size/h);ctx.drawImage(im,imageX+sticker.x+(sticker.size-w*k)/2,imageY+sticker.y+(sticker.size-h*k)/2,w*k,h*k);}ctx.restore();
        if(g.captionBox&&caption.trim()){const r=g.captionBox;if(!g.digital){ctx.fillStyle='rgba(0,0,0,0.58)';ctx.beginPath();ctx.roundRect(r.x,r.y,r.width,r.height,8);ctx.fill();}
          ctx.fillStyle=g.digital?C.ink:C.white;ctx.font='600 21px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(caption,r.x+r.width/2,r.y+r.height/2,r.width-12);}
        for(const layer of textLayers){ctx.save();ctx.fillStyle=layer.color;ctx.font='600 '+layer.size+'px sans-serif';ctx.textAlign='left';ctx.textBaseline='top';ctx.beginPath();ctx.rect(layer.x,layer.y,WIDTH-layer.x,layer.size*1.2);ctx.clip();ctx.fillText(layer.text,layer.x,layer.y);ctx.restore();}
        if(ink.length||stampLayout){const pixels=ctx.getImageData(0,0,WIDTH,HEIGHT);paintAnnotations(pixels.data,ink,stampLayout);ctx.putImageData(pixels,0,0);}
        if(archiveQr){ctx.fillStyle='#FFFFFF';ctx.fillRect(archiveQr.x,archiveQr.y,archiveQr.side,archiveQr.side);ctx.fillStyle='#000000';for(const r of qrRuns(archiveQr))ctx.fillRect(archiveQr.x+r.x,archiveQr.y+r.y,r.w,r.h);verifyPrintQr(ctx.getImageData(0,0,WIDTH,HEIGHT).data,WIDTH,HEIGHT,archiveQr);}
        if(destination==='jpeg'){
          if(!photo)throw Error('Select a photo first.');
          const result=await preparePrintJpeg(cv,pixels=>{if(archiveQr)verifyPrintQr(pixels,WIDTH,HEIGHT,archiveQr);});
          const url=URL.createObjectURL(result.blob);const a=document.createElement('a');a.download=name.replace(/\.png$/,'.jpg');a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
          show('Prepared baseline JPEG ('+result.bytes+' bytes, quality '+result.quality+'). Camera size limit not verified. No transfer sent.');return;
        }
        const a=document.createElement('a');a.download=name;a.href=cv.toDataURL('image/png');a.click();
        try{await importGalleryPhoto({uri:a.href,name,mime:'image/png'},{source:'studio-export',sourceMetadata,kinds:['edited'],width:WIDTH,height:HEIGHT});show('Edited PNG download requested and saved to Gallery. No camera print command was sent.');}
        catch{show('Edited PNG download requested, but Gallery could not save its copy.');}
      } else {
        if(!previewRef.current)throw new Error('The image is not ready yet.');
        for(const st of stickers)await new Promise<void>((resolve,reject)=>Image.getSize(st.uri,()=>resolve(),()=>reject(Error('A sticker file is missing or unreadable.'))));
        const uri=await captureRef(previewRef,{format:'png',quality:1,result:'tmpfile',width:WIDTH,height:HEIGHT});
        const finished=ink.length||stampLayout||archiveQr?await finalizeNativeAnnotations(uri,ink,stampLayout,archiveQr):uri;
        if(destination==='print'){const jpeg=await prepareNativePrint(finished,archiveQr);setPrintReview({jpeg,device:activeDevice!,layout:printLayout,sourceMetadata});return;}
        if(destination==='save'){const item=await importGalleryPhoto({uri:finished,name,mime:'image/png'},{source:'studio-export',sourceMetadata,kinds:['edited'],width:WIDTH,height:HEIGHT});show(deviceCopyMessage(item));}
        else{if(!await Sharing.isAvailableAsync())throw Error('Sharing is unavailable on this device.');await Sharing.shareAsync(finished,{mimeType:'image/png',dialogTitle:'Share the 600 × 800 Instax design'});show('The edited image is ready in the share sheet.');}
      }
    }catch(e){show('Export error: '+String(e));}finally{savingRef.current=false;setSaving(false);}
  };
  const addLibrarySticker=(item:LibrarySticker)=>{if(stickers.length>=MAX_LAYERS){show('Limit: 24 sticker layers.');return;}const id=uid();setStickers(old=>old.length<MAX_LAYERS?[...old,{id,assetId:item.id,name:item.name,uri:item.uri,x:200,y:220,size:145}]:old);setSelectedSticker(id);setLibraryOpen(false);if(screen!=='editor'&&screen!=='frames')setScreen('frames');show('Sticker added. Edit its position and size in Frame Studio.');};
  const stickerInUse=(id:string)=>stickers.some(s=>s.assetId===id)||presets.some(p=>p.stickers?.some(s=>s.assetId===id));
  const selected=stickers.find(s=>s.id===selectedSticker);
  const updateSticker=(id:string,patch:Partial<Sticker>)=>setStickers(list=>list.map(s=>s.id===id?{...s,...patch}:s));
  const selectNav=(next:Screen)=>{if(screen==='editor'&&next!=='editor')editorReturn.current='home';setScreen(next);setMessage('');};
  useEffect(()=>{
    if(Platform.OS!=='android')return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{if(screen==='home')return false;setScreen(screen==='editor'?editorReturn.current:screen==='gallery'?galleryReturn.current:'home');galleryReturn.current='home';editorReturn.current='home';setMessage('');return true;});
    return()=>subscription.remove();
  },[screen]);
  useEffect(()=>{
    if(Platform.OS!=='web')return;
    const onKey=(event:KeyboardEvent)=>{
      const target=event.target as HTMLElement|null;
      if(event.defaultPrevented||event.isComposing||event.repeat||tourVisible||libraryOpen||document.querySelector('[aria-modal="true"]')||target?.closest('input,textarea,select,[contenteditable="true"]'))return;
      if(screen==='editor'&&(event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==='s'){event.preventDefault();void exportImage('save');}
      else if(screen==='editor'&&(event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==='z'){event.preventDefault();if(drawing)setInk(old=>old.slice(0,-1));else undoLook();}
      else if(event.key==='Escape'&&screen!=='home'){event.preventDefault();if(drawing)toggleDrawing(false);else if(frameToolsOpen)setFrameToolsOpen(false);else selectNav(screen==='editor'?editorReturn.current:'home');}
    };
    window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);
  });
  useEffect(()=>{
    if(Platform.OS!=='web'||screen!=='editor'||tourVisible||libraryOpen)return;
    const accepts=(e:DragEvent)=>Array.from(e.dataTransfer?.types||[]).includes('Files')&&!document.querySelector('[aria-modal="true"]');
    const drag=(e:DragEvent)=>{if(accepts(e)){e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';}};
    const drop=(e:DragEvent)=>{if(!accepts(e))return;e.preventDefault();const files=Array.from(e.dataTransfer?.files||[]);if(files.length!==1||!/^image\//.test(files[0].type)||files[0].size>32*1024*1024){show('Drop one local image under 32 MB.');return;}const file=files[0],reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string'){setArchiveQr(null);loadPhoto(reader.result,{origin:'file',eventTime:localStampNow(),fileModified:file.lastModified});show('Dropped photo loaded.');}};reader.onerror=()=>show('Could not read dropped photo.');reader.readAsDataURL(file);};
    window.addEventListener('dragover',drag);window.addEventListener('drop',drop);return()=>{window.removeEventListener('dragover',drag);window.removeEventListener('drop',drop);};
  },[screen,tourVisible,libraryOpen,loadPhoto]);
  const Header=({title,dark=false}:{title:string;dark?:boolean})=><View style={styles.header}>
    <Round name="chevron-back-outline" onPress={()=>selectNav('home')} inverted={dark} size={48}/>
    <Text style={[styles.headerTitle,dark&&{color:p.text}]}>{title}</Text>
    <View style={{width:48}}/>
  </View>;
  const Navigation=<View style={styles.navBar}>
    {([{id:'home',icon:'home-outline'},{id:'devices',icon:'bluetooth-outline'},{id:'gallery',icon:'images-outline'},{id:'frames',icon:'albums-outline'},{id:'shortcuts',icon:'grid-outline'}] as {id:Screen;icon:IconName}[]).map(n=>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={n.id} accessibilityState={{selected:screen===n.id}} key={n.id} onPress={()=>selectNav(n.id)} style={[styles.navItem,screen===n.id&&{backgroundColor:p.container}]}>
        <Ionicons name={n.icon} size={20} color={screen===n.id?p.onContainer:p.text}/>
      </TouchableOpacity>)}
  </View>;

  const layoutControls=<View style={styles.chipsRow}><Chip active={printLayout==='full-bleed'} onPress={()=>choosePrintLayout('full-bleed')}>Full bleed</Chip><Chip active={printLayout==='digital-frame'} onPress={()=>choosePrintLayout('digital-frame')}>Digital frame</Chip></View>;
  const FrameTools=<View style={{gap:4}}>
        <Text style={styles.fieldLabel}>FRAME NAME</Text><TextInput value={frameName} onChangeText={setFrameName} style={styles.lightInput}/>
        <SectionHeading title="Text layers" caption="Add separate labels anywhere in the 600 × 800 composition."/>
        <Pill dark icon="text-outline" onPress={()=>{if(textLayers.length>=12){show('Limit: 12 text layers.');return;}const id=uid();setTextLayers(old=>[...old,{id,text:'Your text',x:48,y:48+old.length*35,size:28,color:'#FFFFFF'}]);setSelectedText(id);}}>Add text layer</Pill>
        <View style={styles.chipsRow}>{textLayers.map((layer,i)=><Chip key={layer.id} active={layer.id===selectedText} onPress={()=>setSelectedText(layer.id)}>{'Text '+(i+1)}</Chip>)}</View>
        {textLayer&&<View style={{gap:8}}><TextInput accessibilityLabel="Text layer content" maxLength={100} value={textLayer.text} onChangeText={text=>updateTextLayer({text})} style={styles.lightInput}/>
          <View style={styles.chipsRow}>{['#FFFFFF','#171717','#FFFF1E','#FF709A','#83D8D0','#9F8DF3'].map(color=><Chip key={color} active={textLayer.color===color} onPress={()=>updateTextLayer({color})}>{color}</Chip>)}</View>
          <View style={styles.chipsRow}><Chip active={false} onPress={()=>updateTextLayer({x:Math.max(0,textLayer.x-15)})}>Left</Chip><Chip active={false} onPress={()=>updateTextLayer({x:Math.min(560,textLayer.x+15)})}>Right</Chip><Chip active={false} onPress={()=>updateTextLayer({y:Math.max(0,textLayer.y-15)})}>Up</Chip><Chip active={false} onPress={()=>updateTextLayer({y:Math.min(800-textLayer.size*1.2,textLayer.y+15)})}>Down</Chip><Chip active={false} onPress={()=>updateTextLayer({size:Math.max(12,textLayer.size-4)})}>Smaller</Chip><Chip active={false} onPress={()=>updateTextLayer({size:Math.min(80,textLayer.size+4)})}>Larger</Chip><Chip active={false} onPress={()=>{setTextLayers(old=>old.filter(layer=>layer.id!==selectedText));setSelectedText(null);}}>Remove text</Chip></View>
        </View>}
        <SectionHeading title="Frame Style"/>
        <View style={styles.chipsRow}>{BORDERS.map(b=><Chip key={b} active={border===b} onPress={()=>setBorder(b)}>{b}</Chip>)}</View>
        <SectionHeading title="Color Palette"/>
        <View style={styles.chipsRow}>{['#FFFFFF','#212121','#FFFF1E','#FF709A','#83D8D0','#9F8DF3'].map(c=><TouchableOpacity accessibilityLabel={'Color '+c} onPress={()=>setBorderColor(c)} key={c} style={[styles.colorDot,{backgroundColor:c,borderWidth:borderColor===c?3:1,borderColor:borderColor===c?p.outline:p.outline}]}/>)}</View>
        <SectionHeading title="Text & Typography"/>
        <TextInput value={caption} placeholder="Add a photo caption" onChangeText={setCaption} style={styles.lightInput}/>
        <SectionHeading title="Sticker Layers" caption="Import and reuse static stickers from Telegram, WhatsApp, Samsung Gallery, or local files."/>
        <Pill onPress={()=>void openFile('sticker')} icon="add-circle-outline">Sticker Library</Pill>
        {stickers.map(st=><TouchableOpacity key={st.id} onPress={()=>setSelectedSticker(st.id)} style={[styles.layerRow,selectedSticker===st.id&&{borderColor:p.outline}]}><Image source={{uri:st.uri}} style={{width:36,height:36}}/><Text numberOfLines={1} style={{flex:1}}>{st.name}</Text><Ionicons name="reorder-three" size={24} color={p.text}/></TouchableOpacity>)}
        {selected&&<View style={styles.layerPanel}><Text style={{fontWeight:'700',marginBottom:12}}>Selected layer: {selected.name}</Text><Text style={{fontSize:12,color:p.muted}}>POSITION</Text><View style={styles.chipsRow}><MonoButton name="arrow-back" label="Left" onPress={()=>updateSticker(selected.id,{x:Math.max(0,selected.x-20)})}/><MonoButton name="arrow-forward" label="Right" onPress={()=>updateSticker(selected.id,{x:Math.min(540,selected.x+20)})}/><MonoButton name="arrow-up" label="Up" onPress={()=>updateSticker(selected.id,{y:Math.max(0,selected.y-20)})}/><MonoButton name="arrow-down" label="Down" onPress={()=>updateSticker(selected.id,{y:Math.min(630,selected.y+20)})}/></View><View style={{marginTop:12,flexDirection:'row',gap:10}}><Pill onPress={()=>updateSticker(selected.id,{size:Math.min(500,selected.size+20)})}>Size +</Pill><Pill dark onPress={()=>updateSticker(selected.id,{size:Math.max(30,selected.size-20)})}>Size −</Pill></View><TouchableOpacity onPress={()=>{setStickers(old=>old.filter(s=>s.id!==selected.id));setSelectedSticker(null);}} style={{marginTop:15}}><Text style={{color:'#A84242'}}>Delete Layer</Text></TouchableOpacity></View>}
        <SectionHeading title="Saved Frames"/>
        <View style={styles.chipsRow}>{presets.map(p=><Chip key={p.id} active={false} onPress={()=>applyPreset(p)}>{p.name}</Chip>)}</View>
        <View style={{marginTop:22}}><Pill onPress={saveFrame} icon="save-outline">Save Frame</Pill></View>
        {presets.filter(p=>p.id!=='classic'&&p.id!=='neon').map(preset=><TouchableOpacity key={preset.id} accessibilityRole="button" onPress={()=>{setPresets(old=>old.filter(x=>x.id!==preset.id));setShortcuts(old=>old.map(x=>x.frameId===preset.id?{...x,frameId:'classic'}:x));show('Saved frame removed: '+preset.name);}} style={{padding:10}}><Text style={{color:p.error}}>Remove saved frame: {preset.name}</Text></TouchableOpacity>)}

  </View>;
  return <SafeAreaView style={{flex:1,backgroundColor:p.background}}><View testID="app-root" style={styles.outer} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setRootSize(old=>old?.width===width&&old?.height===height?old:{width,height});}}>
    {FoldObserver&&<FoldObserver pointerEvents="none" style={StyleSheet.absoluteFill} onFoldChanged={e=>setReportedFold(e.nativeEvent.fold||null)}/>}
    <StatusBar barStyle={p.dark?'light-content':'dark-content'}/>
    {railWidth>0&&<ScrollView style={[styles.desktopRail,{width:railWidth},screen==='gallery'&&{backgroundColor:p.surface}]} contentContainerStyle={{padding:railWidth<200?8:16,gap:6}} showsVerticalScrollIndicator={false}>
      {railWidth>=200&&<><Text style={{fontSize:14,fontWeight:'700',letterSpacing:2,color:p.text}}>INSTAX / NEXT</Text>
      <Text style={{fontSize:43,lineHeight:48,marginTop:20,color:p.text,fontWeight:'500'}}>Print.{"\n"}Create.{"\n"}Repeat.</Text>
      <Text style={{color:p.muted,fontSize:15,lineHeight:23,marginTop:16}}>An independent workspace for camera connections, frame design, and 600 × 800 print compositions.</Text>
      <View style={{height:1,backgroundColor:p.container,marginVertical:35}}/>
      <Text style={{fontSize:12,fontWeight:'700',letterSpacing:1.5,color:p.muted}}>WORKSPACE</Text></>}
      {([['home','Home','home-outline'],['devices','Devices','bluetooth-outline'],['gallery','Gallery','images-outline'],['editor','Print Studio','image-outline'],['remote','Remote Shooting','camera-outline'],['frames','Frames','albums-outline'],['shortcuts','Shortcuts','grid-outline'],['settings','Settings','settings-outline']] as [Screen,string,IconName][]).map(([s,l,i])=><TouchableOpacity key={s} accessibilityRole="button" accessibilityLabel={l} accessibilityState={{selected:screen===s}} onPress={()=>selectNav(s)} style={[styles.railLink,railWidth<200&&{padding:8,justifyContent:'center',minHeight:56},screen===s&&{backgroundColor:screen==='gallery'?p.container:p.container}]}><Ionicons name={i} size={22} color={screen==='gallery'?(screen===s?p.onContainer:p.text):p.text}/>{railWidth>=200&&<Text style={{fontWeight:'600',fontSize:15,flexShrink:1,color:screen==='gallery'?(screen===s?p.onContainer:p.text):p.text}}>{l}</Text>}</TouchableOpacity>)}
      {railWidth>=200&&<Text style={{marginTop:24,color:p.muted,fontSize:12}}>LiPlay Next · Preview build v0.1</Text>}
    </ScrollView>}
    <View style={styles.phone}>
      <Animated.View style={[(screen==='editor'||screen==='remote')?{flex:1}:{position:'absolute',left:ordinaryArea.x,top:ordinaryArea.y,width:ordinaryArea.width,height:ordinaryArea.height},entrance]}>
      {screen==='home'&&<RememberedScroll key="home" memory={scrollMemory} slot="home" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}><Round name="menu-outline" onPress={()=>selectNav('settings')} size={56}/><Round name="notifications-outline" inverted onPress={()=>show('No notifications.')} size={56}/></View>
        <Text style={styles.heroTitle}>Camera{'\n'}Hub</Text>
        <PhotographyTipCard controller={photographyTips}/>
        <View style={wideHome?{flexDirection:'row',gap:16}:{gap:8}}><View style={wideHome?{flex:1,minWidth:0}:undefined}>
        <TouchableOpacity onPress={()=>selectNav('devices')} style={styles.heroCard}>
          <View style={styles.connectionBadge}><Text style={{fontSize:15,fontWeight:'700',color:p.text}}>{activeDevice?displayName(activeDevice):'Instax mini LiPlay'}</Text><Text style={{fontSize:13,color:p.primary}}>● {activeDevice?.connected?'Connected':'Not connected'}</Text></View>
          <View style={{alignSelf:'center',paddingVertical:8}}><CameraArtwork/></View>
          <FilmRemaining count={filmCount}/>
          <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Ionicons name={batteryPercent!==null?(batteryPercent<=10?'battery-dead-outline':batteryPercent<=50?'battery-half-outline':'battery-full-outline'):currentBattery==='low'?'battery-dead-outline':currentBattery==='half-or-less'?'battery-half-outline':currentBattery==='enough'?'battery-full-outline':'battery-half-outline'} color={p.onContainer} size={24}/><Text style={{color:p.onContainer,fontWeight:'600'}}>Battery: {batteryPercent!==null?batteryPercent+'%':currentBattery?BATTERY_LABEL[currentBattery]:activeDevice?.connected?'Unknown':'Not connected'}</Text></View>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',width:'100%'}}><Text style={{fontWeight:'600',color:p.onContainer}}>Manage camera</Text><Ionicons name="chevron-forward" size={22} color={p.onContainer}/></View>
        </TouchableOpacity>
        </View><View style={wideHome?{flex:1,minWidth:0}:undefined}>
        <View style={styles.actionRow}><TouchableOpacity onPress={()=>openFile('photo')} style={styles.actionCard}><Ionicons name="document-text-outline" size={23} color={p.text}/><Text style={styles.actionText}>Print{'\n'}Documents</Text><View style={styles.actionArrow}><Ionicons name="arrow-up-outline" size={22} style={{transform:[{rotate:'45deg'}]}} color={p.text}/></View></TouchableOpacity>
          <TouchableOpacity onPress={()=>void openGallery()} style={[styles.actionCard,{backgroundColor:p.container}]}><Ionicons name="image-outline" size={23} color={p.text}/><Text style={styles.actionText}>Print{'\n'}Photos</Text><View style={styles.actionArrow}><Ionicons name="arrow-up-outline" size={22} style={{transform:[{rotate:'45deg'}]}} color={p.text}/></View></TouchableOpacity>
        </View>
        <View style={{marginTop:16}}><View style={{gap:8}}><Pill onPress={()=>selectNav('remote')} icon="camera-outline">Remote Shooting</Pill><Pill dark onPress={()=>selectNav('gallery')} icon="images-outline">Gallery</Pill></View></View></View></View>
        <View style={{height:75}}/>
      </RememberedScroll>}
      {screen==='connect'&&<RememberedScroll key="connect" memory={scrollMemory} slot="connect" contentContainerStyle={{width:'100%',maxWidth:760,alignSelf:'center',paddingBottom:20,flexGrow:1}}>
        <View style={{paddingHorizontal:22,paddingTop:27}}><Round name="chevron-back-outline" inverted onPress={()=>selectNav('home')}/></View>
        <View style={{paddingHorizontal:24,gap:16,paddingBottom:24}}>
          <Text accessibilityRole="header" style={{fontSize:32,lineHeight:40,color:p.text,fontWeight:'700'}}>Connect your LiPlay</Text>
          <View style={{backgroundColor:p.surfaceHigh,padding:18,borderRadius:24,gap:12}}>
            <Ionicons name="bluetooth-outline" size={34} color={p.primary}/>
            {['Turn on the camera. Open MENU/OK > Bluetooth SETTINGS > PAIRING REGISTRATION.',
              'On your Galaxy, enable Bluetooth and allow Nearby devices for LiPlay Next. Pair using the official INSTAX MINI LIPLAY app if required; approve the camera verification code.',
              'Close the official app to release its connection. In LiPlay Next, scan the existing Android paired devices and select your camera.']
              .map((step,i)=><Text key={i} style={{fontSize:15,lineHeight:23,color:p.text}}>{i+1}. {step}</Text>)}
          </View>
          {Platform.OS==='android'?<Pill dark outline icon="settings-outline" onPress={()=>void Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(()=>show('Open Settings > Connections > Bluetooth on your Galaxy.'))}>Open Bluetooth settings</Pill>:
            <Text style={{fontSize:14,lineHeight:22,color:p.muted}}>Linux Electron offers a read-only RFCOMM status diagnostic after normal BlueZ pairing and SDP inspection. Windows and regular browsers have no Classic bridge; supported browsers can probe BLE properties.</Text>}
          <Pill onPress={()=>selectNav('devices')} icon="arrow-forward">View Devices</Pill>
          <Text style={{color:p.muted,fontSize:13,lineHeight:20}}>A paired device or open socket does not verify camera commands. Do not remove an existing pairing unless you intend to switch hosts.</Text>
        </View>
      </RememberedScroll>}
      {screen==='devices'&&<RememberedScroll key="devices" memory={scrollMemory} slot="devices" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Header title="Bluetooth"/>
        <Text style={styles.pageTitle}>Your{'\n'}Cameras</Text>
        <SectionHeading title="Saved Devices" caption="You can save multiple device profiles. Only one phone can connect to the camera at a time."/>
        {Platform.OS==='android'&&!devices.length&&<View style={styles.emptyState}><Ionicons name="bluetooth-outline" size={40} color={p.muted}/><Text style={styles.emptyText}>No saved LiPlay camera found.</Text></View>}
        {devices.map(d=><View key={d.id} style={styles.deviceRow}><View style={{flex:1,minWidth:0}}><Text style={{fontSize:17,fontWeight:'700'}}>{displayName(d)}</Text>{cameraPrefs.names[d.address]&&<Text style={{color:p.muted,fontSize:12}}>{d.name}</Text>}<Text style={{color:p.muted,fontSize:12,marginTop:3}}>{d.address}</Text><Text style={{color:d.connected?p.success:p.muted,marginTop:6,fontSize:12}}>{d.connected?'● RFCOMM socket open':'○ Saved profile'}</Text></View><Pill dark onPress={()=>{setNameEdit(d.address);setNameDraft(cameraPrefs.names[d.address]||'');}}>Rename</Pill><Pill disabled={deviceBusy||Platform.OS!=='android'||!!(activeId&&!d.connected)} onPress={()=>void toggleConnect(d)}>{d.connected?'Disconnect':'Connect'}</Pill></View>)}
        {nameEdit&&<View style={{gap:8,backgroundColor:p.surface,borderRadius:20,padding:14}}><Text>Camera nametag (local only)</Text><TextInput accessibilityLabel="Camera nametag" value={nameDraft} onChangeText={setNameDraft} maxLength={40} style={styles.lightInput}/><Pill onPress={()=>{const address=nameEdit;setCameraPrefs(old=>{const names={...old.names};if(nameDraft.trim())names[address]=nameDraft.trim();else delete names[address];return {...old,names};});setNameEdit(null);}}>Save nametag</Pill><Pill dark onPress={()=>setNameEdit(null)}>Cancel</Pill></View>}
        {reconnecting&&<Text style={{color:p.muted}}>Reconnecting to your last camera…</Text>}
        {reconnectBlocked&&cameraPrefs.autoConnect&&<Text style={{color:p.muted}}>Automatic reconnect paused. Connect manually after checking the camera.</Text>}
        {Platform.OS==='android'?<Pill disabled={deviceBusy} onPress={()=>void syncDevices()} icon="refresh-outline">{deviceBusy?'Checking Bluetooth...':'Scan Paired Devices'}</Pill>:<Text style={styles.notice}>Android supports a persistent RFCOMM socket. Nobara Electron offers a read-only status test; regular browsers can probe BLE properties without sending camera commands.</Text>}
        <View style={{marginTop:12}}><Pill dark onPress={()=>selectNav('connect')} icon="help-outline">Pairing Guide</Pill></View>
        <View style={{marginTop:12}}><View style={{gap:8}}><Pill onPress={()=>selectNav('remote')} icon="camera-outline">Remote Shooting</Pill><Pill dark onPress={()=>selectNav('gallery')} icon="images-outline">Gallery</Pill></View></View>
        {Platform.OS==='web'&&hasDesktopStatus()&&<DesktopStatusPanel/>}
        {Platform.OS==='android'&&<View style={{backgroundColor:p.surface,borderRadius:20,padding:16,gap:10,marginTop:16}}>
          <Text style={{color:p.text,fontSize:18,fontWeight:'700'}}>Camera status</Text>
          <Text style={{color:p.muted,lineHeight:20}}>Read-only HM1 status. Refreshes while connected and idle in the foreground. No print or shutter command is sent.</Text>
          <Pill icon="refresh-outline" disabled={deviceBusy||!activeDevice?.connected} onPress={()=>void refreshCameraStatus()}>Read camera status</Pill>
          {cameraStatus&&cameraStatus.id===activeId&&activeDevice?.connected&&<View accessibilityLiveRegion="polite" style={{gap:7}}>
            <Text style={{color:p.text,fontWeight:'700'}}>{cameraStatus.data.manufacturer} {cameraStatus.data.model} · firmware {cameraStatus.data.firmware}</Text>
            <Text style={{color:p.text}}>Reported image size: {cameraStatus.data.imageWidth} × {cameraStatus.data.imageHeight}</Text>
            <Text style={{color:p.text}}>Reported image limit: {cameraStatus.data.reportedImageLimit} bytes</Text>
            <Text style={{color:p.text}}>Film remaining: {filmCount===null?'Unknown — check camera':filmCount}</Text>
            <Text style={{color:p.text}}>Battery codes: {cameraStatus.data.batteryStateCode} / {cameraStatus.data.batteryLevelCode} (level / capacity)</Text><Text style={{color:p.text}}>Battery: {batteryPercent!==null?batteryPercent+'% (camera reported)':currentBattery?BATTERY_LABEL[currentBattery]+' (your calibrated observation)':'Unknown'}</Text><Text style={{color:p.muted}}>Compare the current camera LCD battery symbol, then record its displayed level. This does not change the camera.</Text><View style={styles.chipsRow}>{(['enough','half-or-less','low'] as BatteryLevel[]).map(level=><Chip key={level} active={currentBattery===level} onPress={()=>{if(currentBatteryKey)setCameraPrefs(old=>({...old,battery:{...old.battery,[currentBatteryKey]:level}}));}}>{BATTERY_LABEL[level]}</Chip>)}</View>
            <Text style={{color:p.muted}}>Printer flags: 0x{cameraStatus.data.printerFlags.toString(16).padStart(2,'0')}. Last status read.</Text>
          </View>}
        </View>}
        {Platform.OS==='android'&&<View style={{backgroundColor:p.surface,borderRadius:20,padding:16,gap:10,marginTop:16}}>
          <Text style={{color:p.text,fontSize:18,fontWeight:'700'}}>Transfer printed photo</Text>
          <Text style={{color:p.muted,lineHeight:20}}>Experimental HM1 3.09 receiver. Select and confirm one printed photo on the camera, then receive it here. No film is consumed by the app.</Text>
          <Pill icon="download-outline" disabled={deviceBusy||!activeDevice?.connected} onPress={()=>{if(activeDevice?.connected&&!deviceBusyRef.current)setPrintedPhotoReview(activeDevice);}}>Receive printed photo</Pill>
        </View>}
        <SectionHeading title="Camera feature status" caption="Capture evidence is not live hardware verification."/>
        {([['Connection and framing',['transport','framing']],['Battery and film count',['statusRead']],['Direct print',['imageUpload','printCommit']],['Live camera preview',['liveView']],['Remote shutter and photo retrieval',['remoteCapture']],['Physical shortcuts',['customFrameWrite','physicalShortcuts']],['Printed image transfer',['mediaDatabase','imageReceive']],['Sound and camera QR',['audioRead','nativeQr']]] as [string,Capability[]][]).map(([label,keys])=>{
          const states=keys.map(key=>LIPLAY_CAPABILITIES[key]);const verified=states.every(state=>state==='verified');
          return <View key={label} style={[styles.settingRow,{flexWrap:'wrap',gap:8}]}><Text style={{fontSize:14,color:p.text,fontWeight:'600',flexShrink:1}}>{label}</Text><Text style={{fontSize:12,color:p.muted}}>{verified?'Verified evidence':keys.includes('statusRead')?'Capture-backed read-only test':keys.includes('framing')?'SPP framing observed':keys.includes('liveView')?'HM1 3.09 demonstrated':keys.includes('remoteCapture')?'HM1 3.09 demonstrated':keys.includes('printCommit')?'HM1 3.09 experimental print':keys.includes('imageReceive')?'HM1 3.09 single-slot trial':states.includes('unknown')?'Unknown / blocked':'Research only / blocked'}</Text></View>;
        })}
        <BleResearchPanel/>
        <Text style={styles.notice}>Android enables read-only status and experimental preview, digital shutter and post-view retrieval on HM1 3.09. Linux Electron has a read-only status test. Flash and a phone-side self-timer are available during HM1 preview; experimental Direct Printing is available in Print Studio. Single-slot printed-photo retrieval is experimental. Hardware timer writes, general archive browsing and sound transfer remain disabled.</Text>
      </RememberedScroll>}
      {screen==='gallery'&&<Gallery onCameraTransfer={Platform.OS==='android'?()=>selectNav('devices'):undefined} onBack={()=>{const back=galleryReturn.current;galleryReturn.current='home';selectNav(back);}} onEdit={(uri,item)=>{
        const frameImport=galleryReturn.current==='frames';setArchiveQr(null);if(!frameImport){setStickers([]);setTextLayers([]);setSelectedText(null);setSelectedSticker(null);setCaption('');setFilter('normal');}setLookStack([]);setLookHistory([]);
        const capture=item.local?.capture;
        loadPhoto(uri,capture?{origin:'archive',eventTime:localStampNow(),confirmedCapture:capture.local,confirmedOffset:capture.offset}:
          {origin:item.local?.sources.includes('camera-export')?'instax':item.device?'gallery':'file',eventTime:localStampNow(),libraryDate:item.device?.date,fileModified:item.local?.sourceDate},frameImport);
        if(item.local){const known=item.local.metadata?.exifPresent?item.local.metadata:item.local.sourceMetadata;sourceMetadataRef.current={uri,originalUri:item.local.uri,metadata:known??(item.local.sources.includes('remote-postview')?{exifPresent:false,make:'FUJIFILM',model:'Instax mini LiPlay (remote capture)'}:undefined)};}
        if(galleryReturn.current==='frames'){galleryReturn.current='home';selectNav('frames');}else{editorReturn.current='gallery';selectNav('editor');}show('Photo opened from Gallery. The stored original is unchanged.');
      }}/>}
      {screen==='remote'&&<RemoteShooting layout={remoteLayout} scrollMemory={scrollMemory} device={activeDevice?{...activeDevice,name:displayName(activeDevice)}:undefined} deviceBusy={deviceBusy} onPreview={startCameraPreview} onSavePostview={async(photo,rotation)=>saveHm1Postview(photo,rotation,await transferTags.current.get(photo))} onPrintPostview={async(postview,rotation)=>{const item=await saveHm1Postview(postview,rotation,await transferTags.current.get(postview));if(item.orientationUnavailable)throw Error('Could not prepare the selected photo orientation.');const uri=item.displayUri||item.uri;setArchiveQr(null);setStickers([]);setTextLayers([]);setSelectedText(null);setSelectedSticker(null);setCaption('');setFilter('normal');setBorder(DEFAULT_PRINT_BORDER);setPrintLayout(DEFAULT_PRINT_LAYOUT);loadPhoto(uri,{origin:'remote-camera',eventTime:localStampNow(new Date(postview.shutterTimeMs))});sourceMetadataRef.current={uri,originalUri:item.uri,metadata:item.metadata};setStampOptions(old=>({...old,enabled:false}));selectNav('editor');show('Photo saved. Review your composition, then choose Print one photo.');}} onGallery={()=>selectNav('gallery')} onBack={()=>selectNav('home')} onDevices={()=>selectNav('devices')} onEdit={(uri,shutterTime)=>{setArchiveQr(null);setStickers([]);setTextLayers([]);setSelectedText(null);setSelectedSticker(null);setCaption('');setFilter('normal');loadPhoto(uri,{origin:'remote-demo',eventTime:shutterTime});selectNav('editor');show('Local demo image loaded. No remote camera capture occurred.');}}/>}
      {screen==='editor'&&<AdaptiveEditor scrollMemory={scrollMemory} layout={editorLayout} onSwap={()=>setSwapped(v=>!v)} header={<View style={styles.editorHeader}><Round name="chevron-back-outline" inverted onPress={()=>selectNav(editorReturn.current)} size={44}/><View style={styles.statusChip}><Text style={{color:p.text,fontSize:15,fontWeight:'600'}}>{activeDevice?displayName(activeDevice):'LiPlay Studio'}</Text><Text style={{color:p.primary,fontSize:12}}>● {activeDevice?.connected?'Connected':'Preview Mode'}</Text></View></View>} renderPreview={width=><FilmPreview shotRef={previewRef} previewWidth={width} photo={compareOriginal?photo:(processedCurrent||photo)} layout={printLayout} border={border} color={borderColor} caption={caption} filter={filter} stickers={stickers} textLayers={textLayers} qr={archiveQr} ink={draft?[...ink,draft]:ink} stamp={stampLayout} drawing={drawing} penOnly={penOnly} onInk={handleInk}/>} tools={<>
        <View style={styles.toolRow}>
          <Round name="grid-outline" selected onPress={()=>setFrameToolsOpen(v=>!v)} size={48}/>
          <Round name="images-outline" inverted onPress={()=>void openFile('photo')} size={48}/>
          <Round name="options-outline" inverted onPress={()=>show('Change filters in the panel below.')} size={48}/>
          <Round name="text-outline" inverted onPress={()=>show('The caption field is below.')} size={48}/>
          <Round name="happy-outline" inverted onPress={()=>void openFile('sticker')} size={48}/>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded:frameToolsOpen}} onPress={()=>setFrameToolsOpen(v=>!v)} style={{backgroundColor:p.container,padding:14,borderRadius:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6}}><Text style={{fontWeight:'700',color:p.text,flex:1}}>Frames & Sticker Layers</Text><Ionicons name={frameToolsOpen?'chevron-up':'chevron-down'} size={20} color={p.text}/></TouchableOpacity>
        {frameToolsOpen&&<View style={{backgroundColor:p.background,borderRadius:20,padding:12}}>{FrameTools}</View>}
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Pill dark outline onPress={()=>void openFile('instax')} icon="camera-outline">Import original LiPlay photo</Pill>{Platform.OS!=='web'&&<Pill dark outline onPress={()=>void openDeviceCamera()} icon="camera-outline">Take device photo</Pill>}</View>
        {Platform.OS==='web'&&<Text style={{color:p.muted,fontSize:12}}>Drop a photo here. Ctrl/Cmd+S saves; Ctrl/Cmd+Z undoes the current tool.</Text>}
        <AnnotationControls erasing={erasing} setErasing={v=>{setErasing(v);toggleDrawing(true);}} drawing={drawing} setDrawing={toggleDrawing} penOnly={penOnly} setPenOnly={setPenOnly} color={inkColor} setColor={setInkColor} width={inkWidth} setWidth={setInkWidth} undo={()=>setInk(old=>old.slice(0,-1))} clear={()=>{setInk([]);draftRef.current=null;setDraft(null);}} count={ink.length} stamp={stampOptions} setStamp={setStampOptions} time={stampTime} setTime={value=>{stampTouched.current=true;setStampSource('manual');setStampTime(value);}} automatic={automatic} metadataPending={metadataPending} source={stampSource} chooseSource={chooseStampSource} layout={stampLayout}/>
        <Text style={styles.editorLabel}>SMART PRINT ENGINE · EXPERIMENTAL</Text>
        <View style={{backgroundColor:p.surface,borderRadius:20,padding:15,gap:11}}>
          <Text style={{color:p.text,fontWeight:'700'}}>
            {metrics?(recommendedLabel?'Recommended: '+recommendedLabel:'No automatic filter appears necessary for this photo'):'Waiting for photo analysis'}
          </Text>
          <Text style={{color:p.muted,fontSize:12,lineHeight:19}}>Three main filters. Select a look to apply it; Instax Rich Mode automatically adapts its adjustments to each scene. These are independent experimental filters, not official Fujifilm or Snapseed recipes.</Text>
          {MAIN_LOOKS.map(item=>{
            const active=lookStack.some(l=>l.id===item.id);
            return <TouchableOpacity key={item.id} accessibilityRole="button" accessibilityState={{selected:active}} onPress={()=>toggleLook(item.id)} style={{padding:13,borderRadius:18,backgroundColor:active?p.container:p.surfaceHigh,gap:4}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{flex:1,fontSize:15,fontWeight:'700',color:active?p.text:p.text}}>{item.label}</Text>{active&&<Ionicons name="checkmark-circle" color={p.text} size={20}/>}</View>
              <Text style={{fontSize:12,lineHeight:18,color:active?p.text:p.muted}}>{item.description}</Text>
              {recommendation===item.id&&<Text style={{fontSize:11,fontWeight:'700',color:active?p.text:p.primary}}>Recommended for this photo</Text>}
            </TouchableOpacity>;
          })}
          {lookStack.some(l=>l.id==='adaptiveRich')&&<Text style={{color:p.muted,fontSize:12,lineHeight:18}}>Adaptive mode analyzes brightness, tonal range, highlights, saturation and skin-like colors each time it renders. Intensity controls the overall effect.</Text>}
          {lookStack.filter(l=>MAIN_LOOKS.some(m=>m.id===l.id)&&l.strength>0).length>1&&
            <Text style={{color:p.primary,fontSize:12,lineHeight:18}}>Warning: Combining main filters may over-process skin, sky gradients, contrast or colors. Try one at a time or reduce intensity.</Text>}
          <TouchableOpacity accessibilityRole="button" onPress={()=>setShowOtherLooks(v=>!v)} style={{paddingVertical:10,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderTopWidth:1,borderColor:p.outline}}>
            <Text style={{color:p.text,fontWeight:'700',fontSize:15}}>Other Filters (9)</Text>
            <Ionicons name={showOtherLooks?'chevron-up-outline':'chevron-down-outline'} size={20} color={p.primary}/>
          </TouchableOpacity>
          {showOtherLooks&&<View style={{gap:8}}>
            {OTHER_LOOKS.map(item=><TouchableOpacity key={item.id} accessibilityRole="button" onPress={()=>toggleLook(item.id)} style={{padding:10,borderRadius:12,backgroundColor:lookStack.some(l=>l.id===item.id)?p.container:p.surfaceHigh}}>
              <Text style={{fontWeight:'700',color:lookStack.some(l=>l.id===item.id)?p.text:p.text}}>{item.label}{lookStack.some(l=>l.id===item.id)?' ✓':''}</Text>
              <Text style={{fontSize:12,color:lookStack.some(l=>l.id===item.id)?p.text:p.muted,marginTop:3}}>{item.description}</Text>
            </TouchableOpacity>)}
          </View>}
          {lookStack.some(l=>l.id===selectedLook)&&<View style={{gap:8,marginTop:3}}>
            <Text style={{color:p.text,fontWeight:'600'}}>{LOOKS.find(l=>l.id===selectedLook)?.label} · Intensity (0–100%)</Text>
            <View style={styles.chipsRow}>
              {[0,25,50,75,100].map(v=><Chip key={v} active={Math.round((lookStack.find(l=>l.id===selectedLook)?.strength||0)*100)===v} onPress={()=>setLookStrength(v)}>{v+'%'}</Chip>)}
            </View>
            <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
              <Text style={{color:p.text}}>Custom Value</Text>
              <TextInput
                accessibilityLabel="Filter intensity percentage"
                keyboardType="numeric"
                value={strengthDraft}
                onChangeText={setStrengthDraft}
                onEndEditing={()=>setLookStrength(Number(strengthDraft)||0)}
                style={{backgroundColor:p.surface,color:p.text,borderRadius:10,padding:9,minWidth:65,textAlign:'center'}}
              />
              <Text style={{color:p.text}}>%</Text>
            </View>
          </View>}
          <View style={styles.chipsRow}>
            <Chip active={compareOriginal} onPress={()=>setCompareOriginal(v=>!v)}>{compareOriginal?'Preview: Original':'Show Original'}</Chip>
            <Chip active={false} onPress={undoLook}>{`Undo${lookHistory.length?' ('+lookHistory.length+')':''}`}</Chip>
            <Chip active={!lookStack.length} onPress={resetLooks}>Reset</Chip>
          </View>
          {Platform.OS!=='web'&&<Text style={{color:p.primary,fontSize:12}}>Android: Filters are processed through the Expo bitmap/PNG pipeline. Export is unavailable until processing finishes; physical film results are not yet calibrated.</Text>}
        </View>
        <Text style={styles.editorLabel}>FILTERS</Text>
        <View style={styles.chipsRow}>{FILTERS.map(f=><Chip key={f} active={filter===f} onPress={()=>setFilter(f)}>{f.toUpperCase()}</Chip>)}</View>
        {archiveQr&&<View style={{gap:8}}><Text style={{color:p.primary,fontWeight:'700'}}>Sound Archive QR · Drive folder</Text><Pill outline onPress={()=>setArchiveQr(null)}>Remove QR</Pill></View>}
        <Text style={styles.editorLabel}>PRINT LAYOUT · 600 × 800</Text>
        {layoutControls}
        <Text style={{color:p.muted,fontSize:12,lineHeight:18}}>{printLayout==='full-bleed'?'Full bleed fills the printable area. Only a selected border or caption is intentionally added. The film itself has a physical frame.':'Digital frame includes a white margin and footer in the printed or exported image.'}</Text>
        <TextInput placeholder="Print caption..." placeholderTextColor={p.muted} value={caption} onChangeText={setCaption} style={styles.darkInput}/>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,marginTop:14}}><Pill onPress={()=>void exportImage('save')} icon="download-outline">{saving?'Saving photo...':'Save Photo'}</Pill>{Platform.OS==='web'&&<Pill dark outline onPress={()=>void exportImage('jpeg')} icon="download-outline">Prepare Print JPEG</Pill>}{Platform.OS!=='web'&&<Pill dark outline onPress={()=>void exportImage('share')} icon="share-outline">Share PNG</Pill>}<Pill dark outline disabled={saving||deviceBusy||Platform.OS!=='android'||!photo} onPress={()=>void exportImage('print')} icon="print-outline">Print</Pill></View>
        <View style={{height:30}}/>
      </>}/>}
      {screen==='frames'&&<RememberedScroll key="frames" memory={scrollMemory} slot="frames" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Header title="Frame Studio"/>
        <Text style={styles.pageTitle}>Create{'\n'}Frames</Text>
        <Text style={styles.sectionCaption}>Choose a background photo separately from stickers. Add a caption, handwriting, borders and sticker layers, then save a reusable frame or the finished image.</Text>
        <View style={{gap:10,marginTop:14}}><Pill icon="image-outline" onPress={()=>void openGallery('frames')}>Choose device photo</Pill><Pill icon="images-outline" onPress={()=>{galleryReturn.current='frames';selectNav('gallery');}}>Choose Instax Gallery photo</Pill><Pill icon="create-outline" onPress={()=>{editorReturn.current='frames';selectNav('editor');}}>Open full editor</Pill></View>
        <View style={{alignItems:'center',marginVertical:25}}><FilmPreview shotRef={previewRef} ink={draft?[...ink,draft]:ink} stamp={stampLayout} drawing={drawing} penOnly={penOnly} onInk={handleInk} qr={archiveQr} previewWidth={fitPrintPreview(Math.min(ordinaryArea.width-24,420))} photo={compareOriginal?photo:(processedCurrent||photo)} layout={printLayout} border={border} color={borderColor} caption={caption} filter={filter} stickers={stickers} textLayers={textLayers}/></View>
        <SectionHeading title="Print layout" caption="Full bleed fills the image area; Digital frame adds a decorative margin."/>
        {layoutControls}
        {FrameTools}
        <AnnotationControls erasing={erasing} setErasing={v=>{setErasing(v);toggleDrawing(true);}} drawing={drawing} setDrawing={toggleDrawing} penOnly={penOnly} setPenOnly={setPenOnly} color={inkColor} setColor={setInkColor} width={inkWidth} setWidth={setInkWidth} undo={()=>setInk(old=>old.slice(0,-1))} clear={()=>{setInk([]);draftRef.current=null;setDraft(null);}} count={ink.length} stamp={stampOptions} setStamp={setStampOptions} time={stampTime} setTime={value=>{stampTouched.current=true;setStampSource('manual');setStampTime(value);}} automatic={automatic} metadataPending={metadataPending} source={stampSource} chooseSource={chooseStampSource} layout={stampLayout}/>
        <View style={{gap:10,marginTop:16}}><Pill icon="save-outline" onPress={()=>void exportImage('save')}>Save finished frame to Gallery</Pill><Pill icon="share-outline" onPress={()=>void exportImage('share')}>Export finished frame</Pill></View>
        <View style={{height:85}}/>
      </RememberedScroll>}
      {screen==='shortcuts'&&<RememberedScroll key="shortcuts" memory={scrollMemory} slot="shortcuts" contentContainerStyle={styles.content}>
        <Header title="Shortcuts"/><Text style={styles.pageTitle}>Quick{'\n'}Actions</Text>
        <Text style={[styles.sectionCaption,{marginBottom:24}]}>Prepare local frame/filter assignments for the three physical shortcut buttons. Transferring them to the camera requires a verified protocol.</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:8,marginBottom:16}}>{shortcuts.map((slot,i)=><ShortcutThumbnail key={i} slot={i+1} preset={presets.find(p=>p.id===slot.frameId)} library={library} onPress={()=>{const preset=presets.find(p=>p.id===slot.frameId);if(preset){applyPreset({...preset,filter:slot.filter});setScreen('frames');}}}/>)}</View>
        {shortcuts.map((slot,i)=><View key={i} style={styles.shortcutBlock}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{fontSize:21,fontWeight:'700'}}>BUTTON 0{i+1}</Text><View style={{backgroundColor:p.container,borderRadius:24,paddingHorizontal:13,paddingVertical:8}}><Ionicons name="flash-outline" size={19} color={p.text}/></View></View><Text style={{marginTop:8,color:p.muted}}>Frame: {presets.find(p=>p.id===slot.frameId)?.name||'Unknown'} · Filter: {slot.filter}</Text><View style={[styles.chipsRow,{marginTop:13}]}>{presets.map(p=><Chip key={p.id} active={slot.frameId===p.id} onPress={()=>updateShortcut(i,p)}>{p.name}</Chip>)}</View><View style={[styles.chipsRow,{marginTop:10}]}>{FILTERS.map(f=><Chip key={f} active={slot.filter===f} onPress={()=>setShortcuts(old=>old.map((v,j)=>i===j?{...v,filter:f}:v))}>{f}</Chip>)}</View><View style={{marginTop:12}}><Pill icon="eye-outline" onPress={()=>{const preset=presets.find(p=>p.id===slot.frameId);if(preset){applyPreset({...preset,filter:slot.filter});setScreen('frames');}}}>Preview shortcut locally</Pill></View></View>)}
        <Text style={styles.notice}>These assignments are stored locally in the app and do not yet change the behavior of the camera's physical buttons.</Text>
        <View style={{height:90}}/>
      </RememberedScroll>}
      {screen==='settings'&&<RememberedScroll key="settings" memory={scrollMemory} slot="settings" contentContainerStyle={styles.content}>
        <Header title="Settings"/><Text style={styles.pageTitle}>Project{'\n'}Settings</Text>
        <SectionHeading title="Instax LiPlay Next" caption="Independent React Native + Expo client, version 0.1"/>
        <View style={styles.settingRow}><Ionicons name="images-outline" size={24} color={p.text}/><Text style={{fontWeight:'600'}}>Print Canvas</Text><Text>600 × 800 px</Text></View>
        <View style={styles.settingRow}><Ionicons name="bluetooth-outline" size={24} color={p.text}/><Text style={{fontWeight:'600'}}>Bluetooth</Text><Text style={{flexShrink:1,textAlign:'right'}}>{Platform.OS==='android'?'RFCOMM research':'BLE probe / no RFCOMM'}</Text></View>
        <View style={styles.settingRow}><Ionicons name="desktop-outline" size={24} color={p.text}/><Text style={{fontWeight:'600'}}>Platform</Text><Text>{Platform.OS}</Text></View>
        <ThemeSettings/>
        <SectionHeading title="Preferences"/>
        <PhotographyTipsSettings controller={photographyTips}/>
        <View style={{gap:8,marginTop:16}}><Text style={{fontSize:17,fontWeight:'700'}}>Camera connection and privacy</Text>
          <Chip active={cameraPrefs.autoConnect} onPress={()=>{setReconnectBlocked(false);setCameraPrefs(old=>({...old,autoConnect:!old.autoConnect}));}}>{cameraPrefs.autoConnect?'Auto-connect: On':'Auto-connect: Off'}</Chip><Text style={{color:p.muted}}>Android only. Connect once manually to remember a camera; reconnect while foregrounded. Manual disconnect cancels reconnect. No command replay.</Text>
          <Chip active={cameraPrefs.autoGeotag} onPress={()=>{if(cameraPrefs.autoGeotag)setCameraPrefs(old=>({...old,autoGeotag:false}));else void enableTransferLocation().then(granted=>{if(granted)setCameraPrefs(old=>({...old,autoGeotag:true}));else show('Location permission was not granted. Automatic geotagging stays off.');});}}>{cameraPrefs.autoGeotag?'Transfer geotag: On':'Transfer geotag: Off'}</Chip><Text style={{color:p.muted}}>Optional phone location at transfer time, not necessarily the place the photo was taken. Never collected in the background.</Text>
        </View>
        <View style={{marginTop:12}}><Pill onPress={()=>setTourVisible(true)} icon="help-outline">Show onboarding</Pill></View>
        <SectionHeading title="Application Modules"/>
        <Pill onPress={()=>selectNav('devices')} icon="bluetooth-outline">Device Management</Pill>
        <View style={{marginTop:12}}><Pill onPress={()=>selectNav('remote')} icon="camera-outline">Remote Shooting</Pill></View>
        <View style={{marginTop:12}}><Pill onPress={()=>selectNav('frames')} icon="layers-outline">Frame Studio</Pill></View>
        <View style={{marginTop:12}}><Pill onPress={()=>setLibraryOpen(true)} icon="happy-outline">Sticker Library</Pill></View>
        <Text style={styles.notice}>Camera firmware is not modified. Unverified print commands are never sent.</Text>
        <AboutProject/>
        <FeedbackPanel/>
        <CameraSpecifications/>
        <MiniFilms/>
        <SoundArchive onApply={(uri,qr,capture)=>{setStickers([]);setSelectedSticker(null);setCaption('');setFilter('normal');loadPhoto(uri,{origin:'archive',eventTime:localStampNow(),confirmedCapture:capture.local,confirmedOffset:capture.offset});setArchiveQr(qr);setScreen('editor');show('Sound link QR added to the new print composition.');}}/>
        <Acknowledgements/>
      </RememberedScroll>}
      {!railWidth&&screen!=='connect'&&screen!=='editor'&&screen!=='remote'&&screen!=='gallery'&&Navigation}
      {Boolean(message)&&<TouchableOpacity onPress={()=>setMessage('')} style={[styles.message,screen==='editor'&&{backgroundColor:p.surfaceHigh},screen==='editor'&&{left:editorLayout.tools.x+8,right:mainWidth-editorLayout.tools.x-editorLayout.tools.width+8,bottom:Math.max(8,viewportHeight-editorLayout.tools.y-editorLayout.tools.height+8)}]}><Ionicons name="information-circle-outline" color={p.primary} size={21}/><Text style={{fontSize:12,color:p.text,flex:1}}>{message}</Text><Ionicons name="close" color={p.text} size={16}/></TouchableOpacity>}
      </Animated.View>
      {printedPhotoReview&&<PrintedPhotoReview device={printedPhotoReview} connected={activeId===printedPhotoReview.id&&!!activeDevice?.connected&&!deviceBusy} onReceive={startPrintedPhotoReceive} onSave={async(photo,rotation)=>saveHm1PrintedTransfer(photo,rotation,await transferTags.current.get(photo))} onClose={()=>setPrintedPhotoReview(null)} onGallery={()=>{setPrintedPhotoReview(null);selectNav('gallery');}}/>}
      {printReview&&<PrintReview layout={printReview.layout} jpeg={printReview.jpeg} device={printReview.device} connected={activeId===printReview.device.id&&!!activeDevice?.connected&&!deviceBusy} onPrint={startCameraPrint} onSave={result=>saveHm1PrintedCopy(result,printReview.sourceMetadata)} onClose={()=>setPrintReview(null)}/>}
      <Onboarding visible={tourVisible} onFinish={finishTour}/>
      <StickerLibrary visible={libraryOpen} ready={libraryReady} library={library} onChange={setLibrary} onClose={()=>setLibraryOpen(false)} onAdd={addLibrarySticker} inUse={stickerInUse} incoming={incomingStickers} onGalleryImported={()=>{setLibraryOpen(false);selectNav('gallery');}}/>
    </View>
  </View></SafeAreaView>;
}

const makeStyles=(p:ThemePalette)=>StyleSheet.create({
  outer:{flex:1,backgroundColor:p.background,flexDirection:'row',position:'relative',overflow:'hidden'},
  desktopRail:{flexGrow:0,flexShrink:0,backgroundColor:p.background},
  phone:{flex:1,minWidth:0,backgroundColor:p.background,overflow:'hidden',position:'relative'},
  content:{width:'100%',maxWidth:1080,alignSelf:'center',paddingHorizontal:16,paddingTop:12,paddingBottom:100},
  topRow:{flexDirection:'row',justifyContent:'space-between',marginTop:2},
  round:{backgroundColor:p.surface,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'rgba(0,0,0,0.03)'},
  roundDark:{backgroundColor:p.surfaceHigh,borderColor:p.outline},
  roundSelected:{backgroundColor:p.container},
  heroTitle:{fontSize:47,lineHeight:52,fontWeight:'800',letterSpacing:-2,marginTop:20,marginBottom:24,color:p.text},
  heroCard:{minHeight:315,gap:14,borderRadius:38,backgroundColor:p.container,padding:16,overflow:'hidden',justifyContent:'space-between',alignItems:'flex-start'},
  connectionBadge:{backgroundColor:p.surfaceHigh,paddingVertical:11,paddingHorizontal:16,borderRadius:30,zIndex:2},
  actionRow:{flexDirection:'row',gap:6,marginTop:8},
  actionCard:{flex:1,minWidth:0,height:151,backgroundColor:p.surface,borderRadius:34,padding:20,justifyContent:'space-between'},
  actionText:{fontWeight:'700',fontSize:18,lineHeight:21,color:p.text},
  actionArrow:{position:'absolute',right:10,top:10,width:38,height:38,borderRadius:19,backgroundColor:p.surfaceHigh,alignItems:'center',justifyContent:'center'},
  navBar:{position:'absolute',bottom:13,alignSelf:'center',backgroundColor:p.surface,padding:5,borderRadius:40,flexDirection:'row',gap:6,zIndex:5,shadowOpacity:0.06,shadowRadius:10},
  navItem:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center'},
  header:{height:66,alignItems:'center',justifyContent:'space-between',flexDirection:'row'},
  headerTitle:{flexShrink:1,textAlign:'center',fontWeight:'700',fontSize:15,color:p.text},
  pageTitle:{fontWeight:'800',fontSize:46,lineHeight:51,letterSpacing:-2,color:p.text,marginTop:12,marginBottom:14},
  sectionTitle:{fontWeight:'700',fontSize:22,color:p.text},
  sectionCaption:{fontSize:13,color:p.muted,lineHeight:20,marginTop:4},
  emptyState:{minHeight:155,borderRadius:25,backgroundColor:p.surface,alignItems:'center',justifyContent:'center',marginBottom:17,gap:12},
  emptyText:{fontSize:14,color:p.muted,textAlign:'center'},
  deviceRow:{flexWrap:'wrap',borderRadius:22,backgroundColor:p.surface,padding:14,marginBottom:12,flexDirection:'row',alignItems:'center',gap:8},
  pill:{borderRadius:40,minHeight:48,paddingHorizontal:17,paddingVertical:11,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},
  pillText:{fontSize:14,fontWeight:'700',color:p.text},
  notice:{color:p.muted,fontSize:12,lineHeight:19,marginTop:24},
  editorHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:17},
  statusChip:{flex:1,minWidth:0,marginLeft:8,paddingHorizontal:12,paddingVertical:9,borderRadius:30,backgroundColor:p.surfaceHigh},
  printerAndPhoto:{alignItems:'center',marginTop:0},
  mockPrinter:{width:'100%',paddingHorizontal:3,zIndex:2},
  toolRow:{flexDirection:'row',flexWrap:'wrap',gap:7,justifyContent:'space-between',marginTop:10,marginBottom:12},
  editorLabel:{fontSize:11,color:p.muted,letterSpacing:1.6,marginTop:15,marginBottom:10,fontWeight:'700'},
  chipsRow:{flexDirection:'row',gap:7,flexWrap:'wrap',alignItems:'center'},
  chip:{minHeight:48,justifyContent:'center',paddingHorizontal:12,paddingVertical:10,borderRadius:22,borderWidth:1,borderColor:p.outline,backgroundColor:p.surface},
  darkInput:{backgroundColor:p.surfaceHigh,color:p.text,borderRadius:14,padding:13,fontSize:15},
  lightInput:{backgroundColor:p.surface,borderRadius:14,padding:13,fontSize:15,color:p.text},
  fieldLabel:{fontSize:11,color:p.muted,fontWeight:'700',letterSpacing:1.5,marginBottom:10},
  colorDot:{width:48,height:48,borderRadius:24},
  layerRow:{backgroundColor:p.surface,borderRadius:15,padding:11,marginTop:9,flexDirection:'row',alignItems:'center',gap:13,borderWidth:2,borderColor:'transparent'},
  layerPanel:{backgroundColor:p.container,padding:14,borderRadius:22,marginTop:12},
  monoButton:{alignItems:'center',justifyContent:'center',backgroundColor:p.surface,borderRadius:13,paddingHorizontal:12,paddingVertical:12},
  shortcutBlock:{padding:18,backgroundColor:p.surface,borderRadius:27,marginBottom:13},
  settingRow:{backgroundColor:p.surface,padding:15,borderRadius:14,flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:8},
  railLink:{minHeight:48,padding:15,flexDirection:'row',alignItems:'center',gap:14,borderRadius:16,marginTop:6},
  message:{position:'absolute',bottom:78,left:13,right:13,padding:13,borderRadius:19,backgroundColor:p.surface,flexDirection:'row',alignItems:'center',gap:10,zIndex:10},
});
