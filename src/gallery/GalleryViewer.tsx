import {useAppTheme,type ThemePalette} from '../AppTheme';
import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,ActivityIndicator,Animated,Image as NativeImage,AppState,Modal,PanResponder,Platform,ScrollView,StatusBar,StyleSheet,View,type GestureResponderEvent} from 'react-native';
import {Pressable,Text} from '../ui';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {Image} from 'expo-image';
import {useAudioPlayer,useAudioPlayerStatus} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import Slider from '../AnnotationSlider';
import type {GalleryPhoto,GalleryKind} from './model';
import {deviceOriginal,deviceViewSources} from './device';
import PhotoDetails from './PhotoDetails';
import type {Coordinates} from './metadata';
import type {GalleryPalette} from './palette';
export const KIND_ICON:Record<GalleryKind,React.ComponentProps<typeof Ionicons>['name']>={printed:'print-outline',sound:'pulse-outline',transferred:'swap-horizontal-outline',edited:'create-outline'};
export const KIND_LABEL:Record<GalleryKind,string>={printed:'Printed image',sound:'Sound-recorded image',transferred:'Transferred image',edited:'Edited image'};
export function feedback(){if(Platform.OS!=='web')void Haptics.selectionAsync().catch(()=>{});}
export function Indicators({kinds}:{kinds:GalleryKind[]}) {
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  if(!kinds.length)return null;
  return <View accessible={false} style={s.indicators}>{kinds.map(kind=><Ionicons key={kind} name={KIND_ICON[kind]} size={15} color="#FFFFFF"/>)}</View>;
}
type Icon=React.ComponentProps<typeof Ionicons>['name'];
export function IconButton({icon,label,onPress,disabled=false,palette}:{icon:Icon;label:string;onPress:()=>void;disabled?:boolean;palette?:GalleryPalette}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.icon,{backgroundColor:palette?.surfaceHigh||p.surface},(pressed||disabled)&&{opacity:disabled?.35:.75}]}>
    <Ionicons name={icon} size={23} color={palette?.text||p.muted}/>
  </Pressable>;
}
const time=(value:number)=>{const n=Math.max(0,Math.floor(Number.isFinite(value)?value:0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
function AudioControls({uri,onExport}:{uri:string;onExport?:()=>void}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  const player=useAudioPlayer(uri,{updateInterval:250});
  const status=useAudioPlayerStatus(player);
  const [error,setError]=useState('');
  const [loadingTimedOut,setTimedOut]=useState(false);
  useEffect(()=>{const timer=setTimeout(()=>setTimedOut(true),12000);return ()=>clearTimeout(timer);},[uri]);
  useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state!=='active')player.pause();});return ()=>sub.remove();},[player]);
  useEffect(()=>{if(status.didJustFinish){player.pause();void player.seekTo(0).catch(()=>{});}},[status.didJustFinish,player]);
  const duration=Number.isFinite(status.duration)?status.duration:0;
  const position=Number.isFinite(status.currentTime)?Math.min(status.currentTime,duration):0;
  const toggle=async()=>{try{setError('');if(status.playing)player.pause();else{if(duration>0&&position>=duration)await player.seekTo(0);player.play();feedback();}}catch{setError('Unable to play this recording. The original remains saved.');}};
  return <View style={s.audio}>
    <View style={s.audioHeader}><IconButton icon={status.playing?'pause':'play'} label={status.playing?'Pause recording':'Play recording'} disabled={!status.isLoaded} onPress={()=>void toggle()}/>
      <View style={{flex:1,minWidth:0}}><Text style={s.label}>Sound recording</Text><Text style={s.secondary}>{status.isLoaded?time(position)+' / '+time(duration):loadingTimedOut?'Recording unavailable on this device':'Preparing recording…'}</Text></View>{onExport&&<IconButton icon="download-outline" label="Export original recording" onPress={onExport}/>}</View>
    {status.isLoaded&&duration>0&&<Slider accessibilityLabel="Recording position" minimumValue={0} maximumValue={duration} value={position} onValueChange={v=>{if(Platform.OS==='web')void player.seekTo(v).catch(()=>setError('Could not seek.'));}} onSlidingComplete={v=>void player.seekTo(v).catch(()=>setError('Could not seek.'))} minimumTrackTintColor={p.primary as string} maximumTrackTintColor={p.outline as string} thumbTintColor={p.primary as string}/>}
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.secondary}>{error}</Text>}
  </View>;
}
const distance=(e:GestureResponderEvent)=>{const t=e.nativeEvent.touches;return t.length>=2?Math.hypot(t[0].pageX-t[1].pageX,t[0].pageY-t[1].pageY):0;};
function ZoomPhoto({photo,onPrevious,onNext,busy:operationBusy,canPrevious,canNext}:{photo:GalleryPhoto;onPrevious:()=>void;onNext:()=>void;busy:boolean;canPrevious:boolean;canNext:boolean}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  const [busy,setBusy]=useState(true),[error,setError]=useState(false),[zoom,setZoom]=useState(1);
  const fullWidth=photo.local?.width||photo.device?.width||0,fullHeight=photo.local?.height||photo.device?.height||0;
  const [sources,setSources]=useState<string[]>(photo.device?[]:[photo.uri]);
  const [sourceIndex,setSourceIndex]=useState(0),[nativeFallback,setNativeFallback]=useState(false);
  const uri=sources[sourceIndex];const copyTried=useRef(false);
  const [measured,setMeasured]=useState(false);
  useEffect(()=>{let live=true;if(photo.device)void deviceViewSources(photo.device).then(uris=>{if(live){setSources(uris.length?uris:[photo.uri]);setSourceIndex(0);}}).catch(()=>{if(live)setSources([photo.uri]);});return()=>{live=false;};},[photo.id]);
  const displayFailed=()=>{
   if(sourceIndex+1<sources.length){setSourceIndex(i=>i+1);setNativeFallback(false);return;}
   if(Platform.OS!=='web'&&!nativeFallback){setNativeFallback(true);return;}
   if(photo.device&&!copyTried.current){copyTried.current=true;void deviceOriginal(photo.device).then(original=>{setSources([original.uri]);setSourceIndex(0);setNativeFallback(false);}).catch(()=>{setError(true);setBusy(false);});return;}
   setError(true);setBusy(false);
  };
  const scale=useRef(new Animated.Value(1)).current,x=useRef(new Animated.Value(0)).current,y=useRef(new Animated.Value(0)).current;
  const current=useRef({scale:1,x:0,y:0}),start=useRef({scale:1,x:0,y:0,d:0,mx:0,my:0,dx:0,dy:0}),size=useRef({width:0,height:0}),imageSize=useRef({width:fullWidth,height:fullHeight});
  const swipeOrigin=useRef<{x:number;y:number}|null>(null),swipeLast=useRef<{x:number;y:number}|null>(null);
  const remember=(e:GestureResponderEvent)=>{const t=e.nativeEvent.touches[0]||e.nativeEvent;return {x:t.pageX,y:t.pageY};};
  const wasPinch=useRef(false),startedZoomed=useRef(false),reduced=useRef(false);
  useEffect(()=>{let mounted=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(mounted)reduced.current=v;});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',v=>{reduced.current=v;});return()=>{mounted=false;sub.remove();};},[]);
  const callbacks=useRef({onPrevious,onNext,operationBusy,canPrevious,canNext});callbacks.current={onPrevious,onNext,operationBusy,canPrevious,canNext};
  function apply(z:number,dx:number,dy:number,animate=false,report=true){
    const clamp=(v:number,b:number)=>Math.max(-b,Math.min(b,v));
    const {width:w,height:h}=size.current,{width:iw,height:ih}=imageSize.current;
    const fit=iw&&ih?Math.min(w/iw,h/ih):0;
    dx=clamp(dx,Math.max(0,((fit?iw*fit:w)*z-w)/2));dy=clamp(dy,Math.max(0,((fit?ih*fit:h)*z-h)/2));
    current.current={scale:z,x:dx,y:dy};if(report)setZoom(z);
    if(animate&&!reduced.current){Animated.parallel([Animated.spring(scale,{toValue:z,useNativeDriver:Platform.OS!=='web',bounciness:0}),Animated.spring(x,{toValue:dx,useNativeDriver:Platform.OS!=='web',bounciness:0}),Animated.spring(y,{toValue:dy,useNativeDriver:Platform.OS!=='web',bounciness:0})]).start();}
    else{scale.setValue(z);x.setValue(dx);y.setValue(dy);}
  }
  const midpoint=(e:GestureResponderEvent)=>{const t=e.nativeEvent.touches;return t.length>=2?{mx:(t[0].pageX+t[1].pageX)/2,my:(t[0].pageY+t[1].pageY)/2}:{mx:0,my:0};};
  const gesture=useRef(PanResponder.create({
    // Native Modal claims unhandled starts. Own the image surface on DOWN
    // so even a quick flick with no MOVE reaches our release handler.
    onStartShouldSetPanResponderCapture:e=>{
      const count=e.nativeEvent.touches.length;
      if(count===1){
        wasPinch.current=false;
        swipeOrigin.current=swipeLast.current=remember(e);
      }else if(count>1)wasPinch.current=true;
      return Platform.OS==='web'?count>=2:count>0;
    },
    onStartShouldSetPanResponder:e=>Platform.OS!=='web'||e.nativeEvent.touches.length>=2,
    onPanResponderStart:(e,g)=>{
      // A second finger can land and lift without a move event.
      if(e.nativeEvent.touches.length<2)return;
      wasPinch.current=true;
      start.current={...current.current,d:distance(e),...midpoint(e),dx:g.dx,dy:g.dy};
    },
    onMoveShouldSetPanResponderCapture:(e,g)=>e.nativeEvent.touches.length>=2||Math.abs(g.dx)>8||Math.abs(g.dy)>8,
    onMoveShouldSetPanResponder:(e,g)=>e.nativeEvent.touches.length>=2||Math.abs(g.dx)>8||Math.abs(g.dy)>8,
    onPanResponderTerminationRequest:()=>false,
    onPanResponderGrant:(e,g)=>{scale.stopAnimation();x.stopAnimation();y.stopAnimation();const d=distance(e);wasPinch.current=wasPinch.current||d>0;swipeOrigin.current??={x:g.x0,y:g.y0};swipeLast.current=remember(e);startedZoomed.current=current.current.scale>1;start.current={...current.current,d,...midpoint(e),dx:g.dx,dy:g.dy};},
    onPanResponderMove:(e,g)=>{
      const d=distance(e),a=start.current;swipeLast.current=remember(e);
      if(d>0){wasPinch.current=true;const mid=midpoint(e);if(!a.d){start.current={...current.current,d,...mid,dx:g.dx,dy:g.dy};return;}const z=Math.max(1,Math.min(4,a.scale*d/a.d));apply(z,a.x*z/a.scale+mid.mx-a.mx,a.y*z/a.scale+mid.my-a.my,false,false);}
      else if(a.d){start.current={...current.current,d:0,mx:0,my:0,dx:g.dx,dy:g.dy};}
      else if(current.current.scale>1)apply(a.scale,a.x+g.dx-a.dx,a.y+g.dy-a.dy,false,false);
      else if(!wasPinch.current&&!startedZoomed.current)x.setValue(g.dx*.35);
    },
    onPanResponderRelease:(e,g)=>{
      const released=e.nativeEvent.changedTouches?.[0];
      const end=released?{x:released.pageX,y:released.pageY}:swipeLast.current;
      const from=swipeOrigin.current;
      const dx=from&&end?end.x-from.x:g.dx;
      const dy=from&&end?end.y-from.y:g.dy;
      swipeOrigin.current=swipeLast.current=null;
      if(current.current.scale<=1){
        if(!wasPinch.current&&!startedZoomed.current&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.15&&!callbacks.current.operationBusy){if(dx>0&&callbacks.current.canPrevious)callbacks.current.onPrevious();else if(dx<0&&callbacks.current.canNext)callbacks.current.onNext();}
        apply(1,0,0,true);
      }else setZoom(current.current.scale);
    },
    onPanResponderTerminate:()=>{swipeOrigin.current=null;swipeLast.current=null;const a=current.current;apply(a.scale,a.x,a.y,true);},
  })).current;
  return <View style={s.imageArea}><View style={[StyleSheet.absoluteFillObject,Platform.OS==='web'?({touchAction:'none'} as any):null]} testID="gallery-swipe-image" accessible accessibilityLabel={photo.name+', swipe to navigate'} accessibilityActions={[...(canPrevious?[{name:'previous',label:'Previous photo'}]:[]),...(canNext?[{name:'next',label:'Next photo'}]:[])]} onAccessibilityAction={e=>{if(operationBusy)return;if(e.nativeEvent.actionName==='previous'&&canPrevious)onPrevious();if(e.nativeEvent.actionName==='next'&&canNext)onNext();}} onLayout={e=>{size.current=e.nativeEvent.layout;setMeasured(size.current.width>0&&size.current.height>0);}} {...gesture.panHandlers}>
    <Animated.View style={[StyleSheet.absoluteFillObject,{transform:[{translateX:x},{translateY:y},{scale}]}]} pointerEvents="none">
      {uri&&measured&&(nativeFallback?<NativeImage key={uri} source={{uri}} resizeMode="contain" style={StyleSheet.absoluteFillObject} onLoad={()=>setBusy(false)} onError={displayFailed}/>:<Image key={uri} source={{uri,cacheKey:'viewer-full-'+photo.id+':'+uri}} style={StyleSheet.absoluteFillObject} contentFit="contain" cachePolicy="none" allowDownscaling={!fullWidth||!fullHeight||fullWidth*fullHeight>12000000} transition={0} onLoadStart={()=>{setBusy(true);setError(false);}} onLoad={e=>{imageSize.current={width:e.source.width,height:e.source.height};setBusy(false);}} onLoadEnd={()=>setBusy(false)} onError={displayFailed} accessibilityLabel={photo.name}/>)}
    </Animated.View>
    {busy&&<View pointerEvents="none" style={StyleSheet.absoluteFillObject}><ActivityIndicator color={p.primary} style={StyleSheet.absoluteFillObject}/></View>}
    {error&&<View style={s.imageError}><Ionicons name="image-outline" size={36} color={p.muted}/><Text style={s.secondary}>This image cannot be displayed. The original has not been changed.</Text></View>}
    </View>
    <View style={s.zoomTools}><IconButton icon="remove" label="Zoom out" disabled={zoom<=1} onPress={()=>apply(Math.max(1,current.current.scale-.5),0,0,true)}/><IconButton icon="add" label="Zoom in" disabled={zoom>=4} onPress={()=>apply(Math.min(4,current.current.scale+.5),0,0,true)}/></View>
  </View>;
}
export default function GalleryViewer({photo,index,total,onClose,onPrevious,onNext,onImport,onAttach,onEdit,busy,message,onConfirmAudio,onCancelAudio,onExportPhoto,onExportSound,onRotate,onExportOriented,onTag,onRetry}:{photo:GalleryPhoto;index:number;total:number;onClose:()=>void;onPrevious:()=>void;onNext:()=>void;onImport?:()=>void;onAttach?:()=>void;onEdit:()=>void;busy:boolean;message:string;onConfirmAudio?:()=>void;onCancelAudio?:()=>void;onExportPhoto?:()=>void;onExportSound?:()=>void;onRotate?:()=>void;onExportOriented?:()=>void;onTag?:(coordinates:Coordinates|null)=>void;onRetry?:()=>void}){
 const {palette:p,reducedMotion}=useAppTheme();
 const [details,setDetails]=useState(false);
 useEffect(()=>{if(Platform.OS!=='web')return;const key=(e:KeyboardEvent)=>{if(busy||e.altKey||e.metaKey||e.ctrlKey||/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName||''))return;if(e.key==='ArrowLeft'&&index>0){e.preventDefault();onPrevious();}if(e.key==='ArrowRight'&&index<total-1){e.preventDefault();onNext();}};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);},[busy,index,total,onPrevious,onNext]);
 const s=React.useMemo(()=>makeS(p),[p]);
  return <Modal visible animationType={reducedMotion?"none":"fade"} onRequestClose={onClose} presentationStyle="fullScreen" statusBarTranslucent={false}>
    <StatusBar barStyle={p.dark?'light-content':'dark-content'}/><SafeAreaView style={s.viewer} edges={['top','bottom','left','right']}>
      <View style={s.viewerHeader}><IconButton icon="close" label="Close photo viewer" onPress={onClose}/><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={s.label}>{photo.name}</Text><Text style={s.secondary}>{index+1} of {total}</Text></View>
        {onExportPhoto&&<IconButton icon="download-outline" label="Export original photo" onPress={onExportPhoto} disabled={busy}/>}
        {photo.kinds.length>0&&<View style={{flexDirection:'row',gap:6}}>{photo.kinds.map(k=><Ionicons accessibilityLabel={KIND_LABEL[k]} key={k} name={KIND_ICON[k]} size={18} color={p.primary}/>)}</View>}
      </View>
      <ZoomPhoto key={photo.id+photo.uri} photo={photo} onPrevious={onPrevious} onNext={onNext} busy={busy} canPrevious={index>0} canNext={index<total-1}/>
      <ScrollView style={s.viewerFooterScroll} contentContainerStyle={s.viewerFooter} keyboardShouldPersistTaps="handled">
        {onRotate&&<View style={{flexDirection:'row',gap:8,flexWrap:'wrap',justifyContent:'center'}}>
          <Pressable disabled={busy} accessibilityRole="button" onPress={onRotate} style={s.viewerAction}><Ionicons name="refresh-outline" size={18} color={p.onContainer}/><Text style={s.actionText}>Rotate photo</Text></Pressable>
          {onExportOriented&&<Pressable disabled={busy} accessibilityRole="button" onPress={onExportOriented} style={s.viewerAction}><Ionicons name="download-outline" size={18} color={p.onContainer}/><Text style={s.actionText}>Export oriented PNG</Text></Pressable>}
        </View>}
        {photo.local?.orientationUnavailable&&<Text style={s.secondary}>Orientation unavailable. The original is still saved.</Text>}
        {photo.local?.capture&&<Text style={s.secondary}>Capture: {photo.local.capture.local.replace('T',' ')}{photo.local.capture.offset?' UTC'+photo.local.capture.offset:''}</Text>}
        {photo.local?.audioUnavailable&&<Text style={s.secondary}>Original recording is unavailable. Attach the same recording to restore it.</Text>}
        {photo.local?.audioUri&&<AudioControls key={photo.local.audioUri} uri={photo.local.audioUri} onExport={onExportSound}/>}
        {!!message&&<Text accessibilityLiveRegion="polite" style={s.secondary}>{message}</Text>}
        {onConfirmAudio&&<View style={{flexDirection:'row',gap:10,flexWrap:'wrap',justifyContent:'center'}}><Pressable accessibilityRole="button" onPress={onCancelAudio} style={[s.viewerAction,{backgroundColor:p.container}]}><Text style={s.actionText}>Cancel</Text></Pressable><Pressable accessibilityRole="button" onPress={onConfirmAudio} style={s.viewerAction}><Text style={s.actionText}>Confirm matching sound</Text></Pressable></View>}
        <Text style={[s.secondary,{textAlign:'center'}]}>{total>1?'Swipe image left or right · Pinch to zoom':'Pinch to zoom'}{Platform.OS==='web'&&total>1?' · Arrow keys':''}</Text>
        <View style={s.footerRow}>
          <View style={{flex:1,flexDirection:'row',gap:8,flexWrap:'wrap',justifyContent:'center'}}>
            <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel="Edit photo" onPress={onEdit} style={s.viewerAction}><Ionicons name="create-outline" size={18} color={p.onContainer}/><Text style={s.actionText}>Edit</Text></Pressable>
            {onImport&&<Pressable disabled={busy} accessibilityRole="button" accessibilityLabel="Import edited" onPress={onImport} style={s.viewerAction}><Ionicons name="download-outline" size={18} color={p.onContainer}/><Text style={s.actionText}>Import edited</Text></Pressable>}
            {onAttach&&<Pressable disabled={busy} accessibilityRole="button" accessibilityLabel="Add sound" onPress={onAttach} style={s.viewerAction}><Ionicons name="musical-notes-outline" size={18} color={p.onContainer}/><Text style={s.actionText}>Add sound</Text></Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel={details?'Hide details':'Details'} accessibilityState={{expanded:details}} onPress={()=>setDetails(v=>!v)} style={s.viewerAction}><Ionicons name="information-circle-outline" size={18} color={p.onContainer}/><Text style={s.actionText}>{details?'Hide details':'Details'}</Text></Pressable></View>
        </View>
        {details&&<PhotoDetails key={photo.id} photo={photo} busy={busy} onTag={onTag} onRetry={onRetry} onImport={onImport}/>}
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({
  indicators:{position:'absolute',top:6,right:6,flexDirection:'row',alignItems:'center',gap:3,padding:5,borderRadius:14,backgroundColor:'rgba(18,21,18,.78)'},
  icon:{height:48,width:48,borderRadius:24,alignItems:'center',justifyContent:'center'},
  viewer:{flex:1,backgroundColor:p.surface},viewerHeader:{flexDirection:'row',padding:12,gap:12,alignItems:'center'},
  label:{color:p.text,fontWeight:'600',fontSize:16},secondary:{color:p.muted,fontSize:12,lineHeight:18},
  imageArea:{flex:1,overflow:'hidden',justifyContent:'center',alignItems:'center',minHeight:0},
  imageError:{alignItems:'center',gap:12,padding:20},zoomTools:{position:'absolute',bottom:8,right:12,flexDirection:'row',gap:8},
  viewerFooterScroll:{flexGrow:0,flexShrink:1,maxHeight:'55%'},viewerFooter:{padding:12,gap:8},footerRow:{flexDirection:'row',alignItems:'center',gap:10},
  viewerAction:{flexDirection:'row',alignItems:'center',justifyContent:'center',minHeight:48,backgroundColor:p.container,borderRadius:28,paddingHorizontal:12,gap:6,maxWidth:'100%'},actionText:{fontSize:14,fontWeight:'700',color:p.onContainer},
  audio:{borderRadius:24,padding:10,backgroundColor:p.surface,gap:4},audioHeader:{flexDirection:'row',alignItems:'center',gap:12}
});
