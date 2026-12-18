import React,{useEffect,useState} from 'react';
import {View,Platform} from 'react-native';
import * as Location from 'expo-location';
import {Pressable,Text,TextInput} from '../ui';
import {useAppTheme} from '../AppTheme';
import {originalBytes} from './files';
import {deviceOriginal} from './device';
import {readPhotoMetadata,combineMetadata,validCoordinates,type PhotoMetadata,type Coordinates} from './metadata';
import {deviceCopyMessage,type GalleryPhoto} from './model';

export default function PhotoDetails({photo,busy,onTag,onRetry,onImport}:{photo:GalleryPhoto;busy:boolean;onTag?:(coordinates:Coordinates|null)=>void;onRetry?:()=>void;onImport?:()=>void}){
 const p=useAppTheme().palette;
 const [metadata,setMetadata]=useState<PhotoMetadata|null>(photo.local?.metadata??null);
 const [reading,setReading]=useState(photo.local?.metadata?.version!==2),[locating,setLocating]=useState(false),[editing,setEditing]=useState(false),[message,setMessage]=useState('');
 const [lat,setLat]=useState(''),[lon,setLon]=useState('');
 useEffect(()=>{
  let live=true;
  if(photo.local?.metadata?.version===2&&!photo.local.metadata.unreadable){setMetadata(photo.local.metadata);setReading(false);return;}
  const read=async()=>{try{
   const input=photo.local?{uri:photo.local.uri,name:photo.name,size:photo.local.photo.size}:photo.device?await deviceOriginal(photo.device):null;
   if(!input)throw Error('Original unavailable.');
   const m=combineMetadata(readPhotoMetadata(await originalBytes(input)),'metadata' in input?input.metadata:photo.local?.metadata);if(live)setMetadata(m);
  }catch{if(live){try{const input=photo.device?await deviceOriginal(photo.device):null;setMetadata(input?.metadata??photo.local?.metadata??{exifPresent:false,unreadable:true});}catch{setMetadata(photo.local?.metadata??{exifPresent:false,unreadable:true});}}}finally{if(live)setReading(false);}};
  void read();return ()=>{live=false;};
 },[photo.id,photo.local?.metadata]);
 const location=photo.local?.location;
 const coordinates=lat.trim()&&lon.trim()?{latitude:Number(lat),longitude:Number(lon)}:null;
 const button=(label:string,press:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={press} style={{minHeight:44,justifyContent:'center',alignItems:'center',borderRadius:24,paddingHorizontal:12,backgroundColor:p.container,opacity:disabled?.45:1}}><Text style={{color:p.onContainer,fontWeight:'700'}}>{label}</Text></Pressable>;
 const label=(title:string,value:string)=><View key={title} style={{flexDirection:'row',gap:10,justifyContent:'space-between'}}><Text style={{color:p.muted,flex:1}}>{title}</Text><Text style={{color:p.text,flex:1,textAlign:'right'}}>{value}</Text></View>;
 const inherited=photo.local?.sourceMetadata;
 const value=(key:keyof PhotoMetadata)=>typeof metadata?.[key]==='string'?String(metadata[key]):typeof inherited?.[key]==='string'?String(inherited[key])+' (source photo)':'Not recorded';
 const shot=photo.local?.sources.includes('remote-postview');
 const camera=[metadata?.make,metadata?.model].filter(Boolean).join(' ')||[inherited?.make,inherited?.model].filter(Boolean).join(' ');
 const currentLocation=async()=>{
  setLocating(true);setMessage('');
  let timeout:ReturnType<typeof setTimeout>|undefined;
  try{
   if(Platform.OS==='web')throw Error('Enter coordinates manually in the browser.');
   const permission=await Location.requestForegroundPermissionsAsync();if(!permission.granted)throw Error('Location permission denied. You can enter coordinates manually.');
   const result=await Promise.race([Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('Location request timed out.')),15000);})]);
   setLat(String(result.coords.latitude));setLon(String(result.coords.longitude));setMessage('Review the coordinates before applying the tag.');
  }catch(e){setMessage(String(e));}finally{if(timeout)clearTimeout(timeout);setLocating(false);}
 };
 return <View style={{gap:9,backgroundColor:p.surfaceHigh,padding:14,borderRadius:22}}>
  <Text style={{fontSize:18,fontWeight:'700',color:p.text}}>Photo details</Text>
  {reading?<Text style={{color:p.muted}}>Checking original metadata…</Text>:<>
   {label('EXIF',metadata?.unreadable?'Unavailable or unreadable':metadata?.exifPresent?'Present in stored file':inherited?.exifPresent?'Not embedded; source details retained':'Not present')}
   {label('File',photo.name)}{label('Dimensions',photo.local?.width&&photo.local?.height?photo.local.width+' × '+photo.local.height:photo.device?photo.device.width+' × '+photo.device.height:'Not recorded')}{label('Camera',camera?(camera+(metadata?.make||metadata?.model?'':' (source photo)')):shot?'FUJIFILM Instax mini LiPlay (remote capture)':'Not recorded')}
   {photo.local?.sources.includes('hm1-printed-transfer')&&label('Transfer source','Instax mini LiPlay (not necessarily capture camera)')}
   {label('ISO',value('iso'))}{label('Exposure',value('exposure'))}{label('Aperture',value('aperture'))}{label('Focal length',value('focalLength'))}{label('Exposure compensation',value('exposureBias'))}{label('Flash',value('flash'))}{label('White balance',value('whiteBalance'))}{label('Capture time',value('captureTime'))}
   {metadata?.gps&&label('Original GPS',metadata.gps.latitude.toFixed(5)+', '+metadata.gps.longitude.toFixed(5))}
   {!metadata?.gps&&inherited?.gps&&label('Source photo GPS',inherited.gps.latitude.toFixed(5)+', '+inherited.gps.longitude.toFixed(5))}
   {location&&label(location.source==='transfer'?'Phone location at transfer':'Your location tag',location.latitude.toFixed(5)+', '+location.longitude.toFixed(5))}
   {photo.local&&<Text style={{color:p.muted,fontSize:12}}>{deviceCopyMessage(photo.local)}</Text>}
   {onRetry&&button('Save copy to device',onRetry,busy)}
   {onTag&&!editing&&button(location?'Edit geolocation tag':'Add geolocation tag',()=>{setLat(location?String(location.latitude):'');setLon(location?String(location.longitude):'');setEditing(true);},busy)}
   {!onTag&&onImport&&button('Import to Gallery to tag location',onImport,busy)}
   {editing&&onTag&&<>
    <Text style={{color:p.muted,fontSize:12}}>Optional personal tag; does not claim where the original photo was taken. Stored locally in Gallery, not written into the original file.</Text>
    {Platform.OS!=='web'&&button(locating?'Getting location…':'Use current location',()=>void currentLocation(),locating||busy)}
    <TextInput accessibilityLabel="Latitude" placeholder="Latitude" value={lat} onChangeText={setLat} keyboardType="numbers-and-punctuation" style={{backgroundColor:p.surface,color:p.text,padding:10,borderRadius:12}}/>
    <TextInput accessibilityLabel="Longitude" placeholder="Longitude" value={lon} onChangeText={setLon} keyboardType="numbers-and-punctuation" style={{backgroundColor:p.surface,color:p.text,padding:10,borderRadius:12}}/>
    {!!message&&<Text style={{color:p.muted}}>{message}</Text>}
    {button('Apply geolocation tag',()=>{if(validCoordinates(coordinates)){onTag(coordinates);setEditing(false);}},busy||locating||!validCoordinates(coordinates))}
    {location&&button('Remove location tag',()=>{onTag(null);setEditing(false);},busy||locating)}
    {button('Cancel',()=>setEditing(false),locating||busy)}
   </>}
  </>}
 </View>;
}
