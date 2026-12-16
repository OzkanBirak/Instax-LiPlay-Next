import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Animated,AppState,FlatList,Linking,Modal,PanResponder,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import GalleryArtwork from './GalleryArtwork';
import GalleryViewer,{selectionHaptic,successHaptic,type ViewerItem} from './GalleryViewer';
import {GalleryThumbnail,StatusIndicators,STATUS_ICON} from './GalleryMedia';
import {useGalleryPalette,useReducedMotion,type GalleryPalette} from './galleryTheme';
import {addGalleryArchive,attachGalleryAudio,galleryFileUri,importGalleryImage,listGallery,readGalleryBytes} from './galleryStorage';
import {deviceGallerySupported,devicePhotoPage,managePhotoAccess,observePhotos,originalDevicePhoto,photoPermission,type DevicePhoto,type LibraryPermission} from './deviceGallery';
import {galleryColumns,GALLERY_STATUSES,MAX_AUDIO_BYTES,MAX_GALLERY_BYTES,STATUS_LABEL,swipeDirection,type GalleryRecord,type GalleryStatus} from './galleryModel';
import {MAX_ZIP_BYTES,restoreArchive} from './soundArchive';
import {LIPLAY_CAPABILITIES} from './protocol/capabilities';

type Page=0|1;
type Icon=React.ComponentProps<typeof Ionicons>['name'];
type Filter='all'|GalleryStatus;
type Selection={kind:'instax'|'device';id:string};
const FILTER_LABEL:Record<Filter,string>={all:'All',printed:'Printed',sound:'Sound',transferred:'Transferred',edited:'Edited'};
const INSTAX_TRANSFER_VERIFIED=LIPLAY_CAPABILITIES.mediaDatabase==='verified'&&LIPLAY_CAPABILITIES.transport==='verified'&&LIPLAY_CAPABILITIES.framing==='verified';
function confirm(title:string,message:string,label:string):Promise<boolean>{
  if(Platform.OS==='web')return Promise.resolve(window.confirm(title+'\n\n'+message));
  return new Promise(resolve=>Alert.alert(title,message,[{text:'Cancel',style:'cancel',onPress:()=>resolve(false)},{text:label,onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)}));
}
function Button({label,icon,onPress,palette,secondary=false,disabled=false}:{label:string;icon:Icon;onPress:()=>void;palette:GalleryPalette;secondary?:boolean;disabled?:boolean}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({pressed})=>({minHeight:52,paddingHorizontal:18,paddingVertical:12,borderRadius:22,backgroundColor:secondary?palette.surfaceHigh:palette.container,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,opacity:disabled?.5:pressed?.8:1})}><Ionicons name={icon} size={22} color={secondary?palette.onSurface:palette.onContainer}/><Text style={{color:secondary?palette.onSurface:palette.onContainer,fontSize:15,fontWeight:'700',flexShrink:1}}>{label}</Text></Pressable>;
}
function StateCard({palette,title,body,children,art='film'}:{palette:GalleryPalette;title:string;body:string;children?:React.ReactNode;art?:'film'|'idle'}){
  return <View style={{alignItems:'center',padding:24,gap:14,margin:16,borderRadius:32,backgroundColor:palette.surface}}>
    <View style={{width:132,height:132,borderRadius:46,backgroundColor:palette.container,alignItems:'center',justifyContent:'center',transform:[{rotate:'-5deg'}]}}><GalleryArtwork kind={art} size={70}/></View>
    <Text accessibilityRole="header" style={{fontSize:24,lineHeight:30,fontWeight:'700',color:palette.onSurface,textAlign:'center'}}>{title}</Text><Text style={{fontSize:14,lineHeight:21,color:palette.muted,textAlign:'center',maxWidth:400}}>{body}</Text>
    {children&&<View style={{gap:8,maxWidth:360,width:'100%'}}>{children}</View>}
  </View>;
}
function Tile({record,asset,size,palette,onPress}:{record?:GalleryRecord;asset?:DevicePhoto;size:number;palette:GalleryPalette;onPress:()=>void}){
  const name=record?.photo.name||asset!.filename,statuses=record?.statuses||[];
  return <Pressable accessibilityRole="button" accessibilityLabel={name+(statuses.length?', '+statuses.map(s=>STATUS_LABEL[s]).join(', '):'')} onPress={onPress}
    style={({pressed})=>({width:size,height:size*1.14,borderRadius:18,overflow:'hidden',backgroundColor:palette.surfaceHigh,opacity:pressed?.82:1})}>
    <GalleryThumbnail identity={record?.id||asset!.id} fileKey={record?.photo.key} directUri={asset?.uri} palette={palette}/>
    {statuses.length>0&&<View pointerEvents="none" style={{position:'absolute',top:5,right:5,left:4}}><StatusIndicators statuses={statuses} palette={palette}/></View>}
  </Pressable>;
}
export default function Gallery({onBack,onEdit,onDevices}:{onBack:()=>void;onEdit:(uri:string,item:ViewerItem)=>void;onDevices:()=>void}){
  const palette=useGalleryPalette(),reduced=useReducedMotion();
  const [width,setWidth]=useState(0),[page,setPage]=useState<Page>(0),[records,setRecords]=useState<GalleryRecord[]>([]),[loading,setLoading]=useState(true),[localError,setLocalError]=useState('');
  const [devicePhotos,setDevicePhotos]=useState<DevicePhoto[]>([]),[permission,setPermission]=useState<LibraryPermission|null>(null),[deviceBusy,setDeviceBusy]=useState(false),[deviceError,setDeviceError]=useState('');
  const [hasMore,setHasMore]=useState(false),cursor=useRef<string|undefined>(undefined),deviceVersion=useRef(0),deviceInFlight=useRef(false);
  const [filter,setFilter]=useState<Filter>('all'),[sheet,setSheet]=useState(false),[transferHelp,setTransferHelp]=useState(false);
  const [selection,setSelection]=useState<Selection|null>(null),[notice,setNotice]=useState(''),[progress,setProgress]=useState<{done:number;total:number;label:string}|null>(null);
  const busyRef=useRef(false),mounted=useRef(true),animation=useRef(new Animated.Value(0)).current,track=useRef({width:0,page:0 as Page,reduced:false}),pagerRef=useRef<View>(null);
  track.current={width,page,reduced};
  const visible=useMemo(()=>records.filter(r=>filter==='all'||r.statuses.includes(filter)),[records,filter]);
  const refreshLocal=useCallback(async()=>{setLoading(true);setLocalError('');try{const data=await listGallery();if(mounted.current)setRecords(data);}catch(e){if(mounted.current)setLocalError(String(e));}finally{if(mounted.current)setLoading(false);}},[]);
  useEffect(()=>{mounted.current=true;void refreshLocal();return()=>{mounted.current=false;deviceVersion.current++;};},[refreshLocal]);
  const refreshDevice=useCallback(async(request=false)=>{
    if(!deviceGallerySupported)return;
    const version=++deviceVersion.current;deviceInFlight.current=true;setDeviceBusy(true);setDeviceError('');setHasMore(false);
    try{const p=await photoPermission(request);if(version!==deviceVersion.current)return;setPermission(p);
      if(!p.granted&&p.accessPrivileges!=='limited'){setDevicePhotos([]);cursor.current=undefined;return;}
      const result=await devicePhotoPage();if(version!==deviceVersion.current)return;
      setDevicePhotos(result.assets);cursor.current=result.endCursor;setHasMore(result.hasNextPage);
    }catch(e){if(version===deviceVersion.current)setDeviceError(String(e));}finally{if(version===deviceVersion.current){deviceInFlight.current=false;setDeviceBusy(false);}}
  },[]);
  const nextDevice=useCallback(async()=>{
    if(!hasMore||deviceInFlight.current)return;
    const version=deviceVersion.current;deviceInFlight.current=true;setDeviceBusy(true);
    try{const r=await devicePhotoPage(cursor.current);if(version!==deviceVersion.current)return;
      setDevicePhotos(old=>{const ids=new Set(old.map(a=>a.id));return [...old,...r.assets.filter(a=>!ids.has(a.id))];});cursor.current=r.endCursor;setHasMore(r.hasNextPage);
    }catch(e){if(version===deviceVersion.current)setDeviceError(String(e));}finally{if(version===deviceVersion.current){deviceInFlight.current=false;setDeviceBusy(false);}}
  },[hasMore]);
  useEffect(()=>{if(page!==1||!deviceGallerySupported)return;void refreshDevice();let timer:ReturnType<typeof setTimeout>|undefined;
    const debounce=()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>void refreshDevice(),250);};
    const detach=observePhotos(debounce),sub=AppState.addEventListener('change',v=>{if(v==='active')debounce();});
    return()=>{if(timer)clearTimeout(timer);detach();sub.remove();deviceVersion.current++;deviceInFlight.current=false;};
  },[page,refreshDevice]);
  const switchPage=(next:Page)=>{
    if(next!==track.current.page){setPage(next);selectionHaptic();}
    const target=-track.current.width*next;animation.stopAnimation();
    if(track.current.reduced)animation.setValue(target);
    else Animated.spring(animation,{toValue:target,useNativeDriver:Platform.OS!=='web',speed:20,bounciness:0}).start();
  };
  useEffect(()=>{animation.stopAnimation();animation.setValue(-width*page);},[width]); // Rotation/fold relayout snaps to the selected page.
  const pan=useMemo(()=>PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,g)=>g.numberActiveTouches<=1&&Math.abs(g.dx)>12&&Math.abs(g.dx)>Math.abs(g.dy)*1.5,
    onPanResponderGrant:()=>animation.stopAnimation(),
    onPanResponderMove:(_,g)=>{const t=track.current;animation.setValue(Math.max(-t.width,Math.min(0,-t.page*t.width+g.dx)));},
    onPanResponderRelease:(_,g)=>{const t=track.current,d=swipeDirection(g.dx,g.dy,g.vx,t.width);switchPage(Math.max(0,Math.min(1,t.page+d)) as Page);},
    onPanResponderTerminate:()=>switchPage(track.current.page)
  }),[]);
  useEffect(()=>{
    if(Platform.OS!=='web'||!width)return;
    const el=pagerRef.current as unknown as HTMLElement|null;if(!el)return;
    let gesture:{id:number;x:number;y:number;time:number;dragging:boolean}|null=null,suppressUntil=0;
    const down=(e:PointerEvent)=>{if(e.isPrimary&&e.button===0)gesture={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,dragging:false};};
    const move=(e:PointerEvent)=>{if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y,t=track.current;
      if(!gesture.dragging){if(Math.abs(dy)>14&&Math.abs(dy)>Math.abs(dx)*1.2){gesture=null;return;}if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.5)return;gesture.dragging=true;animation.stopAnimation();}
      if(e.cancelable)e.preventDefault();animation.setValue(Math.max(-t.width,Math.min(0,-t.page*t.width+dx)));
    };
    const up=(e:PointerEvent)=>{if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;if(!g.dragging)return;
      const dx=e.clientX-g.x,dy=e.clientY-g.y,t=track.current,d=e.type==='pointercancel'?0:swipeDirection(dx,dy,dx/Math.max(1,e.timeStamp-g.time),t.width);
      suppressUntil=Date.now()+250;switchPage(Math.max(0,Math.min(1,t.page+d)) as Page);
    };
    const click=(e:MouseEvent)=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopPropagation();}};
    el.addEventListener('pointerdown',down);window.addEventListener('pointermove',move,{passive:false});
    window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);el.addEventListener('click',click,true);
    return()=>{el.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);el.removeEventListener('click',click,true);};
  },[width]);
  const busy=!!progress;
  async function task(label:string,work:()=>Promise<void>){
    if(busyRef.current)return;
    busyRef.current=true;setNotice('');setProgress({done:0,total:0,label});
    try{await work();}catch(e){if(mounted.current)setNotice(String(e));}finally{busyRef.current=false;if(mounted.current)setProgress(null);}
  }
  const imported=async(message:string)=>{await refreshLocal();if(mounted.current){setNotice(message);successHaptic();}};
  const pickImages=(kind:'edited'|'transferred')=>void task(kind==='edited'?'Importing edited photos':'Importing transferred prints',async()=>{
    const picked=await DocumentPicker.getDocumentAsync({type:'image/*',multiple:true,copyToCacheDirectory:true});if(picked.canceled)return;
    let done=0,failed=0,lastError='';
    for(const file of picked.assets){setProgress({done,total:picked.assets.length,label:'Preserving original photos'});try{
      if((file.size||0)>MAX_GALLERY_BYTES)throw Error('File exceeds 64 MB.');
      await importGalleryImage(file.uri,{name:file.name,mime:file.mimeType||'',modifiedAt:file.lastModified},kind==='edited'?['edited']:['printed','transferred']);
    }catch(e){failed++;lastError=String(e);}finally{done++;setProgress({done,total:picked.assets.length,label:'Preserving original photos'});}}
    await imported((done-failed)+' original photo'+(done-failed===1?'':'s')+' imported.'+(failed?' '+failed+' failed: '+lastError:''));
  });
  const pickArchive=()=>void task('Restoring Sound Archive',async()=>{
    const result=await DocumentPicker.getDocumentAsync({type:['application/zip','application/x-zip-compressed','application/octet-stream'],copyToCacheDirectory:true});if(result.canceled)return;
    const archive=restoreArchive(await readGalleryBytes(result.assets[0].uri,MAX_ZIP_BYTES));
    await addGalleryArchive(archive);await imported('Original photo, audio and verified archive manifest imported.');
  });
  const importDevice=(asset:DevicePhoto,kind:'edited'|'transferred')=>void task('Importing original photo',async()=>{
    if(kind==='transferred'&&!await confirm('Import as transferred print?','Confirm this was printed using the LiPlay and transferred to your phone.','Import'))return;
    const uri=await originalDevicePhoto(asset);
    await importGalleryImage(uri,{name:asset.filename,mime:'',modifiedAt:asset.modificationTime,libraryDate:asset.creationTime,width:asset.width,height:asset.height},kind==='edited'?['edited']:['printed','transferred']);
    await imported('Original saved to Instax Gallery.');
  });
  const attachSound=(record:GalleryRecord)=>void task('Attaching original sound',async()=>{
    const result=await DocumentPicker.getDocumentAsync({type:['audio/*','video/mp4','video/3gpp'],copyToCacheDirectory:true});if(result.canceled)return;
    const file=result.assets[0];
    if(!await confirm('Confirm matching recording','Attach '+file.name+' to '+record.photo.name+'? Confirm the audio belongs to this exact capture.','Attach sound'))return;
    await attachGalleryAudio(record.id,{name:file.name,mime:file.mimeType||'',bytes:await readGalleryBytes(file.uri,MAX_AUDIO_BYTES)});
    await imported('Recording saved with this photo.');
  });
  const openedIndex=selection?selection.kind==='instax'?visible.findIndex(r=>r.id===selection.id):devicePhotos.findIndex(r=>r.id===selection.id):-1;
  const item:ViewerItem|null=selection&&openedIndex>=0?(selection.kind==='instax'?{kind:'instax',record:visible[openedIndex]}:{kind:'device',asset:devicePhotos[openedIndex]}):null;
  const navigate=(direction:-1|1)=>{if(busyRef.current||!selection)return;const list=selection.kind==='instax'?visible:devicePhotos;const i=openedIndex+direction;if(i<0||i>=list.length){if(direction>0&&selection.kind==='device')void nextDevice();return;}setSelection({kind:selection.kind,id:list[i].id});setNotice('');selectionHaptic();if(selection.kind==='device'&&i>=list.length-5)void nextDevice();};
  const openEditor=()=>{if(!item)return;void task('Opening original in editor',async()=>{const uri=item.kind==='instax'?await galleryFileUri(item.record.photo.key):await originalDevicePhoto(item.asset);if(mounted.current){setSelection(null);onEdit(uri,item);}});};
  const iconButton=(icon:Icon,label:string,onPress:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed})=>({width:52,height:52,borderRadius:20,backgroundColor:palette.surfaceHigh,alignItems:'center',justifyContent:'center',opacity:pressed?.72:1})}><Ionicons name={icon} size={24} color={palette.onSurface}/></Pressable>;
  const available=permission?.granted||permission?.accessPrivileges==='limited',columns=galleryColumns(Math.max(1,width-24)),size=Math.max(1,(width-24-(columns-1)*6)/columns);
  const header=(title:string,description:string)=><View style={{gap:2,paddingBottom:14}}><Text accessibilityRole="header" style={{fontSize:25,fontWeight:'700',color:palette.onSurface}}>{title}</Text><Text style={{fontSize:13,color:palette.muted}}>{description}</Text></View>;
  const localHeader=<View style={{gap:14,paddingTop:6}}>{!!localError&&records.length>0&&<Text accessibilityLiveRegion="polite" style={{color:palette.onSurface}}>{localError}</Text>}
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1}}>{header('Your collection',records.length+' saved photo'+(records.length===1?'':'s'))}</View>
      <Pressable accessibilityRole="button" accessibilityLabel="Import to Instax Gallery" disabled={busy} onPress={()=>{setTransferHelp(false);setSheet(true);}} style={{backgroundColor:palette.container,minHeight:54,paddingHorizontal:16,borderRadius:22,flexDirection:'row',alignItems:'center',gap:6}}><Ionicons name="add" color={palette.onContainer} size={24}/><Text style={{color:palette.onContainer,fontWeight:'700'}}>Import</Text></Pressable>
    </View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6,paddingBottom:12}}>{(['all',...GALLERY_STATUSES] as Filter[]).map(f=><Pressable key={f} accessibilityRole="button" accessibilityState={{selected:filter===f}} onPress={()=>{if(f!==filter){setFilter(f);selectionHaptic();}}} style={{minHeight:48,paddingHorizontal:12,borderRadius:filter===f?14:22,flexDirection:'row',alignItems:'center',gap:5,backgroundColor:filter===f?palette.container:palette.surfaceHigh}}>{f!=='all'&&<Ionicons name={STATUS_ICON[f]} size={15} color={filter===f?palette.onContainer:palette.onSurface}/>}<Text style={{fontSize:13,fontWeight:'600',color:filter===f?palette.onContainer:palette.onSurface}}>{FILTER_LABEL[f]}</Text></Pressable>)}</View>
  </View>;
  return <View style={{flex:1,backgroundColor:palette.background}} onLayout={e=>setWidth(Math.floor(e.nativeEvent.layout.width))}>
    <View style={{paddingHorizontal:16,paddingTop:12,paddingBottom:10,gap:14}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:12}}>{iconButton('chevron-back','Back to home',onBack)}<Text accessibilityRole="header" style={{fontSize:34,lineHeight:42,fontWeight:'700',letterSpacing:-1.3,color:palette.onSurface,flex:1}}>Gallery</Text>{iconButton('refresh-outline','Refresh gallery',()=>{if(page===0)void refreshLocal();else void refreshDevice();})}</View>
      <View accessibilityRole="tablist" style={{flexDirection:'row',borderRadius:30,padding:4,gap:4,backgroundColor:palette.surfaceHigh}}>
        {(['Instax','Device photos'] as const).map((name,i)=><Pressable key={name} accessibilityRole="tab" aria-selected={page===i} accessibilityState={{selected:page===i}} onPress={()=>switchPage(i as Page)} style={{flex:1,minHeight:52,borderRadius:page===i?26:18,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,backgroundColor:page===i?palette.container:'transparent'}}><Ionicons name={i===0?'images-outline':'phone-portrait-outline'} size={20} color={page===i?palette.onContainer:palette.onSurface}/><Text style={{fontSize:15,fontWeight:'700',color:page===i?palette.onContainer:palette.onSurface}}>{name}</Text></Pressable>)}
      </View>
      {!!progress&&<View accessibilityLiveRegion="polite" style={{padding:10,borderRadius:18,backgroundColor:palette.surfaceHigh,flexDirection:'row',alignItems:'center',gap:10}}><GalleryArtwork kind="printing" size={28}/><View style={{flex:1,gap:6}}><Text style={{color:palette.onSurface,fontWeight:'600'}}>{progress.label}{progress.total?' · '+progress.done+'/'+progress.total:''}</Text>{progress.total>0?<View style={{height:5,borderRadius:4,backgroundColor:palette.outline,overflow:'hidden'}}><View style={{height:5,width:((progress.done/progress.total*100)+'%') as `${number}%`,backgroundColor:palette.primary}}/></View>:<ActivityIndicator color={palette.primary}/>}</View></View>}
      {!!notice&&!selection&&<Pressable accessibilityRole="button" accessibilityLabel="Dismiss gallery message" onPress={()=>setNotice('')} style={{backgroundColor:palette.surfaceHigh,borderRadius:16,padding:12,flexDirection:'row',alignItems:'center',gap:10}}><Text accessibilityLiveRegion="polite" style={{flex:1,color:palette.onSurface,fontSize:13}}>{notice}</Text><Ionicons name="close" color={palette.onSurface} size={18}/></Pressable>}
    </View>
    {width>0&&<View ref={pagerRef} testID="gallery-pager" style={[{flex:1,overflow:'hidden'},Platform.OS==='web'?({touchAction:'pan-y',userSelect:'none'} as never):null]} {...(Platform.OS==='web'?{}:pan.panHandlers)}>
      <Animated.View style={{width:width*2,flex:1,flexDirection:'row',transform:[{translateX:animation}]}}>
        <View aria-hidden={page!==0} accessibilityElementsHidden={page!==0} importantForAccessibility={page===0?'auto':'no-hide-descendants'} style={{width,flex:1}}>
          <FlatList key={'instax-'+columns} data={visible} keyExtractor={r=>r.id} numColumns={columns} contentContainerStyle={{paddingHorizontal:12,paddingBottom:24}} columnWrapperStyle={columns>1?{gap:6}:undefined} ItemSeparatorComponent={()=> <View style={{height:6}}/>} ListHeaderComponent={localHeader} windowSize={5} initialNumToRender={15} maxToRenderPerBatch={12} removeClippedSubviews={Platform.OS==='android'}
            renderItem={({item:r})=><Tile record={r} size={size} palette={palette} onPress={()=>{setNotice('');setSelection({kind:'instax',id:r.id});}}/>}
            ListEmptyComponent={loading?<ActivityIndicator style={{margin:36}} color={palette.primary}/>:localError?<StateCard palette={palette} title="Gallery unavailable" body={localError}><Button label="Try again" icon="refresh-outline" palette={palette} onPress={()=>void refreshLocal()}/></StateCard>:<StateCard palette={palette} title={filter==='all'?'Make room for memories':'No '+FILTER_LABEL[filter].toLowerCase()+' photos'} body={filter==='all'?'Import prints transferred from your LiPlay, original sound archives, or finished edits.':'Photos with this status will appear here.'} art={filter==='all'?'idle':'film'}>{filter==='all'?<Button label="Import photos" icon="add" palette={palette} disabled={busy} onPress={()=>{setTransferHelp(false);setSheet(true);}}/>:<Button label="Show all photos" icon="images-outline" palette={palette} onPress={()=>setFilter('all')}/>}</StateCard>}
            refreshing={loading} onRefresh={()=>void refreshLocal()}/>
        </View>
        <View aria-hidden={page!==1} accessibilityElementsHidden={page!==1} importantForAccessibility={page===1?'auto':'no-hide-descendants'} style={{width,flex:1}}>
          {!deviceGallerySupported?<ScrollView><StateCard palette={palette} title="Browse local photos" body="Device-wide photo access is available on Android and iOS. Choose original files on this platform."><Button label="Import edited photos" icon="folder-open-outline" palette={palette} disabled={busy} onPress={()=>pickImages('edited')}/></StateCard></ScrollView>:!available?<ScrollView><StateCard palette={palette} title="Allow photo access" body={deviceError||'See all photos you have granted access to. Nothing is imported until you choose to save a copy.'}>
            <Button label={permission&&!permission.canAskAgain?'Open app settings':'Allow photo access'} icon="images-outline" palette={palette} disabled={deviceBusy} onPress={()=>{if(permission&&!permission.canAskAgain)void Linking.openSettings().catch(e=>setDeviceError(String(e)));else void refreshDevice(true);}}/>
            <Button label="Select files instead" icon="folder-outline" palette={palette} secondary disabled={busy} onPress={()=>pickImages('edited')}/>
          </StateCard></ScrollView>:<FlatList key={'device-'+columns} data={devicePhotos} keyExtractor={a=>a.id} numColumns={columns} contentContainerStyle={{paddingHorizontal:12,paddingBottom:24}} columnWrapperStyle={columns>1?{gap:6}:undefined} ItemSeparatorComponent={()=> <View style={{height:6}}/>} windowSize={5} initialNumToRender={15} maxToRenderPerBatch={12} removeClippedSubviews={Platform.OS==='android'} 
            ListHeaderComponent={<View style={{paddingTop:6,gap:8,marginBottom:12}}>{header('On this device',permission?.accessPrivileges==='limited'?'Selected photos only':'All accessible photos')}{permission?.accessPrivileges==='limited'&&<Button label="Manage photo access" icon="shield-checkmark-outline" palette={palette} secondary onPress={()=>void managePhotoAccess().then(()=>refreshDevice()).catch(e=>setDeviceError(String(e)))}/>}</View>}
            renderItem={({item:a})=><Tile asset={a} size={size} palette={palette} onPress={()=>{setNotice('');setSelection({kind:'device',id:a.id});}}/>}
            onEndReached={()=>void nextDevice()} onEndReachedThreshold={.5} refreshing={deviceBusy&&devicePhotos.length===0} onRefresh={()=>void refreshDevice()}
            ListEmptyComponent={deviceBusy?<ActivityIndicator style={{margin:36}} color={palette.primary}/>:<StateCard palette={palette} title={deviceError?'Could not load photos':'No accessible photos'} body={deviceError||'Photos stored on your device will appear here.'}><Button label="Refresh" icon="refresh-outline" palette={palette} onPress={()=>void refreshDevice()}/></StateCard>}
            ListFooterComponent={devicePhotos.length>0?<View style={{paddingVertical:12,gap:8}}>{deviceBusy&&<ActivityIndicator color={palette.primary}/>}{deviceError&&<Text style={{color:palette.onSurface}}>{deviceError}</Text>}{hasMore&&!deviceBusy&&<Button label="Load more photos" icon="chevron-down" palette={palette} secondary onPress={()=>void nextDevice()}/>}</View>:null}/>}
        </View>
      </Animated.View>
    </View>}
    <Modal visible={sheet} transparent animationType={reduced?'none':'slide'} onRequestClose={()=>setSheet(false)}>
      <SafeAreaView style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.48)'}}>
        <Pressable accessibilityLabel="Close import options" accessibilityRole="button" onPress={()=>setSheet(false)} style={{flex:1}}/>
        <ScrollView style={{maxHeight:'88%',flexGrow:0,backgroundColor:palette.surface,borderTopLeftRadius:32,borderTopRightRadius:32}} contentContainerStyle={{padding:22,gap:12}}>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text accessibilityRole="header" style={{fontSize:26,fontWeight:'700',color:palette.onSurface,flex:1}}>{transferHelp?'Transfer printed images':'Add to Instax'}</Text>{iconButton('close','Close import options',()=>setSheet(false))}</View>
          {transferHelp?<><View style={{alignItems:'center',padding:8}}><GalleryArtwork kind="printing" size={78}/></View>
            <Text style={{color:palette.onSurface,fontSize:15,lineHeight:23}}>Use your camera’s Transfer Printed Images to Phone function with a supported connection, then import the resulting original files here.</Text>
            <Text style={{color:palette.muted,lineHeight:21}}>{INSTAX_TRANSFER_VERIFIED?'Camera media integration requires a verified receiver.':'Direct LiPlay media and sound extraction is not verified in this build. No camera commands will be sent. You can transfer using the official app, then choose the saved prints.'}</Text>
            <Button label="Choose transferred prints" palette={palette} icon="swap-horizontal-outline" onPress={()=>{setSheet(false);pickImages('transferred');}}/>
            <Button label="Browse device photos" palette={palette} icon="images-outline" secondary onPress={()=>{setSheet(false);switchPage(1);}}/>
            <Button label="Manage camera connection" palette={palette} icon="bluetooth-outline" secondary onPress={()=>{setSheet(false);onDevices();}}/>
          </>:<>
            <Button label="Import transferred prints" palette={palette} icon="print-outline" onPress={()=>setTransferHelp(true)}/>
            <Button label="Import edited photos" palette={palette} icon="create-outline" secondary onPress={()=>{setSheet(false);pickImages('edited');}}/>
            <Button label="Restore Sound Archive ZIP" palette={palette} icon="pulse-outline" secondary onPress={()=>{setSheet(false);pickArchive();}}/>
            <Text style={{fontSize:13,lineHeight:19,color:palette.muted}}>Original files and metadata are kept in the app. Transferred prints are marked as printed and transferred; audio is attached only after you confirm a matching capture.</Text>
          </>}
        </ScrollView>
      </SafeAreaView>
    </Modal>
    {item&&<GalleryViewer item={item} index={openedIndex} total={item.kind==='instax'?visible.length:devicePhotos.length} palette={palette} reduced={reduced} busy={busy} notice={notice} onClose={()=>{setSelection(null);setNotice('');}} onNavigate={navigate} onEdit={openEditor} onAttach={()=>{if(item.kind==='instax')attachSound(item.record);}} onImport={kind=>{if(item.kind==='device')importDevice(item.asset,kind);}}/>}
  </View>;
}
