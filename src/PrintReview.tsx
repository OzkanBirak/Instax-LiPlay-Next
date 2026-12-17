import {deviceCopyMessage,type GalleryItem} from './gallery/model';
import {useAppTheme,type ThemePalette} from './AppTheme';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Image,Modal,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import {Pressable,Text} from './ui';
import {Ionicons} from '@expo/vector-icons';
import {C,type DeviceProfile,type PrintLayout} from './theme';
import {previewDataUri} from './protocol/hm1Preview';
import type {PrintOptions,PrintProgress,PrintResult} from './protocol/hm1Print';

type Props={layout?:PrintLayout;jpeg:Uint8Array;device:DeviceProfile;connected:boolean;onPrint:(device:DeviceProfile,jpeg:Uint8Array,options:PrintOptions)=>Promise<PrintResult>;onSave:(result:PrintResult)=>Promise<GalleryItem>;onClose:()=>void};
export default function PrintReview({layout='full-bleed',jpeg,device,connected,onPrint,onSave,onClose}:Props){
 const {palette:p,reducedMotion}=useAppTheme();
 const s=React.useMemo(()=>makeS(p),[p]);
 const [progress,setProgress]=useState<PrintProgress|null>(null),[result,setResult]=useState<PrintResult|null>(null);
 const [saveMessage,setSaveMessage]=useState('');
 const [error,setError]=useState(''),[cancelled,setCancelled]=useState(false),[saved,setSaved]=useState(false),[saving,setSaving]=useState(false);
 const started=useRef(false),active=useRef(false),controller=useRef<AbortController|null>(null),committed=useRef(false),saveLock=useRef(false);
 const uri=useMemo(()=>previewDataUri(jpeg),[jpeg]);
 const {height,width}=useWindowDimensions();
 const photoWidth=Math.min(320,width-64,Math.max(120,height*.42*3/4));
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{if(state!=='active'&&!committed.current)controller.current?.abort();});
  return()=>{sub.remove();if(!committed.current)controller.current?.abort();};
 },[]);
 const initiate=async()=>{
  if(started.current||!connected||AppState.currentState!=='active')return;
  started.current=true;active.current=true;
  const abort=new AbortController();controller.current=abort;setProgress({stage:'checking'});
  try{setResult(await onPrint(device,jpeg,{signal:abort.signal,onProgress:p=>{if(p.stage==='committing')committed.current=true;setProgress(p);}}));}
  catch(e){setError(String(e));}
  finally{active.current=false;setProgress(null);}
 };
 const cancel=()=>{if(active.current&&!committed.current){controller.current?.abort();setCancelled(true);}};
 const close=()=>{if(!active.current&&!saveLock.current)onClose();};
 const save=async()=>{if(!result||saveLock.current||saved)return;saveLock.current=true;setSaving(true);try{const item=await onSave(result);setSaveMessage(deviceCopyMessage(item));setSaved(true);}catch(e){setError('Printed copy could not be saved: '+String(e));}finally{saveLock.current=false;setSaving(false);}};
 const busy=progress!==null;
 const label=progress?.stage==='checking'?'Checking camera and film…':progress?.stage==='uploading'?'Uploading image · '+progress.sent+' / '+progress.total:progress?.stage==='committing'?'Sending single print request…':progress?.stage==='printing'?'Waiting for film count confirmation…':'';
 return <Modal visible animationType={reducedMotion?"none":"fade"} transparent onRequestClose={close}>
  <View style={s.overlay}><View style={s.panel}>
   <ScrollView contentContainerStyle={s.content}>
    <Text style={s.title}>Print one photo</Text>
    <Text style={s.muted}>{device.name} · HM1 3.09 trial</Text>
    <Image accessibilityLabel="Exact JPEG prepared for printing" source={{uri}} resizeMode="contain" style={{width:photoWidth,height:photoWidth*4/3,alignSelf:'center',backgroundColor:p.surface}}/>
    <Text style={s.muted}>600 × 800 JPEG · {Math.ceil(jpeg.length/1024)} KiB · {layout==='full-bleed'?'Full bleed':'Digital frame'}</Text>
    {!started.current&&!busy&&<Text style={s.warning}>This consumes one film sheet. Check that the camera is ready, loaded and has no previous pending print. Keep the app open.</Text>}
    {busy&&<View accessibilityLiveRegion="polite" style={{gap:8}}>
     <Text style={s.white}>{cancelled?'Cancelling before print…':label}</Text>
     {progress?.stage==='uploading'&&<View style={s.track}><View style={[s.fill,{width:`${100*progress.sent/progress.total}%` as `${number}%`}]}/></View>}
     {committed.current&&<Text style={s.muted}>The print command cannot be undone. Do not disconnect or retry.</Text>}
    </View>}
    {result&&<View style={s.status}><Ionicons name="checkmark-circle-outline" size={28} color={p.primary}/><Text style={[s.white,{flex:1}]}>Camera reports {result.filmBefore} → {result.filmAfter} sheets. Check the ejected photo.</Text></View>}
    {!!error&&<Text style={s.warning}>{error}</Text>}
    {!busy&&!result&&!error&&<Pressable accessibilityRole="button" disabled={!connected||started.current} onPress={()=>void initiate()} style={[s.primary,(!connected||started.current)&&{opacity:.45}]}><Text style={s.primaryText}>{connected?'Confirm and print 1 sheet':'Reconnect camera first'}</Text></Pressable>}
    {busy&&!committed.current&&<Pressable accessibilityRole="button" disabled={cancelled} onPress={cancel} style={s.secondary}><Text style={s.white}>Cancel before print</Text></Pressable>}
    {result&&!saved&&<Pressable accessibilityRole="button" disabled={saving} onPress={()=>void save()} style={s.primary}><Text style={s.primaryText}>{saving?'Saving…':'Photo ejected correctly — save printed copy'}</Text></Pressable>}
    {saved&&<Text style={s.white}>{saveMessage}</Text>}
    {!busy&&<Pressable accessibilityRole="button" disabled={saving} onPress={close} style={s.secondary}><Text style={s.white}>{started.current?'Close':'Cancel'}</Text></Pressable>}
   </ScrollView>
  </View></View>
 </Modal>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({
 overlay:{flex:1,backgroundColor:'rgba(0,0,0,.75)',alignItems:'center',justifyContent:'center',padding:16},
 panel:{width:'100%',maxWidth:480,maxHeight:'94%',backgroundColor:p.surface,borderRadius:28,overflow:'hidden'},
 content:{padding:20,gap:14},title:{color:p.text,fontSize:24,fontWeight:'700'},muted:{color:p.muted,fontSize:13,lineHeight:20},
 warning:{color:p.primary,fontSize:14,lineHeight:21},white:{color:p.text,fontSize:14,lineHeight:21,fontWeight:'600',textAlign:'center'},
 primary:{backgroundColor:p.primary,padding:15,minHeight:48,borderRadius:24,alignItems:'center',justifyContent:'center'},primaryText:{color:p.onPrimary,fontWeight:'700',textAlign:'center'},
 secondary:{backgroundColor:p.surface,padding:15,minHeight:48,borderRadius:24,alignItems:'center'},status:{flexDirection:'row',gap:10,alignItems:'center'},
 track:{height:8,borderRadius:5,backgroundColor:p.surfaceHigh,overflow:'hidden'},fill:{height:8,borderRadius:5,backgroundColor:p.container}
});
