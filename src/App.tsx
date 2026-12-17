import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Image, Linking, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { C, DEFAULT_PRESETS, HEIGHT, WIDTH, uid, type BorderName, type DeviceProfile, type FilterName, type FramePreset, type PrintLayout, type Sticker } from './theme';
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
import {useGalleryPalette} from './gallery/palette';
import {importGalleryPhoto,saveHm1Postview,saveHm1PrintedCopy,saveHm1PrintedTransfer} from './gallery/store';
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
import {saveEditedPhoto,readLibraryPhotoDate} from './photoSave';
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
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={name.replace(/-outline$/,'').replace(/-/g,' ')} accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} style={[styles.round, {width:Math.max(48,size),height:Math.max(48,size),borderRadius:Math.max(48,size)/2}, inverted && styles.roundDark, selected && styles.roundSelected, disabled && {opacity:0.4}]}>
    <Ionicons name={name} size={Math.round(size*0.36)} color={inverted?'#FFFFFF':C.ink}/>
  </TouchableOpacity>;
}
function Pill({ children, onPress, dark=false, outline=false, icon, disabled=false }: {children:React.ReactNode;onPress:()=>void;dark?:boolean;outline?:boolean;icon?:IconName;disabled?:boolean}) {
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.pill, dark?{backgroundColor:C.dark}: {backgroundColor:C.neon}, outline && {backgroundColor:'transparent',borderWidth:1,borderColor:dark?'#B9B9B9':C.dark},disabled&&{opacity:.5}]}>
    {icon && <Ionicons name={icon} size={16} color={dark?C.white:C.ink}/>}
    <Text style={[styles.pillText,dark && {color:C.white}]}>{children}</Text>
  </TouchableOpacity>;
}
function SectionHeading({ title, caption }: {title:string;caption?:string}) {
  return <View style={{marginTop:26,marginBottom:16}}><Text style={styles.sectionTitle}>{title}</Text>{caption && <Text style={styles.sectionCaption}>{caption}</Text>}</View>;
}
function Chip({ children, active, onPress }: {children:string;active:boolean;onPress:()=>void}) {
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{selected:active}} onPress={onPress} style={[styles.chip,active && {backgroundColor:C.neon,borderColor:C.neon}]}><Text style={{fontSize:13,color:C.ink,fontWeight:active?'700':'500'}}>{children}</Text></TouchableOpacity>;
}
function PrinterShape() {
  return <View style={styles.printerShape}>
    <View style={styles.printerGlow}><View style={styles.printerLED}/><View style={styles.printerLED}/></View>
    <View style={styles.printerLine}/>
  </View>;
}
function FilmPreview({ photo, border, color, caption, filter, stickers, layout=DEFAULT_PRINT_LAYOUT, qr=null, full=false, previewWidth=246, shotRef, ink=[], stamp=null, drawing=false, penOnly=false, onInk }: {
  photo:string|null; border:BorderName; color:string; caption:string;filter:FilterName;stickers:Sticker[];layout?:PrintLayout;qr?:QrLayout|null;full?:boolean;previewWidth?:number;shotRef?:React.Ref<View>;ink?:InkStroke[];stamp?:StampLayout|null;drawing?:boolean;penOnly?:boolean;onInk?:(e:InkEvent)=>void;
}) {
  const w=full?600:previewWidth, h=w*800/600, s=w/600;
  const g=printGeometry(layout,border,caption);
  const rect=(r:PrintRect)=>({position:'absolute' as const,left:r.x*s,top:r.y*s,width:r.width*s,height:r.height*s});
  const frameColor=border==='neon'?C.neon:color;
  const tint=filter==='warm'?'rgba(255,161,81,0.16)':filter==='cool'?'rgba(66,143,245,0.17)':filter==='mono'?'rgba(0,0,0,0.08)':'transparent';
  return <View style={{width:w,height:h,position:'relative',overflow:'hidden'}}><View ref={shotRef} testID="print-composition" collapsable={false} style={{width:w,height:h,backgroundColor:g.digital?C.white:'#EAEAEA',overflow:'hidden'}}>
    {g.borderWidth>0&&<View pointerEvents="none" style={[rect(g.frame),{backgroundColor:frameColor}]}/>}
    <View testID="print-composition-image" style={[rect(g.image),{overflow:'hidden',backgroundColor:'#EAEAEA'}]}>
      {photo ? <Image source={{uri:photo}} resizeMode="cover" style={[StyleSheet.absoluteFillObject,filter==='mono' && Platform.OS==='web'?({filter:'grayscale(100%)'} as any):null]}/> : <View style={[StyleSheet.absoluteFillObject,{alignItems:'center',justifyContent:'center'}]}><Ionicons name="image-outline" color="#B0B0B0" size={38*s}/></View>}
      <View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{backgroundColor:tint}]}/>
      {g.doubleLine&&<View pointerEvents="none" style={[rect({x:g.doubleLine.x-g.image.x,y:g.doubleLine.y-g.image.y,width:g.doubleLine.width,height:g.doubleLine.height}),{borderWidth:2*s,borderColor:color}]}/>}
      {stickers.map(st=><Image key={st.id} source={{uri:st.uri}} resizeMode="contain" style={{position:'absolute',left:st.x*s,top:st.y*s,width:st.size*s,height:st.size*s}}/>)}
    </View>
    {g.captionBox&&caption.trim().length>0&&<View style={[rect(g.captionBox),{justifyContent:'center',alignItems:'center',backgroundColor:g.digital?'transparent':'rgba(0,0,0,0.58)',borderRadius:g.digital?0:8*s,paddingHorizontal:6*s}]}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{fontSize:21*s,color:g.digital?C.ink:C.white,fontWeight:'600',textAlign:'center'}}>{caption}</Text>
    </View>}
    </View>
    <AnnotationOverlay strokes={ink} stamp={stamp}/>
    {qr&&<ArchiveQr qr={qr} scale={s}/>}
    {drawing&&onInk&&<InkSurface width={w} height={h} penOnly={penOnly} onInk={onInk}/>}
  </View>;
}
function MonoButton({ name, label, onPress }: {name:IconName;label:string;onPress:()=>void}) {
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} style={styles.monoButton} onPress={onPress}><Ionicons name={name} size={22} color={C.ink}/><Text style={{fontWeight:'600',fontSize:13,marginTop:8}}>{label}</Text></TouchableOpacity>;
}
export default function App(){return <SafeAreaProvider><Workspace/></SafeAreaProvider>;}
function Workspace() {
  const photographyTips=usePhotographyTips();
  const galleryPalette=useGalleryPalette();
  const editorReturn=useRef<'home'|'gallery'>('home');
  const [screen,setScreen]=useState<Screen>('home');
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
  const [printReview,setPrintReview]=useState<{jpeg:Uint8Array;device:DeviceProfile;layout:PrintLayout}|null>(null);
  const [printedPhotoReview,setPrintedPhotoReview]=useState<DeviceProfile|null>(null);
  const savingRef=useRef(false);
  // Keep metadata associated with the selected original, never the filtered copy.
  const loadPhoto=useCallback((uri:string,timing:PhotoTiming)=>{
    editorReturn.current='home';stampTouched.current=false;timingRevision.current++;
    setMetadataPending(!['archive','remote-demo','remote-camera'].includes(timing.origin));
    const initial=automaticStamp(timing);
    setPhoto(uri);setPhotoTiming(timing);setAutomatic(initial);setStampTime(initial.value);setStampSource('auto');
    setInk([]);draftRef.current=null;setDraft(null);setDrawing(false);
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
  useEffect(()=>{
    if(Platform.OS!=='web'||!photo)return;
    let cancelled=false;
    const im=new window.Image();
    im.onload=()=>{if(cancelled)return;try{
      const cv=document.createElement('canvas');cv.width=WIDTH;cv.height=HEIGHT;
      const ctx=cv.getContext('2d');if(!ctx)return;
      const scale=Math.max(WIDTH/im.width,HEIGHT/im.height);
      ctx.drawImage(im,(WIDTH-im.width*scale)/2,(HEIGHT-im.height*scale)/2,im.width*scale,im.height*scale);
      const pixels=ctx.getImageData(0,0,WIDTH,HEIGHT);
      const measured=analyzePixels(pixels.data,WIDTH,HEIGHT);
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
    im.src=photo;
    return()=>{cancelled=true;};
  },[photo,lookStack]);
  useEffect(()=>{
    if(Platform.OS!=='android'||!photo)return;
    let cancelled=false;
    setProcessed(null);
    setProcessedFor(null);
    void processImageNative(photo,lookStack,WIDTH,HEIGHT).then(result=>{
      if(cancelled)return;
      setMetrics(result.metrics);
      setProcessed(result.uri);
      setProcessedFor(photo+'|'+JSON.stringify(lookStack));
    }).catch(err=>{
      if(cancelled)return;
      setProcessed(null);
      setProcessedFor(null);
      setMessage('Android image processing error: '+String(err));
    });
    return()=>{cancelled=true;};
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
  const previewRef=useRef<View>(null);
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
  const show=(m:string)=>setMessage(m);

  useEffect(()=>{ AsyncStorage.getItem(STORE_KEY).then(value=>{
    if(value) { const saved=JSON.parse(value); if(Array.isArray(saved.devices))setDevices(saved.devices.map((d:DeviceProfile)=>({...d,connected:false})));
      if(Array.isArray(saved.presets))setPresets(saved.presets);
      if(Array.isArray(saved.shortcuts)&&saved.shortcuts.length===3)setShortcuts(saved.shortcuts);
    }
  }).catch(()=>{}).finally(()=>setLoaded(true)); },[]);
  useEffect(()=>{if(loaded)AsyncStorage.setItem(STORE_KEY,JSON.stringify({devices:devices.map(d=>({...d,connected:false})),presets,shortcuts})).catch(()=>{});},[devices,presets,shortcuts,loaded]);

  const openFile=useCallback(async (mode:'photo'|'sticker'|'instax')=>{
    if(mode==='sticker'){setLibraryOpen(true);return;}
    try {
      const res=await DocumentPicker.getDocumentAsync({type:'image/*',copyToCacheDirectory:true,multiple:false});
      if(res.canceled||!res.assets?.[0])return;
      const asset=res.assets[0];
      setArchiveQr(null);loadPhoto(asset.uri,{origin:mode==='instax'?'instax':'file',eventTime:localStampNow(),fileModified:asset.lastModified});setScreen('editor');setMessage(mode==='instax'?'Original LiPlay file loaded. Checking capture metadata.':'Image loaded from Files.');
    } catch(e){show('Could not select file: '+String(e));}
  },[loadPhoto]);
  const openGallery=useCallback(async()=>{
    try {
      const res=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:false,quality:1,exif:true});
      if(!res.canceled && res.assets?.[0]){const asset=res.assets[0];setArchiveQr(null);loadPhoto(asset.uri,{origin:'gallery',eventTime:localStampNow(),pickerExif:asset.exif,fileModified:asset.file?.lastModified,assetId:asset.assetId||undefined});setScreen('editor');show('Photo selected from gallery.');}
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
    deviceBusyRef.current=true;setDeviceBusy(true);setCameraStatus(null);
    try{
      const found=await discoverPaired();
      const connected=found.find(d=>d.connected);
      setDevices(old=>{const table=new Map<string,DeviceProfile>(old.map(d=>[d.address,{...d,connected:false}]));found.forEach(d=>table.set(d.address,d));return Array.from(table.values());});
      setActiveId(connected?.id||null);
      show(found.length?found.length+' paired Instax devices found.':'No paired LiPlay found. Follow the camera pairing guide first.');
    }catch(e){show('Bluetooth: '+String(e));}
    finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  },[]);
  const toggleConnect=useCallback(async(d:DeviceProfile)=>{
    if(Platform.OS!=='android'||deviceBusyRef.current)return;
    deviceBusyRef.current=true;setDeviceBusy(true);setCameraStatus(null);
    try {
      if(d.connected){await disconnectDevice(d);setDevices(list=>list.map(x=>x.id===d.id?{...x,connected:false}:x));setActiveId(id=>id===d.id?null:id);show('Connection closed.');}
      else {
        // One experimental socket at a time; never replace an existing session silently.
        if(activeId&&activeId!==d.id)throw Error('Disconnect the active camera first.');
        await connectDevice(d);setDevices(list=>list.map(x=>({...x,connected:x.id===d.id})));setActiveId(d.id);
        show('Binary RFCOMM socket connected. Read camera status to test the capture-backed queries.');
      }
    }catch(e){show('Connection: '+String(e));}
    finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  },[activeId]);
  const refreshCameraStatus=async()=>{
    if(Platform.OS!=='android'||deviceBusyRef.current||!activeDevice?.connected)return;
    const device=activeDevice,epoch=disconnectedEpoch.current;
    deviceBusyRef.current=true;setDeviceBusy(true);setCameraStatus(null);
    try{
      const data=await readCameraStatus(device);
      if(epoch!==disconnectedEpoch.current)throw Error('Camera disconnected during status read.');
      setCameraStatus({id:device.id,data});show('Camera replied to the read-only status queries.');
    }catch(e){
      setDevices(list=>list.map(d=>d.id===device.id?{...d,connected:false}:d));setActiveId(id=>id===device.id?null:id);
      show('Camera status: '+String(e));
    }finally{deviceBusyRef.current=false;setDeviceBusy(false);}
  };
  const startCameraPreview=async(device:DeviceProfile,options:PreviewOptions):Promise<PreviewResult>=>{
    if(Platform.OS!=='android'||deviceBusyRef.current)throw Error('Finish the active camera operation first.');
    deviceBusyRef.current=true;setDeviceBusy(true);setCameraStatus(null);
    try{return await runCameraPreview(device,options);}
    catch(e){show('Camera preview: '+String(e));throw e;}
    finally{
      // Preview transport always disconnects. UI must not retain a stale open socket
      // even if the native library does not emit an explicit disconnect event.
      setDevices(list=>list.map(d=>d.id===device.id?{...d,connected:false}:d));
      setActiveId(id=>id===device.id?null:id);
      deviceBusyRef.current=false;setDeviceBusy(false);
    }
  };
  const startCameraPrint=async(device:DeviceProfile,jpeg:Uint8Array,options:PrintOptions):Promise<PrintResult>=>{
    if(Platform.OS!=='android'||deviceBusyRef.current||activeId!==device.id||!activeDevice?.connected)throw Error('Connect the selected camera before printing.');
    deviceBusyRef.current=true;setDeviceBusy(true);setCameraStatus(null);
    try{return await runCameraPrint(device,jpeg,options);}
    finally{
      setDevices(list=>list.map(d=>d.id===device.id?{...d,connected:false}:d));
      setActiveId(id=>id===device.id?null:id);deviceBusyRef.current=false;setDeviceBusy(false);
    }
  };
  const startPrintedPhotoReceive=async(device:DeviceProfile,options:ReceiveOptions):Promise<ReceivedHm1Photo>=>{
    if(Platform.OS!=='android'||deviceBusyRef.current||activeId!==device.id||!activeDevice?.connected)throw Error('Connect the selected camera before receiving a photo.');
    deviceBusyRef.current=true;setDeviceBusy(true);setCameraStatus(null);
    try{return await receiveCameraPrintedPhoto(device,options);}
    finally{
      setDevices(list=>list.map(d=>d.id===device.id?{...d,connected:false}:d));
      setActiveId(id=>id===device.id?null:id);deviceBusyRef.current=false;setDeviceBusy(false);
    }
  };
  const applyPreset=(p:FramePreset)=>{const layers:Sticker[]=[];for(const layer of p.stickers||[]){const asset=library.find(x=>x.id===layer.assetId);if(!asset){show('A sticker used by this frame is missing. Restore the sticker library first.');return;}layers.push({...layer,uri:asset.uri,name:asset.name});}setStickers(layers);setSelectedSticker(null);setBorder(p.border);setPrintLayout(p.layout==='full-bleed'?'full-bleed':LEGACY_FRAME_LAYOUT);setBorderColor(p.color);setCaption(p.caption);setFilter(p.filter);setScreen('editor');show(p.name+' applied.');};
  const saveFrame=()=>{
    const preset:FramePreset={id:uid(),name:frameName.trim()||'New frame',border,color:borderColor,caption,filter,layout:printLayout,stickers:stickers.map(st=>({...st,uri:''}))};
    setPresets(list=>[...list,preset]);show('Frame saved. Assign it on the Shortcuts screen.');
  };
  const updateShortcut=(slot:number,p:FramePreset)=>setShortcuts(old=>old.map((v,i)=>i===slot?{frameId:p.id,filter:p.filter}:v));
  const exportImage=async(destination:'save'|'share'|'jpeg'|'print'='save')=>{
    if(savingRef.current||printReview)return;
    if(destination==='print'&&(Platform.OS!=='android'||!activeDevice?.connected||deviceBusyRef.current||!photo)){show('Connect your HM1 camera in Devices and select a photo first.');return;}
    savingRef.current=true;setSaving(true);
    try {
      const name=editedPhotoName(new Date(),uid());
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
        if(ink.length||stampLayout){const pixels=ctx.getImageData(0,0,WIDTH,HEIGHT);paintAnnotations(pixels.data,ink,stampLayout);ctx.putImageData(pixels,0,0);}
        if(archiveQr){ctx.fillStyle='#FFFFFF';ctx.fillRect(archiveQr.x,archiveQr.y,archiveQr.side,archiveQr.side);ctx.fillStyle='#000000';for(const r of qrRuns(archiveQr))ctx.fillRect(archiveQr.x+r.x,archiveQr.y+r.y,r.w,r.h);verifyPrintQr(ctx.getImageData(0,0,WIDTH,HEIGHT).data,WIDTH,HEIGHT,archiveQr);}
        if(destination==='jpeg'){
          if(!photo)throw Error('Select a photo first.');
          const result=await preparePrintJpeg(cv,pixels=>{if(archiveQr)verifyPrintQr(pixels,WIDTH,HEIGHT,archiveQr);});
          const url=URL.createObjectURL(result.blob);const a=document.createElement('a');a.download=name.replace(/\.png$/,'.jpg');a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
          show('Prepared baseline JPEG ('+result.bytes+' bytes, quality '+result.quality+'). Camera size limit not verified. No transfer sent.');return;
        }
        const a=document.createElement('a');a.download=name;a.href=cv.toDataURL('image/png');a.click();
        try{await importGalleryPhoto({uri:a.href,name,mime:'image/png'},{source:'studio-export',kinds:['edited'],width:WIDTH,height:HEIGHT});show('Edited PNG download requested and saved to Gallery. No camera print command was sent.');}
        catch{show('Edited PNG download requested, but Gallery could not save its copy.');}
      } else {
        if(!previewRef.current)throw new Error('The image is not ready yet.');
        for(const st of stickers)await new Promise<void>((resolve,reject)=>Image.getSize(st.uri,()=>resolve(),()=>reject(Error('A sticker file is missing or unreadable.'))));
        const uri=await captureRef(previewRef,{format:'png',quality:1,result:'tmpfile',width:WIDTH,height:HEIGHT});
        const finished=ink.length||stampLayout||archiveQr?await finalizeNativeAnnotations(uri,ink,stampLayout,archiveQr):uri;
        if(destination==='print'){const jpeg=await prepareNativePrint(finished,archiveQr);setPrintReview({jpeg,device:activeDevice!,layout:printLayout});return;}
        if(destination==='save'){await saveEditedPhoto(finished,name);try{await importGalleryPhoto({uri:finished,name,mime:'image/png'},{source:'studio-export',kinds:['edited'],width:WIDTH,height:HEIGHT});show('Edited photo saved to your photo library and Gallery (600 × 800 PNG).');}catch{show('Edited photo saved to your photo library, but Gallery could not save its copy.');}}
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
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{if(screen==='home')return false;setScreen(screen==='editor'?editorReturn.current:'home');editorReturn.current='home';setMessage('');return true;});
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
    <Text style={[styles.headerTitle,dark&&{color:C.white}]}>{title}</Text>
    <View style={{width:48}}/>
  </View>;
  const Navigation=<View style={styles.navBar}>
    {([{id:'home',icon:'home-outline'},{id:'devices',icon:'bluetooth-outline'},{id:'gallery',icon:'images-outline'},{id:'frames',icon:'albums-outline'},{id:'shortcuts',icon:'grid-outline'}] as {id:Screen;icon:IconName}[]).map(n=>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={n.id} accessibilityState={{selected:screen===n.id}} key={n.id} onPress={()=>selectNav(n.id)} style={[styles.navItem,screen===n.id&&{backgroundColor:C.dark}]}>
        <Ionicons name={n.icon} size={20} color={screen===n.id?C.white:C.ink}/>
      </TouchableOpacity>)}
  </View>;

  const layoutControls=<View style={styles.chipsRow}><Chip active={printLayout==='full-bleed'} onPress={()=>choosePrintLayout('full-bleed')}>Full bleed</Chip><Chip active={printLayout==='digital-frame'} onPress={()=>choosePrintLayout('digital-frame')}>Digital frame</Chip></View>;
  const FrameTools=<View style={{gap:4}}>
        <Text style={styles.fieldLabel}>FRAME NAME</Text><TextInput value={frameName} onChangeText={setFrameName} style={styles.lightInput}/>
        <SectionHeading title="Frame Style"/>
        <View style={styles.chipsRow}>{BORDERS.map(b=><Chip key={b} active={border===b} onPress={()=>setBorder(b)}>{b}</Chip>)}</View>
        <SectionHeading title="Color Palette"/>
        <View style={styles.chipsRow}>{['#FFFFFF','#212121','#FFFF1E','#FF709A','#83D8D0','#9F8DF3'].map(c=><TouchableOpacity accessibilityLabel={'Color '+c} onPress={()=>setBorderColor(c)} key={c} style={[styles.colorDot,{backgroundColor:c,borderWidth:borderColor===c?3:1,borderColor:borderColor===c?C.ink:'#CCCCCC'}]}/>)}</View>
        <SectionHeading title="Text & Typography"/>
        <TextInput value={caption} placeholder="Add a photo caption" onChangeText={setCaption} style={styles.lightInput}/>
        <SectionHeading title="Sticker Layers" caption="Import and reuse static stickers from Telegram, WhatsApp, Samsung Gallery, or local files."/>
        <Pill onPress={()=>void openFile('sticker')} icon="add-circle-outline">Sticker Library</Pill>
        {stickers.map(st=><TouchableOpacity key={st.id} onPress={()=>setSelectedSticker(st.id)} style={[styles.layerRow,selectedSticker===st.id&&{borderColor:C.ink}]}><Image source={{uri:st.uri}} style={{width:36,height:36}}/><Text numberOfLines={1} style={{flex:1}}>{st.name}</Text><Ionicons name="reorder-three" size={24}/></TouchableOpacity>)}
        {selected&&<View style={styles.layerPanel}><Text style={{fontWeight:'700',marginBottom:12}}>Selected layer: {selected.name}</Text><Text style={{fontSize:12,color:C.muted}}>POSITION</Text><View style={styles.chipsRow}><MonoButton name="arrow-back" label="Left" onPress={()=>updateSticker(selected.id,{x:Math.max(0,selected.x-20)})}/><MonoButton name="arrow-forward" label="Right" onPress={()=>updateSticker(selected.id,{x:Math.min(540,selected.x+20)})}/><MonoButton name="arrow-up" label="Up" onPress={()=>updateSticker(selected.id,{y:Math.max(0,selected.y-20)})}/><MonoButton name="arrow-down" label="Down" onPress={()=>updateSticker(selected.id,{y:Math.min(630,selected.y+20)})}/></View><View style={{marginTop:12,flexDirection:'row',gap:10}}><Pill onPress={()=>updateSticker(selected.id,{size:Math.min(500,selected.size+20)})}>Size +</Pill><Pill dark onPress={()=>updateSticker(selected.id,{size:Math.max(30,selected.size-20)})}>Size −</Pill></View><TouchableOpacity onPress={()=>{setStickers(old=>old.filter(s=>s.id!==selected.id));setSelectedSticker(null);}} style={{marginTop:15}}><Text style={{color:'#A84242'}}>Delete Layer</Text></TouchableOpacity></View>}
        <SectionHeading title="Saved Frames"/>
        <View style={styles.chipsRow}>{presets.map(p=><Chip key={p.id} active={false} onPress={()=>applyPreset(p)}>{p.name}</Chip>)}</View>
        <View style={{marginTop:22}}><Pill onPress={saveFrame} icon="save-outline">Save Frame</Pill></View>
        {presets.filter(p=>p.id!=='classic'&&p.id!=='neon').map(p=><TouchableOpacity key={p.id} accessibilityRole="button" onPress={()=>{setPresets(old=>old.filter(x=>x.id!==p.id));setShortcuts(old=>old.map(x=>x.frameId===p.id?{...x,frameId:'classic'}:x));show('Saved frame removed: '+p.name);}} style={{padding:10}}><Text style={{color:'#873838'}}>Remove saved frame: {p.name}</Text></TouchableOpacity>)}

  </View>;
  return <SafeAreaView style={{flex:1,backgroundColor:screen==='gallery'?galleryPalette.background:screen==='editor'||screen==='connect'||screen==='remote'?C.dark:C.canvas}}><View style={styles.outer} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setRootSize(old=>old?.width===width&&old?.height===height?old:{width,height});}}>
    {FoldObserver&&<FoldObserver pointerEvents="none" style={StyleSheet.absoluteFillObject} onFoldChanged={e=>setReportedFold(e.nativeEvent.fold||null)}/>}
    <StatusBar barStyle={(screen==='gallery'&&galleryPalette.dark)||screen==='editor'||screen==='connect'||screen==='remote'?'light-content':'dark-content'}/>
    {railWidth>0&&<ScrollView style={[styles.desktopRail,{width:railWidth},screen==='gallery'&&{backgroundColor:galleryPalette.surface}]} contentContainerStyle={{padding:railWidth<200?8:16,gap:6}} showsVerticalScrollIndicator={false}>
      {railWidth>=200&&<><Text style={{fontSize:14,fontWeight:'700',letterSpacing:2,color:screen==='gallery'?galleryPalette.text:C.ink}}>INSTAX / NEXT</Text>
      <Text style={{fontSize:43,lineHeight:48,marginTop:20,color:screen==='gallery'?galleryPalette.text:C.ink,fontWeight:'500'}}>Print.{"\n"}Create.{"\n"}Repeat.</Text>
      <Text style={{color:screen==='gallery'?galleryPalette.muted:C.muted,fontSize:15,lineHeight:23,marginTop:16}}>An independent workspace for camera connections, frame design, and 600 × 800 print compositions.</Text>
      <View style={{height:1,backgroundColor:'#CCCCCC',marginVertical:35}}/>
      <Text style={{fontSize:12,fontWeight:'700',letterSpacing:1.5,color:screen==='gallery'?galleryPalette.muted:C.muted}}>WORKSPACE</Text></>}
      {([['home','Home','home-outline'],['devices','Devices','bluetooth-outline'],['gallery','Gallery','images-outline'],['editor','Print Studio','image-outline'],['remote','Remote Shooting','camera-outline'],['frames','Frames','albums-outline'],['shortcuts','Shortcuts','grid-outline'],['settings','Settings','settings-outline']] as [Screen,string,IconName][]).map(([s,l,i])=><TouchableOpacity key={s} accessibilityRole="button" accessibilityLabel={l} accessibilityState={{selected:screen===s}} onPress={()=>selectNav(s)} style={[styles.railLink,railWidth<200&&{padding:8,justifyContent:'center',minHeight:56},screen===s&&{backgroundColor:screen==='gallery'?galleryPalette.container:C.neon}]}><Ionicons name={i} size={22} color={screen==='gallery'?(screen===s?galleryPalette.onContainer:galleryPalette.text):C.ink}/>{railWidth>=200&&<Text style={{fontWeight:'600',fontSize:15,flexShrink:1,color:screen==='gallery'?(screen===s?galleryPalette.onContainer:galleryPalette.text):C.ink}}>{l}</Text>}</TouchableOpacity>)}
      {railWidth>=200&&<Text style={{marginTop:24,color:screen==='gallery'?galleryPalette.muted:C.muted,fontSize:12}}>LiPlay Next · Preview build v0.1</Text>}
    </ScrollView>}
    <View style={[styles.phone,(screen==='editor'||screen==='connect'||screen==='remote')&&{backgroundColor:C.dark},screen==='gallery'&&{backgroundColor:galleryPalette.background}]}>
      <View style={(screen==='editor'||screen==='remote')?{flex:1}:{position:'absolute',left:ordinaryArea.x,top:ordinaryArea.y,width:ordinaryArea.width,height:ordinaryArea.height}}>
      {screen==='home'&&<RememberedScroll key="home" memory={scrollMemory} slot="home" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}><Round name="menu-outline" onPress={()=>selectNav('settings')} size={56}/><Round name="notifications-outline" inverted onPress={()=>show('No notifications.')} size={56}/></View>
        <Text style={styles.heroTitle}>Printer{'\n'}Module</Text>
        <PhotographyTipCard controller={photographyTips}/>
        <View style={wideHome?{flexDirection:'row',gap:16}:{gap:8}}><View style={wideHome?{flex:1,minWidth:0}:undefined}>
        <TouchableOpacity onPress={()=>selectNav('devices')} style={styles.heroCard}>
          <View style={styles.connectionBadge}><Text style={{fontSize:15,fontWeight:'700',color:C.white}}>{activeDevice?.name||'Dual Portable'}</Text><Text style={{fontSize:13,color:C.neon}}>● {activeDevice?.connected?'Connected':'Not connected'}</Text></View>
          <PrinterShape/>
          <View style={styles.inkRow}>{['#00ACEC','#F6267D','#FFFF1E','#212121'].map(col=><View key={col} style={[styles.ink,{backgroundColor:col}]}/>)}</View>
          <Round name="ellipsis-horizontal-circle-outline" onPress={()=>selectNav('devices')} size={50}/>
        </TouchableOpacity>
        </View><View style={wideHome?{flex:1,minWidth:0}:undefined}>
        <View style={styles.actionRow}><TouchableOpacity onPress={()=>openFile('photo')} style={styles.actionCard}><Ionicons name="document-text-outline" size={23}/><Text style={styles.actionText}>Print{'\n'}Documents</Text><View style={styles.actionArrow}><Ionicons name="arrow-up-outline" size={22} style={{transform:[{rotate:'45deg'}]}}/></View></TouchableOpacity>
          <TouchableOpacity onPress={openGallery} style={[styles.actionCard,{backgroundColor:C.neon}]}><Ionicons name="image-outline" size={23}/><Text style={styles.actionText}>Print{'\n'}Photos</Text><View style={styles.actionArrow}><Ionicons name="arrow-up-outline" size={22} style={{transform:[{rotate:'45deg'}]}}/></View></TouchableOpacity>
        </View>
        <View style={{marginTop:16}}><View style={{gap:8}}><Pill onPress={()=>selectNav('remote')} icon="camera-outline">Remote Shooting</Pill><Pill dark onPress={()=>selectNav('gallery')} icon="images-outline">Gallery</Pill></View></View></View></View>
        <View style={{height:75}}/>
      </RememberedScroll>}
      {screen==='connect'&&<RememberedScroll key="connect" memory={scrollMemory} slot="connect" contentContainerStyle={{width:'100%',maxWidth:760,alignSelf:'center',paddingBottom:20,flexGrow:1}}>
        <View style={{paddingHorizontal:22,paddingTop:27}}><Round name="chevron-back-outline" inverted onPress={()=>selectNav('home')}/></View>
        <View style={{paddingHorizontal:24,gap:16,paddingBottom:24}}>
          <Text accessibilityRole="header" style={{fontSize:32,lineHeight:40,color:C.white,fontWeight:'700'}}>Connect your LiPlay</Text>
          <View style={{backgroundColor:C.darkElevated,padding:18,borderRadius:24,gap:12}}>
            <Ionicons name="bluetooth-outline" size={34} color={C.neon}/>
            {['Turn on the camera. Open MENU/OK > Bluetooth SETTINGS > PAIRING REGISTRATION.',
              'On your Galaxy, enable Bluetooth and allow Nearby devices for LiPlay Next. Pair using the official INSTAX MINI LIPLAY app if required; approve the camera verification code.',
              'Close the official app to release its connection. In LiPlay Next, scan the existing Android paired devices and select your camera.']
              .map((step,i)=><Text key={i} style={{fontSize:15,lineHeight:23,color:C.white}}>{i+1}. {step}</Text>)}
          </View>
          {Platform.OS==='android'?<Pill dark outline icon="settings-outline" onPress={()=>void Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(()=>show('Open Settings > Connections > Bluetooth on your Galaxy.'))}>Open Bluetooth settings</Pill>:
            <Text style={{fontSize:14,lineHeight:22,color:'#D1D1D1'}}>Linux Electron offers a read-only RFCOMM status diagnostic after normal BlueZ pairing and SDP inspection. Windows and regular browsers have no Classic bridge; supported browsers can probe BLE properties.</Text>}
          <Pill onPress={()=>selectNav('devices')} icon="arrow-forward">View Devices</Pill>
          <Text style={{color:'#D1D1D1',fontSize:13,lineHeight:20}}>A paired device or open socket does not verify camera commands. Do not remove an existing pairing unless you intend to switch hosts.</Text>
        </View>
      </RememberedScroll>}
      {screen==='devices'&&<RememberedScroll key="devices" memory={scrollMemory} slot="devices" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Header title="Bluetooth"/>
        <Text style={styles.pageTitle}>Your{'\n'}Cameras</Text>
        <SectionHeading title="Saved Devices" caption="You can save multiple device profiles. Only one phone can connect to the camera at a time."/>
        {Platform.OS==='android'&&!devices.length&&<View style={styles.emptyState}><Ionicons name="bluetooth-outline" size={40} color={C.muted}/><Text style={styles.emptyText}>No saved LiPlay camera found.</Text></View>}
        {devices.map(d=><View key={d.id} style={styles.deviceRow}><View style={{flex:1,minWidth:0}}><Text style={{fontSize:17,fontWeight:'700'}}>{d.name}</Text><Text style={{color:C.muted,fontSize:12,marginTop:3}}>{d.address}</Text><Text style={{color:d.connected?'#17663B':C.muted,marginTop:6,fontSize:12}}>{d.connected?'● RFCOMM socket open':'○ Saved profile'}</Text></View><Pill disabled={deviceBusy||Platform.OS!=='android'||!!(activeId&&!d.connected)} onPress={()=>void toggleConnect(d)}>{d.connected?'Disconnect':'Connect'}</Pill></View>)}
        {Platform.OS==='android'?<Pill disabled={deviceBusy} onPress={()=>void syncDevices()} icon="refresh-outline">{deviceBusy?'Checking Bluetooth...':'Scan Paired Devices'}</Pill>:<Text style={styles.notice}>Android supports a persistent RFCOMM socket. Nobara Electron offers a read-only status test; regular browsers can probe BLE properties without sending camera commands.</Text>}
        <View style={{marginTop:12}}><Pill dark onPress={()=>selectNav('connect')} icon="help-outline">Pairing Guide</Pill></View>
        <View style={{marginTop:12}}><View style={{gap:8}}><Pill onPress={()=>selectNav('remote')} icon="camera-outline">Remote Shooting</Pill><Pill dark onPress={()=>selectNav('gallery')} icon="images-outline">Gallery</Pill></View></View>
        {Platform.OS==='web'&&hasDesktopStatus()&&<DesktopStatusPanel/>}
        {Platform.OS==='android'&&<View style={{backgroundColor:galleryPalette.surface,borderRadius:20,padding:16,gap:10,marginTop:16}}>
          <Text style={{color:galleryPalette.text,fontSize:18,fontWeight:'700'}}>Camera status</Text>
          <Text style={{color:galleryPalette.muted,lineHeight:20}}>Experimental read-only HM1 session. Connect first, then read identity and status. No print or shutter command is sent.</Text>
          <Pill icon="refresh-outline" disabled={deviceBusy||!activeDevice?.connected} onPress={()=>void refreshCameraStatus()}>Read camera status</Pill>
          {cameraStatus&&cameraStatus.id===activeId&&activeDevice?.connected&&<View accessibilityLiveRegion="polite" style={{gap:7}}>
            <Text style={{color:galleryPalette.text,fontWeight:'700'}}>{cameraStatus.data.manufacturer} {cameraStatus.data.model} · firmware {cameraStatus.data.firmware}</Text>
            <Text style={{color:galleryPalette.text}}>Reported image size: {cameraStatus.data.imageWidth} × {cameraStatus.data.imageHeight}</Text>
            <Text style={{color:galleryPalette.text}}>Reported image limit: {cameraStatus.data.reportedImageLimit} bytes</Text>
            <Text style={{color:galleryPalette.text}}>Possible film remaining: {cameraStatus.data.filmRemainingCandidate} (verify on camera)</Text>
            <Text style={{color:galleryPalette.text}}>Battery codes: {cameraStatus.data.batteryStateCode} / {cameraStatus.data.batteryLevelCode} (not a percentage)</Text>
            <Text style={{color:galleryPalette.muted}}>Printer flags: 0x{cameraStatus.data.printerFlags.toString(16).padStart(2,'0')}. One read, not continuous telemetry.</Text>
          </View>}
        </View>}
        {Platform.OS==='android'&&<View style={{backgroundColor:galleryPalette.surface,borderRadius:20,padding:16,gap:10,marginTop:16}}>
          <Text style={{color:galleryPalette.text,fontSize:18,fontWeight:'700'}}>Transfer printed photo</Text>
          <Text style={{color:galleryPalette.muted,lineHeight:20}}>Experimental HM1 3.09 receiver. Start waiting, then select and send one previously printed photo using the camera menu. No film is consumed by the app.</Text>
          <Pill icon="download-outline" disabled={deviceBusy||!activeDevice?.connected} onPress={()=>{if(activeDevice?.connected&&!deviceBusyRef.current)setPrintedPhotoReview(activeDevice);}}>Receive printed photo</Pill>
        </View>}
        <SectionHeading title="Camera feature status" caption="Capture evidence is not live hardware verification."/>
        {([['Connection and framing',['transport','framing']],['Battery and film count',['statusRead']],['Direct print',['imageUpload','printCommit']],['Live camera preview',['liveView']],['Remote shutter and photo retrieval',['remoteCapture']],['Physical shortcuts',['customFrameWrite','physicalShortcuts']],['Printed image transfer',['mediaDatabase','imageReceive']],['Sound and camera QR',['audioRead','nativeQr']]] as [string,Capability[]][]).map(([label,keys])=>{
          const states=keys.map(key=>LIPLAY_CAPABILITIES[key]);const verified=states.every(state=>state==='verified');
          return <View key={label} style={[styles.settingRow,{flexWrap:'wrap',gap:8}]}><Text style={{fontSize:14,color:C.ink,fontWeight:'600',flexShrink:1}}>{label}</Text><Text style={{fontSize:12,color:C.muted}}>{verified?'Verified evidence':keys.includes('statusRead')?'Capture-backed read-only test':keys.includes('framing')?'SPP framing observed':keys.includes('liveView')?'HM1 3.09 demonstrated':keys.includes('remoteCapture')?'HM1 3.09 demonstrated':keys.includes('printCommit')?'HM1 3.09 experimental print':keys.includes('imageReceive')?'HM1 3.09 single-slot trial':states.includes('unknown')?'Unknown / blocked':'Research only / blocked'}</Text></View>;
        })}
        <BleResearchPanel/>
        <Text style={styles.notice}>Android enables read-only status and experimental preview, digital shutter and post-view retrieval on HM1 3.09. Linux Electron has a read-only status test. Flash and a phone-side self-timer are available during HM1 preview; experimental Direct Printing is available in Print Studio. Single-slot printed-photo retrieval is experimental. Hardware timer writes, general archive browsing and sound transfer remain disabled.</Text>
      </RememberedScroll>}
      {screen==='gallery'&&<Gallery onCameraTransfer={Platform.OS==='android'?()=>selectNav('devices'):undefined} onBack={()=>selectNav('home')} onEdit={(uri,item)=>{
        setArchiveQr(null);setStickers([]);setSelectedSticker(null);setCaption('');setFilter('normal');setLookStack([]);setLookHistory([]);
        const capture=item.local?.capture;
        loadPhoto(uri,capture?{origin:'archive',eventTime:localStampNow(),confirmedCapture:capture.local,confirmedOffset:capture.offset}:
          {origin:item.local?.sources.includes('camera-export')?'instax':item.device?'gallery':'file',eventTime:localStampNow(),libraryDate:item.device?.date,fileModified:item.local?.sourceDate});
        editorReturn.current='gallery';selectNav('editor');show('Photo opened from Gallery. The stored original is unchanged.');
      }}/>}
      {screen==='remote'&&<RemoteShooting layout={remoteLayout} scrollMemory={scrollMemory} device={activeDevice} deviceBusy={deviceBusy} onPreview={startCameraPreview} onSavePostview={saveHm1Postview} onGallery={()=>selectNav('gallery')} onBack={()=>selectNav('home')} onDevices={()=>selectNav('devices')} onEdit={(uri,shutterTime)=>{setArchiveQr(null);setStickers([]);setSelectedSticker(null);setCaption('');setFilter('normal');loadPhoto(uri,{origin:'remote-demo',eventTime:shutterTime});selectNav('editor');show('Local demo image loaded. No remote camera capture occurred.');}}/>}
      {screen==='editor'&&<AdaptiveEditor scrollMemory={scrollMemory} layout={editorLayout} onSwap={()=>setSwapped(v=>!v)} header={<View style={styles.editorHeader}><Round name="chevron-back-outline" inverted onPress={()=>selectNav(editorReturn.current)} size={44}/><View style={styles.statusChip}><Text style={{color:C.white,fontSize:15,fontWeight:'600'}}>{activeDevice?.name||'LiPlay Studio'}</Text><Text style={{color:C.neon,fontSize:12}}>● {activeDevice?.connected?'Connected':'Preview Mode'}</Text></View></View>} renderPreview={width=><FilmPreview shotRef={previewRef} previewWidth={width} photo={compareOriginal?photo:(processedCurrent||photo)} layout={printLayout} border={border} color={borderColor} caption={caption} filter={filter} stickers={stickers} qr={archiveQr} ink={draft?[...ink,draft]:ink} stamp={stampLayout} drawing={drawing} penOnly={penOnly} onInk={handleInk}/>} tools={<>
        <View style={styles.toolRow}>
          <Round name="grid-outline" selected onPress={()=>setFrameToolsOpen(v=>!v)} size={48}/>
          <Round name="images-outline" inverted onPress={()=>void openFile('photo')} size={48}/>
          <Round name="options-outline" inverted onPress={()=>show('Change filters in the panel below.')} size={48}/>
          <Round name="text-outline" inverted onPress={()=>show('The caption field is below.')} size={48}/>
          <Round name="happy-outline" inverted onPress={()=>void openFile('sticker')} size={48}/>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded:frameToolsOpen}} onPress={()=>setFrameToolsOpen(v=>!v)} style={{backgroundColor:C.neon,padding:14,borderRadius:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6}}><Text style={{fontWeight:'700',color:C.ink,flex:1}}>Frames & Sticker Layers</Text><Ionicons name={frameToolsOpen?'chevron-up':'chevron-down'} size={20} color={C.ink}/></TouchableOpacity>
        {frameToolsOpen&&<View style={{backgroundColor:C.canvas,borderRadius:20,padding:12}}>{FrameTools}</View>}
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Pill dark outline onPress={()=>void openFile('instax')} icon="camera-outline">Import original LiPlay photo</Pill>{Platform.OS!=='web'&&<Pill dark outline onPress={()=>void openDeviceCamera()} icon="camera-outline">Take device photo</Pill>}</View>
        {Platform.OS==='web'&&<Text style={{color:'#D0D0D0',fontSize:12}}>Drop a photo here. Ctrl/Cmd+S saves; Ctrl/Cmd+Z undoes the current tool.</Text>}
        <AnnotationControls erasing={erasing} setErasing={v=>{setErasing(v);toggleDrawing(true);}} drawing={drawing} setDrawing={toggleDrawing} penOnly={penOnly} setPenOnly={setPenOnly} color={inkColor} setColor={setInkColor} width={inkWidth} setWidth={setInkWidth} undo={()=>setInk(old=>old.slice(0,-1))} clear={()=>{setInk([]);draftRef.current=null;setDraft(null);}} count={ink.length} stamp={stampOptions} setStamp={setStampOptions} time={stampTime} setTime={value=>{stampTouched.current=true;setStampSource('manual');setStampTime(value);}} automatic={automatic} metadataPending={metadataPending} source={stampSource} chooseSource={chooseStampSource} layout={stampLayout}/>
        <Text style={styles.editorLabel}>SMART PRINT ENGINE · EXPERIMENTAL</Text>
        <View style={{backgroundColor:'#343636',borderRadius:20,padding:15,gap:11}}>
          <Text style={{color:C.white,fontWeight:'700'}}>
            {metrics?(recommendedLabel?'Recommended: '+recommendedLabel:'No automatic filter appears necessary for this photo'):'Waiting for photo analysis'}
          </Text>
          <Text style={{color:'#CCCCCC',fontSize:12,lineHeight:19}}>Three main filters. Select a look to apply it; Instax Rich Mode automatically adapts its adjustments to each scene. These are independent experimental filters, not official Fujifilm or Snapseed recipes.</Text>
          {MAIN_LOOKS.map(item=>{
            const active=lookStack.some(l=>l.id===item.id);
            return <TouchableOpacity key={item.id} accessibilityRole="button" accessibilityState={{selected:active}} onPress={()=>toggleLook(item.id)} style={{padding:13,borderRadius:18,backgroundColor:active?C.neon:'#434545',gap:4}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{flex:1,fontSize:15,fontWeight:'700',color:active?C.ink:C.white}}>{item.label}</Text>{active&&<Ionicons name="checkmark-circle" color={C.ink} size={20}/>}</View>
              <Text style={{fontSize:12,lineHeight:18,color:active?C.ink:'#CFCFCF'}}>{item.description}</Text>
              {recommendation===item.id&&<Text style={{fontSize:11,fontWeight:'700',color:active?C.ink:C.neon}}>Recommended for this photo</Text>}
            </TouchableOpacity>;
          })}
          {lookStack.some(l=>l.id==='adaptiveRich')&&<Text style={{color:'#CCCCCC',fontSize:12,lineHeight:18}}>Adaptive mode analyzes brightness, tonal range, highlights, saturation and skin-like colors each time it renders. Intensity controls the overall effect.</Text>}
          {lookStack.filter(l=>MAIN_LOOKS.some(m=>m.id===l.id)&&l.strength>0).length>1&&
            <Text style={{color:C.neon,fontSize:12,lineHeight:18}}>Warning: Combining main filters may over-process skin, sky gradients, contrast or colors. Try one at a time or reduce intensity.</Text>}
          <TouchableOpacity accessibilityRole="button" onPress={()=>setShowOtherLooks(v=>!v)} style={{paddingVertical:10,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderTopWidth:1,borderColor:'#565656'}}>
            <Text style={{color:C.white,fontWeight:'700',fontSize:15}}>Other Filters (9)</Text>
            <Ionicons name={showOtherLooks?'chevron-up-outline':'chevron-down-outline'} size={20} color={C.neon}/>
          </TouchableOpacity>
          {showOtherLooks&&<View style={{gap:8}}>
            {OTHER_LOOKS.map(item=><TouchableOpacity key={item.id} accessibilityRole="button" onPress={()=>toggleLook(item.id)} style={{padding:10,borderRadius:12,backgroundColor:lookStack.some(l=>l.id===item.id)?C.neon:'#434545'}}>
              <Text style={{fontWeight:'700',color:lookStack.some(l=>l.id===item.id)?C.ink:C.white}}>{item.label}{lookStack.some(l=>l.id===item.id)?' ✓':''}</Text>
              <Text style={{fontSize:12,color:lookStack.some(l=>l.id===item.id)?C.ink:'#CFCFCF',marginTop:3}}>{item.description}</Text>
            </TouchableOpacity>)}
          </View>}
          {lookStack.some(l=>l.id===selectedLook)&&<View style={{gap:8,marginTop:3}}>
            <Text style={{color:C.white,fontWeight:'600'}}>{LOOKS.find(l=>l.id===selectedLook)?.label} · Intensity (0–100%)</Text>
            <View style={styles.chipsRow}>
              {[0,25,50,75,100].map(v=><Chip key={v} active={Math.round((lookStack.find(l=>l.id===selectedLook)?.strength||0)*100)===v} onPress={()=>setLookStrength(v)}>{v+'%'}</Chip>)}
            </View>
            <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
              <Text style={{color:C.white}}>Custom Value</Text>
              <TextInput
                accessibilityLabel="Filter intensity percentage"
                keyboardType="numeric"
                value={strengthDraft}
                onChangeText={setStrengthDraft}
                onEndEditing={()=>setLookStrength(Number(strengthDraft)||0)}
                style={{backgroundColor:'#202121',color:C.white,borderRadius:10,padding:9,minWidth:65,textAlign:'center'}}
              />
              <Text style={{color:C.white}}>%</Text>
            </View>
          </View>}
          <View style={styles.chipsRow}>
            <Chip active={compareOriginal} onPress={()=>setCompareOriginal(v=>!v)}>{compareOriginal?'Preview: Original':'Show Original'}</Chip>
            <Chip active={false} onPress={undoLook}>{`Undo${lookHistory.length?' ('+lookHistory.length+')':''}`}</Chip>
            <Chip active={!lookStack.length} onPress={resetLooks}>Reset</Chip>
          </View>
          {Platform.OS!=='web'&&<Text style={{color:C.neon,fontSize:12}}>Android: Filters are processed through the Expo bitmap/PNG pipeline. Export is unavailable until processing finishes; physical film results are not yet calibrated.</Text>}
        </View>
        <Text style={styles.editorLabel}>FILTERS</Text>
        <View style={styles.chipsRow}>{FILTERS.map(f=><Chip key={f} active={filter===f} onPress={()=>setFilter(f)}>{f.toUpperCase()}</Chip>)}</View>
        {archiveQr&&<View style={{gap:8}}><Text style={{color:C.neon,fontWeight:'700'}}>Sound Archive QR · Drive folder</Text><Pill outline onPress={()=>setArchiveQr(null)}>Remove QR</Pill></View>}
        <Text style={styles.editorLabel}>PRINT LAYOUT · 600 × 800</Text>
        {layoutControls}
        <Text style={{color:'#CCCCCC',fontSize:12,lineHeight:18}}>{printLayout==='full-bleed'?'Full bleed fills the printable area. Only a selected border or caption is intentionally added. The film itself has a physical frame.':'Digital frame includes a white margin and footer in the printed or exported image.'}</Text>
        <TextInput placeholder="Print caption..." placeholderTextColor="#888888" value={caption} onChangeText={setCaption} style={styles.darkInput}/>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,marginTop:14}}><Pill onPress={()=>void exportImage('save')} icon="download-outline">{saving?'Saving photo...':'Save Photo'}</Pill>{Platform.OS==='web'&&<Pill dark outline onPress={()=>void exportImage('jpeg')} icon="download-outline">Prepare Print JPEG</Pill>}{Platform.OS!=='web'&&<Pill dark outline onPress={()=>void exportImage('share')} icon="share-outline">Share PNG</Pill>}<Pill dark outline disabled={saving||deviceBusy||Platform.OS!=='android'||!photo} onPress={()=>void exportImage('print')} icon="print-outline">Print</Pill></View>
        <View style={{height:30}}/>
      </>}/>}
      {screen==='frames'&&<RememberedScroll key="frames" memory={scrollMemory} slot="frames" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Header title="Frame Studio"/>
        <Text style={styles.pageTitle}>Create{'\n'}Frames</Text>
        <Text style={styles.sectionCaption}>Create custom frames with PNG/WebP stickers, colors, borders, and typography.</Text>
        <View style={{alignItems:'center',marginVertical:25}}><FilmPreview previewWidth={fitPrintPreview(Math.min(ordinaryArea.width-24,420))} photo={compareOriginal?photo:(processedCurrent||photo)} layout={printLayout} border={border} color={borderColor} caption={caption} filter={filter} stickers={stickers}/></View>
        <SectionHeading title="Print layout" caption="Full bleed fills the image area; Digital frame adds a decorative margin."/>
        {layoutControls}
        {FrameTools}
        <View style={{height:85}}/>
      </RememberedScroll>}
      {screen==='shortcuts'&&<RememberedScroll key="shortcuts" memory={scrollMemory} slot="shortcuts" contentContainerStyle={styles.content}>
        <Header title="Shortcuts"/><Text style={styles.pageTitle}>Quick{'\n'}Actions</Text>
        <Text style={[styles.sectionCaption,{marginBottom:24}]}>Prepare local frame/filter assignments for the three physical shortcut buttons. Transferring them to the camera requires a verified protocol.</Text>
        {shortcuts.map((slot,i)=><View key={i} style={styles.shortcutBlock}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{fontSize:21,fontWeight:'700'}}>BUTTON 0{i+1}</Text><View style={{backgroundColor:C.neon,borderRadius:24,paddingHorizontal:13,paddingVertical:8}}><Ionicons name="flash-outline" size={19}/></View></View><Text style={{marginTop:8,color:C.muted}}>Frame: {presets.find(p=>p.id===slot.frameId)?.name||'Unknown'} · Filter: {slot.filter}</Text><View style={[styles.chipsRow,{marginTop:13}]}>{presets.map(p=><Chip key={p.id} active={slot.frameId===p.id} onPress={()=>updateShortcut(i,p)}>{p.name}</Chip>)}</View><View style={[styles.chipsRow,{marginTop:10}]}>{FILTERS.map(f=><Chip key={f} active={slot.filter===f} onPress={()=>setShortcuts(old=>old.map((v,j)=>i===j?{...v,filter:f}:v))}>{f}</Chip>)}</View></View>)}
        <Text style={styles.notice}>These assignments are stored locally in the app and do not yet change the behavior of the camera's physical buttons.</Text>
        <View style={{height:90}}/>
      </RememberedScroll>}
      {screen==='settings'&&<RememberedScroll key="settings" memory={scrollMemory} slot="settings" contentContainerStyle={styles.content}>
        <Header title="Settings"/><Text style={styles.pageTitle}>Project{'\n'}Settings</Text>
        <SectionHeading title="Instax LiPlay Next" caption="Independent React Native + Expo client, version 0.1"/>
        <View style={styles.settingRow}><Ionicons name="images-outline" size={24}/><Text style={{fontWeight:'600'}}>Print Canvas</Text><Text>600 × 800 px</Text></View>
        <View style={styles.settingRow}><Ionicons name="bluetooth-outline" size={24}/><Text style={{fontWeight:'600'}}>Bluetooth</Text><Text style={{flexShrink:1,textAlign:'right'}}>{Platform.OS==='android'?'RFCOMM research':'BLE probe / no RFCOMM'}</Text></View>
        <View style={styles.settingRow}><Ionicons name="desktop-outline" size={24}/><Text style={{fontWeight:'600'}}>Platform</Text><Text>{Platform.OS}</Text></View>
        <SectionHeading title="Preferences"/>
        <PhotographyTipsSettings controller={photographyTips}/>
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
        <SoundArchive onApply={(uri,qr,capture)=>{setStickers([]);setSelectedSticker(null);setCaption('');setFilter('normal');loadPhoto(uri,{origin:'archive',eventTime:localStampNow(),confirmedCapture:capture.local,confirmedOffset:capture.offset});setArchiveQr(qr);setScreen('editor');show('Drive QR added to the new print composition.');}}/>
        <Acknowledgements/>
      </RememberedScroll>}
      {!railWidth&&screen!=='connect'&&screen!=='editor'&&screen!=='remote'&&screen!=='gallery'&&Navigation}
      {Boolean(message)&&<TouchableOpacity onPress={()=>setMessage('')} style={[styles.message,screen==='editor'&&{backgroundColor:'#4B4B4B'},screen==='editor'&&{left:editorLayout.tools.x+8,right:mainWidth-editorLayout.tools.x-editorLayout.tools.width+8,bottom:Math.max(8,viewportHeight-editorLayout.tools.y-editorLayout.tools.height+8)}]}><Ionicons name="information-circle-outline" color={C.neon} size={21}/><Text style={{fontSize:12,color:C.white,flex:1}}>{message}</Text><Ionicons name="close" color={C.white} size={16}/></TouchableOpacity>}
      </View>
      {printedPhotoReview&&<PrintedPhotoReview device={printedPhotoReview} connected={activeId===printedPhotoReview.id&&!!activeDevice?.connected&&!deviceBusy} onReceive={startPrintedPhotoReceive} onSave={saveHm1PrintedTransfer} onClose={()=>setPrintedPhotoReview(null)} onGallery={()=>{setPrintedPhotoReview(null);selectNav('gallery');}}/>}
      {printReview&&<PrintReview layout={printReview.layout} jpeg={printReview.jpeg} device={printReview.device} connected={activeId===printReview.device.id&&!!activeDevice?.connected&&!deviceBusy} onPrint={startCameraPrint} onSave={saveHm1PrintedCopy} onClose={()=>setPrintReview(null)}/>}
      <Onboarding visible={tourVisible} onFinish={finishTour}/>
      <StickerLibrary visible={libraryOpen} ready={libraryReady} library={library} onChange={setLibrary} onClose={()=>setLibraryOpen(false)} onAdd={addLibrarySticker} inUse={stickerInUse} incoming={incomingStickers} onGalleryImported={()=>{setLibraryOpen(false);selectNav('gallery');}}/>
    </View>
  </View></SafeAreaView>;
}

