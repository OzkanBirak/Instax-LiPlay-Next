import React,{useEffect,useState} from 'react';
import {ActivityIndicator,AppState,Pressable,Text,View} from 'react-native';
import {Image} from 'expo-image';
import {Ionicons} from '@expo/vector-icons';
import {useAudioPlayer,useAudioPlayerStatus} from 'expo-audio';
import Slider from '@react-native-community/slider';
import {galleryFileUri} from './galleryStorage';
import {exportGalleryFile} from './galleryFiles';
import type {GalleryPalette} from './galleryTheme';
import type {GalleryFile,GalleryStatus} from './galleryModel';
import {STATUS_LABEL} from './galleryModel';

export const STATUS_ICON:Record<GalleryStatus,React.ComponentProps<typeof Ionicons>['name']>={printed:'print-outline',sound:'pulse-outline',transferred:'swap-horizontal-outline',edited:'create-outline'};
export function StatusIndicators({statuses,palette,labels=false}:{statuses:GalleryStatus[];palette:GalleryPalette;labels?:boolean}){
  if(!statuses.length)return null;
  return <View accessibilityLabel={statuses.map(s=>STATUS_LABEL[s]).join(', ')} style={{flexDirection:'row',flexWrap:'wrap',gap:4,justifyContent:labels?'flex-start':'flex-end'}}>
    {statuses.map(s=><View key={s} style={{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:labels?10:6,paddingVertical:labels?7:5,borderRadius:labels?16:12,backgroundColor:labels?palette.container:'rgba(22,25,22,0.78)'}}><Ionicons name={STATUS_ICON[s]} size={labels?17:14} color={labels?palette.onContainer:'#FFFFFF'}/>{labels&&<Text style={{color:palette.onContainer,fontWeight:'600',fontSize:12}}>{STATUS_LABEL[s]}</Text>}</View>)}
  </View>;
}
export function useMediaUri(fileKey?:string,directUri?:string){
  const [result,setResult]=useState<{key?:string;uri?:string;error?:string}>({});
  useEffect(()=>{let active=true;if(fileKey)void galleryFileUri(fileKey).then(uri=>{if(active)setResult({key:fileKey,uri});},e=>{if(active)setResult({key:fileKey,error:String(e)});});return()=>{active=false;};},[fileKey]);
  return directUri?{uri:directUri,error:undefined}:result.key===fileKey?result:{};
}
export const GalleryThumbnail=React.memo(function GalleryThumbnail({fileKey,directUri,identity,palette}:{fileKey?:string;directUri?:string;identity:string;palette:GalleryPalette}){
  const {uri,error}=useMediaUri(fileKey,directUri);
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[identity,uri]);
  return <View style={{flex:1,backgroundColor:palette.surfaceHigh,alignItems:'center',justifyContent:'center'}}>
    {error||failed?<Ionicons name="image-outline" size={28} color={palette.muted}/>:uri?<Image source={{uri}} recyclingKey={identity} cachePolicy="memory-disk" contentFit="cover" transition={120} style={{width:'100%',height:'100%'}} onError={()=>setFailed(true)}/>:<ActivityIndicator color={palette.muted}/>}
  </View>;
});
function clock(seconds:number){const n=Number.isFinite(seconds)?Math.max(0,Math.floor(seconds)):0;return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
export function SoundPlayer({audio,palette,onError}:{audio:GalleryFile[];palette:GalleryPalette;onError:(error:string)=>void}){
  const [index,setIndex]=useState(0),selected=audio[Math.min(index,audio.length-1)];
  const {uri,error}=useMediaUri(selected?.key);
  const player=useAudioPlayer(uri||null,{updateInterval:250});
  const status=useAudioPlayerStatus(player);
  const [seeking,setSeeking]=useState<number|null>(null),[loadTimedOut,setLoadTimedOut]=useState(false);
  useEffect(()=>{setLoadTimedOut(false);if(!uri||status.isLoaded)return;const timer=setTimeout(()=>setLoadTimedOut(true),10000);return()=>clearTimeout(timer);},[uri,status.isLoaded]);
  useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state!=='active')try{player.pause();}catch{}});return()=>sub.remove();},[player]);
  useEffect(()=>{setSeeking(null);},[selected?.key]);
  const play=async()=>{try{if(status.playing){player.pause();return;}if(status.didJustFinish||status.currentTime>=status.duration&&status.duration>0)await player.seekTo(0);player.play();}catch(e){onError('Audio playback: '+String(e));}};
  const seek=(value:number)=>{setSeeking(null);void player.seekTo(value).catch(e=>onError('Audio seek: '+String(e)));};
  if(!selected)return null;
  return <View style={{padding:12,borderRadius:24,backgroundColor:palette.surfaceHigh,gap:8}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
      <Pressable disabled={!uri||!status.isLoaded} accessibilityRole="button" accessibilityLabel={status.playing?'Pause recording':'Play recording'} onPress={()=>void play()} style={{width:52,height:52,borderRadius:20,backgroundColor:palette.container,alignItems:'center',justifyContent:'center',opacity:status.isLoaded?1:.6}}>
        <Ionicons name={status.playing?'pause':'play'} color={palette.onContainer} size={25}/>
      </Pressable>
      <View style={{flex:1,gap:3}}><Text style={{fontWeight:'700',fontSize:15,color:palette.onSurface}}>Recorded sound{audio.length>1?' · '+(index+1)+'/'+audio.length:''}</Text><Text numberOfLines={1} style={{color:palette.muted,fontSize:12}}>{selected.name}</Text></View>
      {audio.length>1&&<Pressable accessibilityRole="button" accessibilityLabel="Next recording" onPress={()=>{try{player.pause();}catch{}setIndex(i=>(i+1)%audio.length);}} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Ionicons name="play-skip-forward-outline" size={21} color={palette.onSurface}/></Pressable>}
      <Pressable accessibilityRole="button" disabled={!uri} accessibilityLabel="Save original audio" onPress={()=>{if(uri)void exportGalleryFile(uri,selected.name,selected.mime).catch(e=>onError(String(e)));}} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Ionicons name="download-outline" size={24} color={palette.onSurface}/></Pressable>
    </View>
    {error?<Text style={{color:palette.onSurface}}>Audio file unavailable. {error}</Text>:(status.playbackState==='error'||loadTimedOut)?<Text style={{color:palette.onSurface}}>This audio format cannot be played on this device. You can still save the original.</Text>:!status.isLoaded?<Text style={{color:palette.muted}}>Loading audio…</Text>:<>
      <Slider accessibilityLabel="Recording playback position" minimumValue={0} maximumValue={Math.max(.01,status.duration||0)} value={seeking??Math.min(status.currentTime||0,status.duration||0)} onValueChange={setSeeking} onSlidingComplete={seek} minimumTrackTintColor={palette.primary as string} maximumTrackTintColor={palette.outline as string} thumbTintColor={palette.primary as string}/>
      <View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={{color:palette.muted,fontVariant:['tabular-nums']}}>{clock(seeking??status.currentTime)}</Text><Text style={{color:palette.muted,fontVariant:['tabular-nums']}}>{clock(status.duration)}</Text></View>
    </>}
  </View>;
}
