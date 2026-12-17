import {useAppTheme,type ThemePalette} from './AppTheme';
import React,{useState} from 'react';
import {View,Platform,Linking} from 'react-native';
import {Text,Pressable} from './ui';
import {canProbeBle,probeBleService} from './bleResearch';
export default function BleResearchPanel(){
 const p=useAppTheme().palette;
 const [busy,setBusy]=useState(false),[result,setResult]=useState('');
 return <View style={{backgroundColor:p.background,padding:14,borderRadius:16,gap:8,marginVertical:8}}>
  <Text style={{fontWeight:'700',color:p.text}}>BLE connection research</Text>
  <Text style={{fontSize:12,color:p.text}}>Community evidence supports an IOS-labelled GATT endpoint. This probe only discovers the service and characteristic properties; it never sends an Instax command or prints.</Text>
  {Platform.OS==='web'&&canProbeBle()?<Pressable disabled={busy} accessibilityRole="button" onPress={()=>{setBusy(true);setResult('');void probeBleService().then(r=>setResult(JSON.stringify(r,null,2))).catch(e=>setResult(String(e))).finally(()=>setBusy(false));}} style={{backgroundColor:p.container,padding:12,borderRadius:22}}><Text style={{color:p.text,fontWeight:'700'}}>{busy?'Checking BLE service...':'Probe BLE service (no print)'}</Text></Pressable>:<Text style={{fontSize:12,color:p.text}}>Use a regular browser with Web Bluetooth enabled, not Electron or the native app, to run this probe.</Text>}
  {!!result&&<Text selectable style={{fontSize:12,color:p.text}}>{result}</Text>}
  <Text accessibilityRole="link" style={{textDecorationLine:'underline',color:p.text}} onPress={()=>void Linking.openURL('https://github.com/splch/instax-print').catch(()=>{})}>Research reference: splch / instax-print</Text>
 </View>;
}