const styles=StyleSheet.create({
  outer:{flex:1,backgroundColor:C.canvas,flexDirection:'row',position:'relative',overflow:'hidden'},
  desktopRail:{flexGrow:0,flexShrink:0,backgroundColor:C.canvas},
  phone:{flex:1,minWidth:0,backgroundColor:'#E7E7E7',overflow:'hidden',position:'relative'},
  content:{width:'100%',maxWidth:1080,alignSelf:'center',paddingHorizontal:16,paddingTop:12,paddingBottom:100},
  topRow:{flexDirection:'row',justifyContent:'space-between',marginTop:2},
  round:{backgroundColor:'#F9F9F9',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'rgba(0,0,0,0.03)'},
  roundDark:{backgroundColor:C.darkElevated,borderColor:'#3B3B3B'},
  roundSelected:{backgroundColor:C.white},
  heroTitle:{fontSize:47,lineHeight:52,fontWeight:'400',letterSpacing:-2,marginTop:20,marginBottom:24,color:C.ink},
  heroCard:{height:315,borderRadius:38,backgroundColor:'#D3CCC3',padding:16,overflow:'hidden',justifyContent:'space-between',alignItems:'flex-start'},
  connectionBadge:{backgroundColor:C.darkElevated,paddingVertical:11,paddingHorizontal:16,borderRadius:30,zIndex:2},
  printerShape:{width:'100%',height:126,borderRadius:85,backgroundColor:'#F4F4F4',borderWidth:1,borderColor:'#E4E4E4',alignItems:'center',justifyContent:'center',shadowColor:'#000',shadowOpacity:.15,shadowRadius:13,elevation:4},
  printerGlow:{width:'72%',height:43,backgroundColor:'#E8E8E8',borderRadius:60,flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:28},
  printerLED:{width:11,height:11,borderRadius:6,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DFDFDF'},
  printerLine:{position:'absolute',bottom:10,width:'54%',height:2,backgroundColor:'#E9E9E9',borderRadius:2},
  inkRow:{position:'absolute',bottom:20,left:18,flexDirection:'row',gap:7},
  ink:{height:43,width:18,borderRadius:9,borderTopWidth:12,borderTopColor:'#F3F3F3'},
  actionRow:{flexDirection:'row',gap:6,marginTop:8},
  actionCard:{flex:1,minWidth:0,height:151,backgroundColor:C.white,borderRadius:34,padding:20,justifyContent:'space-between'},
  actionText:{fontWeight:'700',fontSize:18,lineHeight:21,color:C.ink},
  actionArrow:{position:'absolute',right:10,top:10,width:38,height:38,borderRadius:19,backgroundColor:'#F1F1F1',alignItems:'center',justifyContent:'center'},
  navBar:{position:'absolute',bottom:13,alignSelf:'center',backgroundColor:'#FFFFFF',padding:5,borderRadius:40,flexDirection:'row',gap:6,zIndex:5,shadowOpacity:0.06,shadowRadius:10},
  navItem:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center'},
  header:{height:66,alignItems:'center',justifyContent:'space-between',flexDirection:'row'},
  headerTitle:{flexShrink:1,textAlign:'center',fontWeight:'700',fontSize:15,color:C.ink},
  pageTitle:{fontWeight:'400',fontSize:46,lineHeight:51,letterSpacing:-2,color:C.ink,marginTop:12,marginBottom:14},
  sectionTitle:{fontWeight:'700',fontSize:22,color:C.ink},
  sectionCaption:{fontSize:13,color:C.muted,lineHeight:20,marginTop:4},
  emptyState:{minHeight:155,borderRadius:25,backgroundColor:C.white,alignItems:'center',justifyContent:'center',marginBottom:17,gap:12},
  emptyText:{fontSize:14,color:C.muted,textAlign:'center'},
  deviceRow:{borderRadius:22,backgroundColor:C.white,padding:14,marginBottom:12,flexDirection:'row',alignItems:'center',gap:8},
  pill:{borderRadius:40,minHeight:48,paddingHorizontal:17,paddingVertical:11,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},
  pillText:{fontSize:14,fontWeight:'700',color:C.ink},
  notice:{color:C.muted,fontSize:12,lineHeight:19,marginTop:24},
  editorHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:17},
  statusChip:{flex:1,minWidth:0,marginLeft:8,paddingHorizontal:12,paddingVertical:9,borderRadius:30,backgroundColor:C.darkElevated},
  printerAndPhoto:{alignItems:'center',marginTop:0},
  mockPrinter:{width:'100%',paddingHorizontal:3,zIndex:2},
  toolRow:{flexDirection:'row',flexWrap:'wrap',gap:7,justifyContent:'space-between',marginTop:10,marginBottom:12},
  editorLabel:{fontSize:11,color:'#BABABA',letterSpacing:1.6,marginTop:15,marginBottom:10,fontWeight:'700'},
  chipsRow:{flexDirection:'row',gap:7,flexWrap:'wrap',alignItems:'center'},
  chip:{minHeight:48,justifyContent:'center',paddingHorizontal:12,paddingVertical:10,borderRadius:22,borderWidth:1,borderColor:'#C6C6C6',backgroundColor:C.white},
  darkInput:{backgroundColor:C.darkElevated,color:C.white,borderRadius:14,padding:13,fontSize:15},
  lightInput:{backgroundColor:C.white,borderRadius:14,padding:13,fontSize:15,color:C.ink},
  fieldLabel:{fontSize:11,color:C.muted,fontWeight:'700',letterSpacing:1.5,marginBottom:10},
  colorDot:{width:48,height:48,borderRadius:24},
  layerRow:{backgroundColor:C.white,borderRadius:15,padding:11,marginTop:9,flexDirection:'row',alignItems:'center',gap:13,borderWidth:2,borderColor:'transparent'},
  layerPanel:{backgroundColor:'#D9D9D9',padding:14,borderRadius:22,marginTop:12},
  monoButton:{alignItems:'center',justifyContent:'center',backgroundColor:C.white,borderRadius:13,paddingHorizontal:12,paddingVertical:12},
  shortcutBlock:{padding:18,backgroundColor:C.white,borderRadius:27,marginBottom:13},
  settingRow:{backgroundColor:C.white,padding:15,borderRadius:14,flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:8},
  railLink:{minHeight:48,padding:15,flexDirection:'row',alignItems:'center',gap:14,borderRadius:16,marginTop:6},
  message:{position:'absolute',bottom:78,left:13,right:13,padding:13,borderRadius:19,backgroundColor:C.dark,flexDirection:'row',alignItems:'center',gap:10,zIndex:10},
});
