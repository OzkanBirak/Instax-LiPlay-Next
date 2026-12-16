import React,{useEffect,useRef,useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import {C,type DeviceProfile} from './theme';
import {localStampNow} from './printAnnotations';
import RememberedScroll,{type ScrollMemory} from './RememberedScroll';
import type {EditorLayout,Rect} from './adaptiveLayout';
import {remoteRequest,type Flash,type Timer} from './protocol/remoteShootingCodec';

type Props={layout:EditorLayout;scrollMemory:ScrollMemory;device?:DeviceProfile;onBack:()=>void;onDevices:()=>void;onEdit:(uri:string,shutterTime:string)=>void};
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0').toUpperCase()).join(' ');
export default function RemoteShooting({layout,scrollMemory,device,onBack,onDevices,onEdit}:Props){
 const [flash,setFlash]=useState<Flash>('auto'),[timer,setTimer]=useState<Timer>(0);
 const [demo,setDemo]=useState(false),[sample,setSample]=useState<string|null>(null),[captured,setCaptured]=useState(false),[remaining,setRemaining]=useState<number|null>(null),[message,setMessage]=useState('');
 const [shutterTime,setShutterTime]=useState<string|null>(null);
 const timeout=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timeout.current!==null)clearTimeout(timeout.current);},[]);
 const cancel=()=>{if(timeout.current!==null)clearTimeout(timeout.current);timeout.current=null;setRemaining(null);};
 const captureDemo=()=>{if(!demo||!sample||remaining!==null)return;setCaptured(false);setMessage('');const tick=(n:number)=>{if(n===0){timeout.current=null;setRemaining(null);setShutterTime(localStampNow());setCaptured(true);setMessage('Demo capture complete. No camera command was sent.');return;}setRemaining(n);timeout.current=setTimeout(()=>tick(n-1),1000);};tick(timer);};
 const pick=async()=>{try{const r=await DocumentPicker.getDocumentAsync({type:'image/*',multiple:false,copyToCacheDirectory:true});if(!r.canceled&&r.assets[0]){setSample(r.assets[0].uri);setCaptured(false);setMessage('Demo image loaded. This is not a live camera feed.');}}catch{setMessage('Could not open the image.');}};
 const split=layout.mode!=='stacked';
 const pos=(r:Rect)=>({position:'absolute' as const,left:r.x,top:r.y,width:r.width,height:r.height});
 return <View style={{flex:1,backgroundColor:C.dark}}>
  {split&&<View style={[pos(layout.preview),{padding:8}]} accessibilityLabel="Remote preview">  <View style={[s.finder,split&&{flex:1,aspectRatio:undefined,borderRadius:16}]}>
   {demo&&sample?<Image source={{uri:sample}} resizeMode="contain" style={StyleSheet.absoluteFillObject}/>:<View style={s.placeholder}><Ionicons name="camera-outline" size={56} color="#969696"/><Text style={s.label}>Live view unavailable</Text><Text style={s.small}>Hardware verification required</Text></View>}
   <View style={s.badge}><Text style={s.badgeText}>{demo?'DEMO · LOCAL IMAGE':'CAMERA OFFLINE'}</Text></View>
   {remaining!==null&&<View style={s.count}><Text style={{fontSize:50,color:C.white,fontWeight:'800'}}>{remaining}</Text></View>}
  </View>
</View>}
  <RememberedScroll key={split?'remote-split':'remote-stacked'} memory={scrollMemory} slot={split?'remote-tools':'remote-stacked'} style={pos(split?layout.tools:layout.area)} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
  <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={s.round}><Ionicons name="chevron-back" size={25} color={C.white}/></Pressable><Text style={s.headerText}>Remote Shooting</Text><View style={{width:48}}/></View>
  <Text style={s.title}>Frame the{'\n'}moment.</Text>
  <View style={s.status}><Ionicons name="bluetooth-outline" color={C.neon} size={22}/><View style={{flex:1}}><Text style={s.label}>{device?.name||'No camera selected'}</Text><Text style={s.small}>{device?.connected?'RFCOMM connected; remote protocol not hardware-verified':'Camera not connected'}</Text></View><Pressable accessibilityRole="button" onPress={onDevices}><Text style={s.link}>Devices</Text></Pressable></View>

  {!split&&<>  <View style={[s.finder,split&&{flex:1,aspectRatio:undefined,borderRadius:16}]}>
   {demo&&sample?<Image source={{uri:sample}} resizeMode="contain" style={StyleSheet.absoluteFillObject}/>:<View style={s.placeholder}><Ionicons name="camera-outline" size={56} color="#969696"/><Text style={s.label}>Live view unavailable</Text><Text style={s.small}>Hardware verification required</Text></View>}
   <View style={s.badge}><Text style={s.badgeText}>{demo?'DEMO · LOCAL IMAGE':'CAMERA OFFLINE'}</Text></View>
   {remaining!==null&&<View style={s.count}><Text style={{fontSize:50,color:C.white,fontWeight:'800'}}>{remaining}</Text></View>}
  </View>
</>}
  <Text style={s.label}>Flash</Text>
  <View style={s.chips}>{(['auto','on','off'] as const).map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:flash===v}} disabled={remaining!==null} onPress={()=>setFlash(v)} style={[s.chip,flash===v&&s.selected]}><Ionicons name={v==='off'?'flash-off-outline':'flash-outline'} size={18} color={flash===v?C.dark:C.white}/><Text style={[s.chipText,flash===v&&{color:C.dark}]}>{v==='auto'?'Auto':v==='on'?'On':'Off'}</Text></Pressable>)}</View>
  <Text style={s.label}>Self-timer</Text>
  <View style={s.chips}>{([0,2,10] as const).map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:timer===v}} disabled={remaining!==null} onPress={()=>setTimer(v)} style={[s.chip,timer===v&&s.selected]}><Ionicons name="timer-outline" size={18} color={timer===v?C.dark:C.white}/><Text style={[s.chipText,timer===v&&{color:C.dark}]}>{v===0?'Off':v+' s'}</Text></Pressable>)}</View>
  <View style={s.shutterRow}><Pressable accessibilityRole="button" accessibilityLabel="Demo shutter" disabled={!demo||!sample||remaining!==null} onPress={captureDemo} style={[s.shutterOuter,(!demo||!sample||remaining!==null)&&{opacity:.35}]}><View style={s.shutter}/></Pressable><Text style={s.small}>{demo?'Demo shutter':'Camera shutter disabled'}</Text></View>
  {remaining!==null&&<Pressable accessibilityRole="button" onPress={cancel} style={s.secondary}><Text style={s.label}>Cancel timer</Text></Pressable>}
  {!demo?<Pressable accessibilityRole="button" onPress={()=>setDemo(true)} style={s.primary}><Text style={s.primaryText}>Try offline demo</Text></Pressable>:<><Pressable accessibilityRole="button" disabled={remaining!==null} onPress={()=>void pick()} style={s.secondary}><Text style={s.label}>Choose demo image from Files</Text></Pressable>{captured&&sample&&shutterTime&&<Pressable accessibilityRole="button" onPress={()=>onEdit(sample,shutterTime)} style={s.primary}><Text style={s.primaryText}>Open in Print Studio</Text></Pressable>}<Pressable accessibilityRole="button" onPress={()=>{cancel();setDemo(false);setCaptured(false);setSample(null);setMessage('');}} style={s.secondary}><Text style={s.label}>Exit demo</Text></Pressable></>}
  {!!message&&<Text accessibilityLiveRegion="polite" style={s.small}>{message}</Text>}
  <View style={s.info}><Text style={s.label}>Protocol research</Text><Text style={s.small}>Official APK 5.9.0 bytecode confirms the remote command IDs and payload formats. Live transport, startup handshake, response timing and real camera behavior still require HCI captures. These bytes are shown for offline analysis only.</Text><Text selectable style={s.mono}>Start: {hex(remoteRequest.start())}{'\n'}Settings: {hex(remoteRequest.settings(flash,timer))}{'\n'}Shutter: {hex(remoteRequest.shutter())}{'\n'}Stop: {hex(remoteRequest.stop())}</Text></View>

  </RememberedScroll>
 </View>;

}
const s=StyleSheet.create({content:{width:'100%',maxWidth:900,alignSelf:'center',padding:22,paddingBottom:96,gap:14,backgroundColor:C.dark},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},round:{width:48,height:48,borderRadius:24,backgroundColor:C.darkElevated,alignItems:'center',justifyContent:'center'},headerText:{fontSize:17,fontWeight:'700',color:C.white},title:{fontSize:37,lineHeight:42,fontWeight:'800',color:C.white},status:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:C.darkElevated,borderRadius:22,padding:14},label:{fontSize:14,fontWeight:'700',color:C.white},small:{fontSize:12,lineHeight:18,color:'#C5C5C5'},link:{fontSize:13,fontWeight:'700',color:C.neon},finder:{aspectRatio:4/3,borderRadius:28,backgroundColor:'#111',overflow:'hidden',justifyContent:'center',alignItems:'center'},placeholder:{alignItems:'center',gap:7,padding:16},badge:{position:'absolute',top:12,left:12,backgroundColor:'#111',borderRadius:18,paddingHorizontal:10,paddingVertical:7},badgeText:{fontSize:10,fontWeight:'700',color:C.neon},count:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(0,0,0,0.38)'},chips:{flexDirection:'row',gap:7},chip:{minHeight:48,flex:1,borderRadius:22,backgroundColor:C.darkElevated,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},selected:{backgroundColor:C.neon},chipText:{color:C.white,fontWeight:'700'},shutterRow:{alignItems:'center',gap:8,padding:8},shutterOuter:{width:78,height:78,borderRadius:39,borderWidth:3,borderColor:C.white,padding:5},shutter:{flex:1,borderRadius:40,backgroundColor:C.neon},primary:{minHeight:52,borderRadius:28,backgroundColor:C.neon,alignItems:'center',justifyContent:'center',padding:12},primaryText:{fontSize:15,fontWeight:'800',color:C.dark},secondary:{minHeight:48,borderRadius:24,backgroundColor:C.darkElevated,alignItems:'center',justifyContent:'center',padding:12},info:{padding:15,borderRadius:20,backgroundColor:C.darkElevated,gap:8},mono:{fontSize:12,lineHeight:18,color:C.neon}});
