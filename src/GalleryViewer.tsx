import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Animated,Modal,PanResponder,Platform,Pressable,ScrollView,StatusBar,Text,View,useWindowDimensions,type GestureResponderEvent} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import {Ionicons} from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {SoundPlayer,StatusIndicators,useMediaUri} from './GalleryMedia';
import {swipeDirection,type GalleryRecord} from './galleryModel';
import type {DevicePhoto} from './deviceGallery';
import {exportGalleryFile} from './galleryFiles';
import type {GalleryPalette} from './galleryTheme';
export type ViewerItem={kind:'instax';record:GalleryRecord}|{kind:'device';asset:DevicePhoto};
type Icon=React.ComponentProps<typeof Ionicons>['name'];
function Action({label,icon,onPress,disabled=false,palette,filled=false}:{label:string;icon:Icon;onPress:()=>void;disabled?:boolean;palette:GalleryPalette;filled?:boolean}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({pressed})=>({minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:14,borderRadius:18,backgroundColor:filled?palette.container:palette.surfaceHigh,opacity:disabled?.5:pressed?.8:1})}><Ionicons name={icon} size={19} color={filled?palette.onContainer:palette.onSurface}/><Text style={{fontWeight:'600',color:filled?palette.onContainer:palette.onSurface,fontSize:13}}>{label}</Text></Pressable>;
}
const distance=(event:GestureResponderEvent)=>{const t=event.nativeEvent.touches;return t.length>=2?Math.hypot(t[0].pageX-t[1].pageX,t[0].pageY-t[1].pageY):0;};
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
function ZoomPhoto({uri,identity,onNavigate,error,palette,reduced}:{uri?:string;identity:string;onNavigate:(direction:-1|1)=>void;error?:string;palette:GalleryPalette;reduced:boolean}){
  const [layout,setLayout]=useState({width:1,height:1}),[failed,setFailed]=useState(false),[zoomLabel,setZoomLabel]=useState(1);
  const scale=useRef(new Animated.Value(1)).current,x=useRef(new Animated.Value(0)).current,y=useRef(new Animated.Value(0)).current;
  const current=useRef({scale:1,x:0,y:0}),start=useRef({scale:1,x:0,y:0,distance:0,pinched:false}),latest=useRef({layout,onNavigate,reduced});
  latest.current={layout,onNavigate,reduced};
  const apply=(s:number,dx:number,dy:number)=>{const w=latest.current.layout.width,h=latest.current.layout.height,px=clamp(dx,-w*(s-1)/2,w*(s-1)/2),py=clamp(dy,-h*(s-1)/2,h*(s-1)/2);current.current={scale:s,x:px,y:py};scale.setValue(s);x.setValue(px);y.setValue(py);};
  const reset=()=>{apply(1,0,0);setZoomLabel(1);};
  useEffect(()=>{reset();setFailed(false);},[identity,uri,layout.width,layout.height]);
  const gesture=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,onMoveShouldSetPanResponder:()=>true,
    onPanResponderGrant:e=>{start.current={...current.current,distance:distance(e),pinched:e.nativeEvent.touches.length>1};},
    onPanResponderMove:(e,g)=>{
      const d=distance(e),initial=start.current;
      if(d>0){if(!initial.distance){initial.distance=d;initial.scale=current.current.scale;initial.x=current.current.x;initial.y=current.current.y;}initial.pinched=true;apply(clamp(initial.scale*d/initial.distance,1,5),initial.x,initial.y);}
      else if(initial.pinched)return;
      else if(current.current.scale>1.01)apply(initial.scale,initial.x+g.dx,initial.y+g.dy);
      else if(Math.abs(g.dx)>Math.abs(g.dy)*1.2)x.setValue(clamp(g.dx,-latest.current.layout.width,latest.current.layout.width));
    },
    onPanResponderRelease:(_,g)=>{const initial=start.current;
      if(!initial.pinched&&current.current.scale<=1.01){const direction=swipeDirection(g.dx,g.dy,g.vx,latest.current.layout.width);if(direction)latest.current.onNavigate(direction);if(latest.current.reduced)x.setValue(0);else Animated.spring(x,{toValue:0,useNativeDriver:Platform.OS!=='web',bounciness:0,speed:25}).start();}
      else if(current.current.scale<1.02)reset();setZoomLabel(current.current.scale);
    },
    onPanResponderTerminate:()=>{if(current.current.scale<=1.01)reset();setZoomLabel(current.current.scale);},
    onPanResponderTerminationRequest:()=>false
  }),[]);
  function changeZoom(){const next=current.current.scale>1.01?1:2;apply(next,0,0);setZoomLabel(next);}
  return <View style={{flex:1,minHeight:60,overflow:'hidden',backgroundColor:'#101210'}} onLayout={e=>setLayout(e.nativeEvent.layout)}>
    <View {...gesture.panHandlers} style={{flex:1,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
      {error||failed?<View style={{alignItems:'center',gap:9,padding:20}}><Ionicons name="image-outline" color="#FFFFFF" size={38}/><Text style={{color:'#FFFFFF',textAlign:'center'}}>This original cannot be displayed on this device.</Text></View>:uri?<Animated.View style={{width:'100%',height:'100%',transform:[{translateX:x},{translateY:y},{scale}]}}><Image source={{uri}} recyclingKey={identity} style={{width:'100%',height:'100%'}} contentFit="contain" cachePolicy="disk" onError={()=>setFailed(true)}/></Animated.View>:<ActivityIndicator color="#FFFFFF"/>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={zoomLabel>1.01?'Reset image zoom':'Zoom in'} onPress={changeZoom} style={{position:'absolute',right:12,bottom:12,minWidth:48,minHeight:48,borderRadius:18,padding:12,alignItems:'center',justifyContent:'center',backgroundColor:'#30342E'}}><Ionicons name={zoomLabel>1.01?'contract-outline':'expand-outline'} size={22} color="#FFFFFF"/></Pressable>
  </View>;
}
export default function GalleryViewer({item,index,total,palette,reduced,busy,notice,onClose,onNavigate,onEdit,onAttach,onImport}:{item:ViewerItem;index:number;total:number;palette:GalleryPalette;reduced:boolean;busy:boolean;notice:string;onClose:()=>void;onNavigate:(direction:-1|1)=>void;onEdit:()=>void;onAttach:()=>void;onImport:(kind:'edited'|'transferred')=>void}){
  const record=item.kind==='instax'?item.record:null,asset=item.kind==='device'?item.asset:null;
  const identity=record?.id||asset!.id;
  const media=useMediaUri(record?.photo.key,asset?.uri);
  const [error,setError]=useState(''),{height}=useWindowDimensions();
  const [details,setDetails]=useState(false);
  useEffect(()=>{setError('');setDetails(false);},[identity]);
  useEffect(()=>{if(Platform.OS!=='web')return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();onClose();}else if(e.key==='ArrowRight'){e.preventDefault();onNavigate(1);}else if(e.key==='ArrowLeft'){e.preventDefault();onNavigate(-1);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[onClose,onNavigate]);
  const name=record?.photo.name||asset!.filename;
  const button=(icon:Icon,label:string,action:()=>void,disabled=false)=><Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={label} onPress={action} style={{width:48,height:48,borderRadius:24,backgroundColor:palette.surfaceHigh,alignItems:'center',justifyContent:'center',opacity:disabled?.4:1}}><Ionicons name={icon} size={23} color={palette.onSurface}/></Pressable>;
  return <Modal visible animationType={reduced?'none':'fade'} presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent={false}>
    <SafeAreaView style={{flex:1,backgroundColor:palette.background}}>
      <StatusBar barStyle={palette.dark?'light-content':'dark-content'}/>
      <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:12,paddingVertical:8,gap:10}}>
        {button('close-outline','Close image viewer',onClose)}
        <View style={{flex:1}}><Text numberOfLines={1} style={{fontSize:17,fontWeight:'700',color:palette.onSurface}}>{name}</Text><Text style={{fontSize:12,color:palette.muted}}>{index+1} of {total}</Text></View>
        {button('chevron-back','Previous image',()=>onNavigate(-1),index===0||busy)}
        {button('chevron-forward','Next image',()=>onNavigate(1),index===total-1||busy)}
      </View>
      <ZoomPhoto key={identity} uri={media.uri} identity={identity} onNavigate={onNavigate} error={media.error} palette={palette} reduced={reduced}/>
      <ScrollView style={{flexGrow:0,maxHeight:Math.min(340,height*.43)}} contentContainerStyle={{padding:12,gap:10}} keyboardShouldPersistTaps="handled">
        {record&&<StatusIndicators statuses={record.statuses} palette={palette} labels/>}
        {record&&record.audio.length>0&&<SoundPlayer key={identity} audio={record.audio} palette={palette} onError={setError}/>}
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          <Action icon="create-outline" label="Open in editor" filled palette={palette} disabled={busy||!media.uri} onPress={onEdit}/>
          {record?<><Action icon="attach-outline" label="Attach sound" palette={palette} disabled={busy} onPress={onAttach}/><Action icon="download-outline" label="Save original" palette={palette} disabled={!media.uri||busy} onPress={()=>{if(media.uri)void exportGalleryFile(media.uri,record.photo.name,record.photo.mime).catch(e=>setError(String(e)));}}/></>:<>
            <Action icon="add-outline" label="Import edited" palette={palette} disabled={busy} onPress={()=>onImport('edited')}/>
            <Action icon="swap-horizontal-outline" label="Import transferred print" palette={palette} disabled={busy} onPress={()=>onImport('transferred')}/>
          </>}
          <Action icon="information-circle-outline" label={details?'Hide details':'Details'} palette={palette} onPress={()=>setDetails(v=>!v)}/>
        </View>
        {details&&<View style={{gap:5,padding:12,borderRadius:16,backgroundColor:palette.surface}}><Text style={{color:palette.onSurface,fontWeight:'700'}}>Original metadata</Text><Text style={{color:palette.muted}}>{record?record.photo.mime+' · '+(record.photo.size/1048576).toFixed(2)+' MB':asset!.width+' × '+asset!.height+' px'}</Text>
          {record?.capture?<Text style={{color:palette.onSurface}}>Capture: {record.capture.local.replace('T',' ')} {record.capture.offset||'(timezone unknown)'} · {record.capture.source}</Text>:<Text style={{color:palette.muted}}>Capture time not confirmed.</Text>}
          {record?.modifiedAt!==undefined&&<Text style={{color:palette.muted}}>File modified: {new Date(record.modifiedAt).toLocaleString()}</Text>}
          {record?.libraryDate!==undefined&&<Text style={{color:palette.muted}}>Library date: {new Date(record.libraryDate).toLocaleString()}</Text>}
          {record?.width&&record.height?<Text style={{color:palette.muted}}>{record.width} × {record.height} px</Text>:null}
          <Text style={{color:palette.muted}}>{record?'Original media stored without re-encoding.':'Device original; access is controlled by Android.'}</Text></View>}
        {(error||notice||busy)&&<Text accessibilityLiveRegion="polite" style={{color:palette.onSurface,fontSize:13}}>{error||notice||(busy?'Working…':'')}</Text>}
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}
export function selectionHaptic(){if(Platform.OS!=='web')void Haptics.selectionAsync().catch(()=>{});}
export function successHaptic(){if(Platform.OS!=='web')void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});}
