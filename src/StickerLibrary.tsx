import {useAppTheme,type ThemePalette} from './AppTheme';
import React,{useEffect,useRef,useState} from 'react';
import {Image,Linking,Modal,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import {Pressable,Text} from './ui';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SOURCES, LIBRARY_KEY, MAX_BATCH, MAX_LIBRARY, cleanStickerName, type LibrarySticker, type StickerSource, type StickerInput } from './stickerModel';
import {importGalleryPhoto} from './gallery/store';
import { storeSticker, deleteStoredSticker } from './stickerStorage';
import type { IncomingStickers } from './incomingStickers';
import { KeyboardStickerReceiver, type KeyboardFrame } from './keyboardStickerReceiver';

const guides:Record<StickerSource,{text:string;url?:string}>={
  Telegram:{text:'On Telegram Desktop, right-click an accessible static sticker and choose Save File As when available. Select the saved WebP or PNG here. TGS and WebM are animated; export a still PNG first. Pack links do not give this app access to your chats.',url:'https://core.telegram.org/stickers'},
  WhatsApp:{text:'In Android My Files, look for Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Stickers. Select your own WebP files, or copy them to Downloads if the folder is not visible. WhatsApp Business and older versions may use different paths. Animated WebP needs a still PNG export.',url:'https://github.com/WhatsApp/stickers'},
  Samsung:{text:'In Samsung Gallery, touch and hold an object using Image Clipper. Choose Save as image or Share if available, then import the saved image or send it to Instax LiPlay Next. Use Import from Samsung Keyboard for installed Galaxy Store packs when the keyboard sends image content. A PNG with transparency gives the best result.',url:'https://www.samsung.com/us/support/answer/ANS10003677/'},
  Files:{text:'Select one or more PNG, WebP or JPEG files from the system picker. Static stickers keep their existing transparency; JPEG backgrounds are not removed.'},
  Shared:{text:'Review the images received through the Android share menu. Choose the original source if known, then confirm import. No image is saved until you approve it.'}
};
type Props={visible:boolean;ready:boolean;library:LibrarySticker[];onChange:(items:LibrarySticker[])=>void;onClose:()=>void;onAdd:(item:LibrarySticker)=>void;inUse:(id:string)=>boolean;incoming:IncomingStickers;onGalleryImported:()=>void};
export default function StickerLibrary({visible,ready,library,onChange,onClose,onAdd,inUse,incoming,onGalleryImported}:Props){
 const {palette:p,reducedMotion}=useAppTheme();
 const s=React.useMemo(()=>makeS(p),[p]);
  const [source,setSource]=useState<StickerSource>('Files'),[filter,setFilter]=useState<StickerSource|'All'>('All');
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[deleting,setDeleting]=useState<string|null>(null);
  const [keyboardOpen,setKeyboardOpen]=useState(false),[keyboardFrames,setKeyboardFrames]=useState<KeyboardFrame[]>([]),[frameIndex,setFrameIndex]=useState(0),[receiverKey,setReceiverKey]=useState(0);
  const lock=useRef(false),current=useRef(library);current.current=library;
  const incomingKey=incoming.pending?incoming.files.map(f=>f.uri).join('|')||'no-image':'';
  const {width,height}=useWindowDimensions();
  useEffect(()=>{if(incoming.pending){setSource('Shared');setStatus('Review shared images before importing.');}},[incomingKey]);
  useEffect(()=>{if(!visible||incoming.pending){setKeyboardOpen(false);setKeyboardFrames([]);setFrameIndex(0);}},[visible,incoming.pending]);
  function resetKeyboard(){setKeyboardFrames([]);setFrameIndex(0);setReceiverKey(v=>v+1);}
  async function persist(items:LibrarySticker[]){
    const raw=JSON.stringify(items);
    if(Platform.OS==='web'&&raw.length>3000000)throw Error('Browser sticker storage is full. Remove unused items before importing.');
    await AsyncStorage.setItem(LIBRARY_KEY,raw);current.current=items;onChange(items);
  }
  async function run(task:()=>Promise<void>){
    if(lock.current||!ready)return;
    lock.current=true;setBusy(true);setStatus('');
    try{await task();}catch(e){setStatus(String(e));}finally{setBusy(false);lock.current=false;}
  }
  async function importFiles(inputs:StickerInput[],selected:StickerSource){
    if(!inputs.length){setStatus('No image files were supplied. Save or export a still image first.');return false;}
    if(inputs.length>MAX_BATCH)throw Error('Select no more than 12 images at a time.');
    let added=0,duplicates=0,failed=0,last='';
    for(const input of inputs){
      try{
        if(current.current.length>=MAX_LIBRARY)throw Error('Library limit reached (120 stickers).');
        const stored=await storeSticker(input);
        if(current.current.some(x=>x.id===stored.id)){duplicates++;continue;}
        const item:LibrarySticker={...stored,name:cleanStickerName(input.name),source:selected,createdAt:Date.now()};
        try{await persist([...current.current,item]);}catch(e){try{await deleteStoredSticker(item.id);}catch{}throw e;}
        added++;
      }catch(e){failed++;last=String(e);}
    }
    setFilter('All');setStatus(added+' imported, '+duplicates+' already saved, '+failed+' rejected.'+(last?' '+last:''));return failed===0;
  }
  async function importSharedGallery(printed:boolean){
    if(!incoming.files.length)throw Error('No shared image files were supplied.');
    if(incoming.files.length>MAX_BATCH)throw Error('Select no more than 12 images at a time.');
    let count=0;let last='';
    for(const file of incoming.files){try{await importGalleryPhoto(file,{source:printed?'camera-export':'device-import',kinds:printed?['printed','transferred']:[]});count++;}catch(e){last=String(e);}}
    if(count!==incoming.files.length){setStatus(count+' saved to Gallery. '+last+' You can retry safely or discard the remaining share.');return;}
    incoming.clear();onGalleryImported();
  }
  async function pickFiles(){
    const result=await DocumentPicker.getDocumentAsync({type:['image/png','image/webp','image/jpeg','image/webp.wasticker','application/octet-stream'],multiple:true,copyToCacheDirectory:true});
    if(!result.canceled)await importFiles(result.assets.map(a=>({uri:a.uri,name:a.name,size:a.size})),source);
  }
  async function pickGallery(){
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:true,selectionLimit:MAX_BATCH,quality:1});
    if(!result.canceled)await importFiles(result.assets.map(a=>({uri:a.uri,name:a.fileName||'Gallery sticker',size:a.fileSize})),source);
  }
  function close(){if(!busy&&!incoming.pending){setKeyboardOpen(false);setKeyboardFrames([]);onClose();}}
  return <Modal visible={visible} transparent animationType={reducedMotion?"none":"fade"} onRequestClose={close}>
    <View style={s.scrim}>
      <View accessibilityViewIsModal style={[s.sheet,{width:Math.min(width-20,540),maxHeight:height*.91}]}>
        <View style={s.top}><View style={{flex:1}}><Text style={s.title}>Sticker Library</Text><Text style={s.note}>Local images · {library.length} / {MAX_LIBRARY}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close" disabled={busy||incoming.pending} onPress={close} style={s.circle}><Ionicons name="close" size={24} color={p.text}/></Pressable></View>
        <ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:12,paddingBottom:8}} keyboardShouldPersistTaps="handled">
          <Text style={s.heading}>Import from</Text>
          <View style={s.wrap}>{SOURCES.map(v=><Pressable key={v} disabled={busy} accessibilityRole="button" accessibilityState={{selected:v===source}} onPress={()=>setSource(v)} style={[s.chip,source===v&&s.active]}><Text style={s.label}>{v}</Text></Pressable>)}</View>
          <View style={s.guide}><Text style={s.body}>{guides[source].text}</Text>{guides[source].url&&<Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(guides[source].url!).catch(()=>setStatus('Could not open the source guide.'))}><Text style={s.link}>Official format and sharing guide</Text></Pressable>}</View>
          {Platform.OS==='android'&&!incoming.pending&&<View style={s.guide}>
            <Pressable disabled={busy||!ready||!KeyboardStickerReceiver} accessibilityRole="button" onPress={()=>{setSource('Samsung');setKeyboardOpen(true);resetKeyboard();setStatus('');}} style={[s.primary,(!ready||busy||!KeyboardStickerReceiver)&&s.disabled]}><Ionicons name="happy-outline" size={20} color={p.text}/><Text style={s.label}>Import from Samsung Keyboard</Text></Pressable>
            <Text style={s.note}>{KeyboardStickerReceiver?'Select an installed Galaxy Store sticker using your active keyboard. Other image-capable keyboards may also work.':'Requires a native Android build with the keyboard receiver. Expo Go is not supported.'}</Text>
            {keyboardOpen&&KeyboardStickerReceiver&&<>
              <Text style={s.body}>Tap the field, open the keyboard sticker tab and choose a sticker. Only image content sent to this field is received.</Text>
              {/* Android PlatformColor is a resource map. Let Fabric style the wrapper
                  and pass only layout to the Expo view. Its EditText uses dark ink. */}
              <View style={{height:58,backgroundColor:p.dark?'#f5f5f5':p.surface,borderRadius:16,overflow:'hidden'}}>
                <KeyboardStickerReceiver key={receiverKey} accepting={!busy&&keyboardFrames.length===0} style={{flex:1}} onStickerReceived={e=>{const frames=e.nativeEvent.frames;if(!Array.isArray(frames)||!frames.length||frames.length>8){setStatus('No usable image frames received.');resetKeyboard();return;}setKeyboardFrames(frames);setFrameIndex(0);setStatus('Review the selected sticker before saving.');}} onStickerError={e=>setStatus(e.nativeEvent.message)}/>
              </View>
              {keyboardFrames.length>0&&<View style={{gap:8}}>
                <Text style={s.heading}>{keyboardFrames.length>1?'Choose a still frame':'Review sticker'}</Text>
                <Image source={{uri:keyboardFrames[frameIndex].uri}} resizeMode="contain" style={{height:144,backgroundColor:p.surface,borderRadius:18}} accessibilityLabel="Selected sticker preview"/>
                {keyboardFrames.length>1&&<View style={s.wrap}>{keyboardFrames.map((frame,i)=><Pressable key={i} disabled={busy} accessibilityRole="button" accessibilityLabel={'Select frame '+(i+1)} accessibilityState={{selected:frameIndex===i}} onPress={()=>setFrameIndex(i)} style={[s.chip,frameIndex===i&&s.active]}><Image source={{uri:frame.uri}} resizeMode="contain" style={{width:54,height:54}}/><Text style={s.note}>{frame.timeMs} ms</Text></Pressable>)}</View>}
                <Text style={s.note}>Source: {source}. Choose the source above if you used another keyboard. Only the selected image is saved.</Text>
                <Pressable disabled={busy||!ready} accessibilityRole="button" onPress={()=>void run(async()=>{if(await importFiles([keyboardFrames[frameIndex]],source))resetKeyboard();})} style={[s.primary,busy&&s.disabled]}><Text style={s.label}>Save selected sticker</Text></Pressable>
              </View>}
              <Pressable disabled={busy} accessibilityRole="button" onPress={()=>{setKeyboardOpen(false);setKeyboardFrames([]);setStatus('Keyboard selection discarded.');}} style={s.secondary}><Text style={s.label}>Cancel keyboard import</Text></Pressable>
            </>}
          </View>}
          {incoming.pending?<View style={s.guide}>
            <Text style={s.heading}>Incoming share · {incoming.files.length} files</Text>
            <Text style={s.note}>Only approved local image files will be imported. No links or chat data are downloaded.</Text>
            {incoming.files.slice(0,MAX_BATCH).map((f,i)=><Text key={i} numberOfLines={1} style={s.body}>{cleanStickerName(f.name)}</Text>)}
            <Pressable disabled={busy||!ready||!incoming.files.length} accessibilityRole="button" onPress={()=>void run(async()=>{await importFiles(incoming.files,source);incoming.clear();})} style={[s.primary,(busy||!ready||!incoming.files.length)&&s.disabled]}><Text style={s.label}>Import shared images</Text></Pressable>
            <Pressable disabled={busy||!ready||!incoming.files.length} accessibilityRole="button" onPress={()=>void run(()=>importSharedGallery(false))} style={s.secondary}><Text style={s.label}>Save originals to Gallery</Text></Pressable>
            <Pressable disabled={busy||!ready||!incoming.files.length} accessibilityRole="button" onPress={()=>void run(()=>importSharedGallery(true))} style={s.secondary}><Text style={s.label}>Save as printed camera transfers</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{incoming.clear();setStatus('Shared images discarded.');}} style={s.secondary}><Text style={s.label}>Discard share</Text></Pressable>
          </View>:<View style={s.wrap}>
            <Pressable disabled={busy||!ready} accessibilityRole="button" onPress={()=>void run(pickFiles)} style={[s.primary,(busy||!ready)&&s.disabled]}><Ionicons name="folder-open-outline" size={19} color={p.text}/><Text style={s.label}>Import Files</Text></Pressable>
            <Pressable disabled={busy||!ready} accessibilityRole="button" onPress={()=>void run(pickGallery)} style={[s.secondary,(busy||!ready)&&s.disabled]}><Ionicons name="images-outline" size={19} color={p.text}/><Text style={s.label}>Import Gallery</Text></Pressable>
          </View>}
          {!!status&&<Text accessibilityLiveRegion="polite" style={s.status}>{status}</Text>}
          {!ready&&<Text style={s.note}>Sticker library is loading or could not be read.</Text>}
          <Text style={s.heading}>Saved stickers</Text>
          <View style={s.wrap}>{(['All',...SOURCES] as const).map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:v===filter}} onPress={()=>setFilter(v)} style={[s.chip,v===filter&&s.active]}><Text style={s.label}>{v}</Text></Pressable>)}</View>
          {!library.filter(x=>filter==='All'||x.source===filter).length&&<Text style={s.note}>No saved stickers in this category.</Text>}
          <View style={s.grid}>{library.filter(x=>filter==='All'||x.source===filter).map(item=><View key={item.id} style={s.card}>
            <Pressable accessibilityRole="button" accessibilityLabel={'Add '+item.name+' to composition'} disabled={busy||incoming.pending||keyboardOpen} onPress={()=>onAdd(item)} style={s.imageWell}>
              <Image source={{uri:item.uri}} resizeMode="contain" accessibilityLabel={item.name} style={{width:'100%',height:'100%'}}/>
            </Pressable><Text numberOfLines={1} style={s.label}>{item.name}</Text><Text style={s.note}>{item.source}</Text>
            {deleting===item.id?<View style={{gap:4}}><Pressable accessibilityRole="button" disabled={busy} onPress={()=>void run(async()=>{if(inUse(item.id))throw Error('Remove this sticker from active layers and saved frames first.');await persist(current.current.filter(x=>x.id!==item.id));try{await deleteStoredSticker(item.id);}catch{}setDeleting(null);setStatus('Sticker removed from library.');})}><Text style={s.danger}>Confirm remove</Text></Pressable><Pressable onPress={()=>setDeleting(null)}><Text style={s.link}>Cancel</Text></Pressable></View>:<View style={s.top}><Pressable accessibilityRole="button" disabled={busy||incoming.pending||keyboardOpen} onPress={()=>onAdd(item)}><Text style={s.link}>Add</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Remove '+item.name} disabled={busy} onPress={()=>setDeleting(item.id)}><Ionicons name="trash-outline" size={18} color={p.error}/></Pressable></View>}
          </View>)}</View>
          <Text style={s.note}>Static 512 × 512 transparent PNG copies are stored locally. No messaging account login, private database access, or cloud upload. Import only images you have permission to use.</Text>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({scrim:{flex:1,backgroundColor:'rgba(0,0,0,.55)',alignItems:'center',justifyContent:'center'},sheet:{backgroundColor:p.surface,borderRadius:32,padding:18,gap:14,elevation:10},top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},title:{fontSize:25,fontWeight:'800',color:p.text},heading:{fontSize:16,fontWeight:'700',color:p.text},circle:{width:44,height:44,borderRadius:22,backgroundColor:p.surfaceHigh,alignItems:'center',justifyContent:'center'},wrap:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{paddingHorizontal:12,paddingVertical:9,borderRadius:22,backgroundColor:p.surfaceHigh},active:{backgroundColor:p.container},label:{fontSize:13,fontWeight:'700',color:p.text},note:{fontSize:12,color:p.muted,lineHeight:18},body:{fontSize:13,color:p.text,lineHeight:20},guide:{borderRadius:22,backgroundColor:p.surfaceHigh,padding:12,gap:8},link:{color:p.text,fontWeight:'700',fontSize:13,textDecorationLine:'underline',paddingVertical:6},primary:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,minHeight:46,paddingHorizontal:14,borderRadius:24,backgroundColor:p.container},secondary:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,minHeight:46,paddingHorizontal:14,borderRadius:24,backgroundColor:p.container},disabled:{opacity:.45},status:{backgroundColor:p.surfaceHigh,padding:12,borderRadius:18,color:p.text,fontSize:12},grid:{flexDirection:'row',flexWrap:'wrap',gap:8},card:{width:'47%',flexGrow:1,minWidth:110,backgroundColor:p.surfaceHigh,borderRadius:20,padding:10,gap:4},imageWell:{height:106,backgroundColor:'#FFF',borderRadius:15,overflow:'hidden'},danger:{color:p.error,fontWeight:'700',fontSize:12}});
