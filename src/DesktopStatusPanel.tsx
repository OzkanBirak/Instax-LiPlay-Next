import React,{useState} from 'react';
import {Platform,View} from 'react-native';
import {Pressable,Text,TextInput} from './ui';
import {useGalleryPalette} from './gallery/palette';
import type {LiPlayStatus} from './protocol/liplayStatusSession';

type DesktopBridge={readStatus:(address:string,channel:number)=>Promise<LiPlayStatus>};
const bridge=():DesktopBridge|undefined=>Platform.OS==='web'&&typeof window!=='undefined'?
 (window as Window&{liplayDesktop?:DesktopBridge}).liplayDesktop:undefined;
export const hasDesktopStatus=()=>!!bridge();
export default function DesktopStatusPanel(){
 const colors=useGalleryPalette(),[address,setAddress]=useState(''),[channel,setChannel]=useState('');
 const [busy,setBusy]=useState(false),[result,setResult]=useState<LiPlayStatus|null>(null),[error,setError]=useState('');
 if(!bridge())return null;
 const valid=/^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(address.trim())&&/^\d{1,2}$/.test(channel)&&Number(channel)>=1&&Number(channel)<=30;
 const read=async()=>{
  if(busy||!valid)return;
  setBusy(true);setResult(null);setError('');
  try{setResult(await bridge()!.readStatus(address.trim(),Number(channel)));}
  catch(e){setError(String(e));}finally{setBusy(false);}
 };
 const field={borderWidth:1,borderColor:colors.outline,borderRadius:12,padding:12,color:colors.text,minHeight:48};
 return <View style={{marginTop:16,padding:16,gap:8,borderRadius:20,backgroundColor:colors.surface}}>
   <Text style={{fontSize:18,fontWeight:'700',color:colors.text}}>Nobara camera status</Text>
   <Text style={{color:colors.muted,lineHeight:20}}>Pair using Linux Bluetooth settings. Enter the camera address and RFCOMM server channel verified with SDP; each read opens and closes its own socket. Nothing is saved.</Text>
   <Text style={{color:colors.text}}>Camera address</Text>
   <TextInput accessibilityLabel="Camera address" editable={!busy} placeholder="00:00:00:00:00:00" placeholderTextColor={colors.muted} autoCapitalize="characters" autoCorrect={false} maxLength={17} value={address} onChangeText={v=>{setAddress(v);setResult(null);setError('');}} style={field}/>
   <Text style={{color:colors.text}}>SDP server channel</Text>
   <TextInput accessibilityLabel="SDP server channel" editable={!busy} placeholder="1–30" placeholderTextColor={colors.muted} keyboardType="number-pad" maxLength={2} value={channel} onChangeText={v=>{setChannel(v);setResult(null);setError('');}} style={field}/>
   <Pressable accessibilityRole="button" accessibilityState={{disabled:busy||!valid}} disabled={busy||!valid} onPress={()=>void read()} style={{minHeight:48,justifyContent:'center',alignItems:'center',borderRadius:24,padding:12,backgroundColor:colors.primary,opacity:(busy||!valid)?0.5:1}}>
    <Text style={{fontWeight:'700',color:colors.onPrimary}}>{busy?'Reading camera…':'Read camera status'}</Text>
   </Pressable>
   {!!error&&<Text accessibilityLiveRegion="polite" style={{color:colors.text}}>{error}</Text>}
   {result&&<View accessibilityLiveRegion="polite" style={{gap:6}}>
    <Text style={{fontWeight:'700',color:colors.text}}>{result.manufacturer} {result.model} · firmware {result.firmware}</Text>
    <Text style={{color:colors.text}}>Reported image size: {result.imageWidth} × {result.imageHeight}</Text>
    <Text style={{color:colors.text}}>Reported image limit: {result.reportedImageLimit} bytes</Text>
    <Text style={{color:colors.text}}>Possible film remaining: {result.filmRemainingCandidate} (verify on camera)</Text>
    <Text style={{color:colors.text}}>Battery codes: {result.batteryStateCode} / {result.batteryLevelCode} (not a percentage)</Text>
    <Text style={{color:colors.muted}}>Printer flags: 0x{result.printerFlags.toString(16).padStart(2,'0')}. Socket closed after read.</Text>
   </View>}
 </View>;
}
