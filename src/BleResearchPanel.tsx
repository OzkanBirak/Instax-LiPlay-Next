import React,{useState} from 'react';
import {View,Text,Pressable,Platform,Linking} from 'react-native';
import {canProbeBle,probeBleService} from './bleResearch';
import {C} from './theme';
export default function BleResearchPanel(){
 const [busy,setBusy]=useState(false),[result,setResult]=useState('');
 return <View style={{backgroundColor:C.canvas,padding:14,borderRadius:16,gap:8,marginVertical:8}}>
  <Text style={{fontWeight:'700',color:C.ink}}>BLE connection research</Text>
  <Text style={{fontSize:12,color:C.ink}}>Community evidence supports an IOS-labelled GATT endpoint. This probe only discovers the service and characteristic properties; it never sends an Instax command or prints.</Text>
  {Platform.OS==='web'&&canProbeBle()?<Pressable disabled={busy} accessibilityRole="button" onPress={()=>{setBusy(true);setResult('');void probeBleService().then(r=>setResult(JSON.stringify(r,null,2))).catch(e=>setResult(String(e))).finally(()=>setBusy(false));}} style={{backgroundColor:C.neon,padding:12,borderRadius:22}}><Text style={{color:C.ink,fontWeight:'700'}}>{busy?'Checking BLE service...':'Probe BLE service (no print)'}</Text></Pressable>:<Text style={{fontSize:12,color:C.ink}}>Use a regular browser with Web Bluetooth enabled, not Electron or the native app, to run this probe.</Text>}
  {!!result&&<Text selectable style={{fontSize:12,color:C.ink}}>{result}</Text>}
  <Text accessibilityRole="link" style={{textDecorationLine:'underline',color:C.ink}} onPress={()=>void Linking.openURL('https://github.com/splch/instax-print').catch(()=>{})}>Research reference: splch / instax-print</Text>
 </View>;
}
