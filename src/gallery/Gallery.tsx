import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,ActivityIndicator,AppState,FlatList,Linking,Modal,Platform,ScrollView,StyleSheet,View} from 'react-native';
import {Pressable,Text} from '../ui';
import {Ionicons} from '@expo/vector-icons';
import {Image} from 'expo-image';
import * as DocumentPicker from 'expo-document-picker';
import {readArchiveMedia} from '../archiveStorage';
import {restoreArchive,MAX_ZIP_BYTES} from '../soundArchive';
import {gridColumns} from '../adaptiveLayout';
import {attachGalleryAudio,importGalleryArchive,importGalleryPhoto,listGallery,rotateGalleryPostview,retryDeviceCopy,tagGalleryLocation} from './store';
import {devicePermission,devicePage,deviceOriginal,manageDeviceSelection,subscribeDevicePhotos,type DevicePermission} from './device';
import {GALLERY_KINDS,deviceCopyMessage,devicePhoto,localPhoto,hasCameraOrientation,type GalleryKind,type GalleryPhoto,type GalleryItem,type DevicePhoto,type MediaInput} from './model';
import {exportOriginal} from './export';
import {useGalleryPalette,type GalleryPalette} from './palette';
import GalleryViewer,{feedback,IconButton,Indicators,KIND_ICON,KIND_LABEL} from './GalleryViewer';
type Icon=React.ComponentProps<typeof Ionicons>['name'];
type Filter='all'|GalleryKind;
type ImportMode='camera'|'edited'|'original'|'archive';
type Props={onCameraTransfer?:()=>void;onBack:()=>void;onEdit:(uri:string,photo:GalleryPhoto)=>void};
const filters:Filter[]=['all',...GALLERY_KINDS];
const plural=(n:number)=>n===1?'1 photo':n+' photos';
const shortLabel:Record<Filter,string>={all:'All',printed:'Printed',sound:'Sound',transferred:'Transferred',edited:'Edited'};
function Button({label,icon,onPress,p,primary=false,disabled=false}:{label:string;icon?:Icon;onPress:()=>void;p:GalleryPalette;primary?:boolean;disabled?:boolean}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.button,{backgroundColor:primary?p.primary:p.container},(pressed||disabled)&&{opacity:disabled?.45:.78}]}>
    {icon&&<Ionicons name={icon} size={19} color={primary?p.onPrimary:p.onContainer}/>}<Text style={{fontSize:14,fontWeight:'700',color:primary?p.onPrimary:p.onContainer,flexShrink:1}}>{label}</Text>
  </Pressable>;
}
function Empty({p,icon,title,detail,action}:{p:GalleryPalette;icon:Icon;title:string;detail:string;action?:React.ReactNode}){
  return <View style={styles.empty}><View style={[styles.emptyIcon,{backgroundColor:p.container}]}><Ionicons name={icon} size={38} color={p.onContainer}/></View>
    <Text style={[styles.emptyTitle,{color:p.text}]}>{title}</Text><Text style={[styles.body,{color:p.muted,textAlign:'center',maxWidth:290}]}>{detail}</Text>{action}
  </View>;
}
const PhotoTile=React.memo(function PhotoTile({item,p,size,onOpen,reduced}:{item:GalleryPhoto;p:GalleryPalette;size:number;onOpen:(id:string)=>void;reduced:boolean}){
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[item.uri]);
  const label=[item.name,...item.kinds.map(k=>KIND_LABEL[k])].join(', ');
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={()=>onOpen(item.id)} style={({pressed})=>[styles.tile,{width:size,height:size,backgroundColor:p.surfaceHigh,opacity:pressed?.82:1}]}>
    {!failed?<Image source={{uri:item.uri,cacheKey:'thumbnail-'+item.id+':'+item.uri}} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={item.id} transition={reduced?0:120} allowDownscaling onError={()=>setFailed(true)}/>:<Ionicons name="image-outline" color={p.muted} size={30}/>}
    <Indicators kinds={item.kinds}/>
  </Pressable>;
});
function Grid({data,width,p,onOpen,reduced,empty,header,onEnd,footer}:{data:GalleryPhoto[];width:number;p:GalleryPalette;onOpen:(id:string)=>void;reduced:boolean;empty:React.ReactElement;header?:React.ReactElement;onEnd?:()=>void;footer?:React.ReactElement}){
  const available=Math.max(1,width-32),cols=Math.max(width>=250?2:1,gridColumns(available,116,6,8)),size=Math.max(1,Math.floor((available-(cols-1)*6)/cols));
  return <FlatList key={'gallery-grid-'+cols} style={{flex:1}} data={data} numColumns={cols} keyExtractor={item=>item.id}
    contentContainerStyle={styles.gridContent} columnWrapperStyle={cols>1?{gap:6}:undefined} renderItem={({item})=><PhotoTile item={item} p={p} size={size} onOpen={onOpen} reduced={reduced}/>}
    ListHeaderComponent={header} ListEmptyComponent={empty} ListFooterComponent={footer} onEndReached={onEnd} onEndReachedThreshold={.6}
    initialNumToRender={18} maxToRenderPerBatch={18} windowSize={5} nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}/>;
}
export default function Gallery({onBack,onEdit,onCameraTransfer}:Props){
  const p=useGalleryPalette();
  const [width,setWidth]=useState(0),[page,setPage]=useState<0|1>(0),[reduced,setReduced]=useState(false);
  const pager=useRef<React.ComponentRef<typeof ScrollView>>(null),pageRef=useRef<0|1>(0),resizePending=useRef(false);
  const measuredWidth=useRef(0);
  const [filter,setFilter]=useState<Filter>('all'),[local,setLocal]=useState<GalleryItem[]>([]),[localLoading,setLocalLoading]=useState(true),[localError,setLocalError]=useState('');
  const [permission,setPermission]=useState<DevicePermission|null>(Platform.OS==='web'?'unsupported':null),[photos,setPhotos]=useState<DevicePhoto[]>([]),[total,setTotal]=useState(0),[deviceLoading,setDeviceLoading]=useState(false),[deviceError,setDeviceError]=useState('');
  const cursor=useRef<string|undefined>(undefined),generation=useRef(0),loading=useRef(false),mounted=useRef(true);
  const [menu,setMenu]=useState(false),[busy,setBusy]=useState(false),busyRef=useRef(false),[status,setStatus]=useState('');
  const [viewer,setViewer]=useState<{id:string;source:0|1}|null>(null),[viewerStatus,setViewerStatus]=useState(''),[pendingAudio,setPendingAudio]=useState<MediaInput|null>(null);
  useEffect(()=>{mounted.current=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(mounted.current)setReduced(v);});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{mounted.current=false;generation.current++;sub.remove();};},[]);
  const loadLocal=useCallback(async()=>{
    setLocalLoading(true);setLocalError('');
    try{const result=await listGallery();if(mounted.current){setLocal(result.items);if(result.unavailable||result.orientationUnavailable)setLocalError([result.unavailable?result.unavailable+' saved media item(s) are missing or incomplete. Other photos are still available.':'',result.orientationUnavailable?'Some camera views could not be rotated. Originals remain available. Retry or rotate them in the viewer.':''].filter(Boolean).join(' '));}}
    catch(e){if(mounted.current)setLocalError(String(e));}finally{if(mounted.current)setLocalLoading(false);}
  },[]);
  useEffect(()=>{void loadLocal();},[loadLocal]);
  const reloadDevice=useCallback(async(request=false)=>{
    const token=++generation.current;loading.current=true;cursor.current=undefined;setDeviceLoading(true);setDeviceError('');setPhotos([]);setTotal(0);
    try{
      const access=await devicePermission(request);if(token!==generation.current||!mounted.current)return;setPermission(access);
      if(access==='all'||access==='limited'){
        const data=await devicePage();if(token!==generation.current||!mounted.current)return;
        setPhotos(data.photos);setTotal(data.total);cursor.current=data.cursor;
      }
    }catch(e){if(token===generation.current&&mounted.current)setDeviceError('Could not read device photos. '+String(e));}
    finally{if(token===generation.current&&mounted.current){loading.current=false;setDeviceLoading(false);}}
  },[]);
  const loadMore=useCallback(async()=>{
    if(loading.current||!cursor.current)return;const token=generation.current,after=cursor.current;loading.current=true;setDeviceLoading(true);
    try{const data=await devicePage(after);if(token!==generation.current||!mounted.current)return;
      cursor.current=data.cursor===after?undefined:data.cursor;setTotal(data.total);setPhotos(old=>{const ids=new Set(old.map(x=>x.id));return [...old,...data.photos.filter(x=>!ids.has(x.id))];});}
    catch(e){if(token===generation.current&&mounted.current)setDeviceError('Could not load more photos. '+String(e));}
    finally{if(token===generation.current&&mounted.current){loading.current=false;setDeviceLoading(false);}}
  },[]);
  useEffect(()=>{if(page===1&&!loading.current)void reloadDevice();},[page,reloadDevice]);
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{if(state==='active'&&pageRef.current===1&&!busyRef.current&&!loading.current)void reloadDevice();});
    const unsubscribe=subscribeDevicePhotos(()=>{if(pageRef.current===1&&!busyRef.current&&!loading.current)void reloadDevice();});
    return()=>{sub.remove();unsubscribe();};
  },[reloadDevice]);
  const changePage=(next:0|1,scroll=true)=>{if(scroll&&width>0){pager.current?.scrollTo({x:next*width,animated:!reduced});return;}if(next!==pageRef.current){pageRef.current=next;setPage(next);feedback();}};
  const realignPager=useCallback(()=>{
    if(!width)return;
    pager.current?.scrollTo({x:pageRef.current*width,animated:false});
    resizePending.current=false;
  },[width]);
  useEffect(()=>{
    if(!width)return;
    // Wait for the resized native/web content to lay out before restoring the selected page.
    const frame=requestAnimationFrame(realignPager);return()=>cancelAnimationFrame(frame);
  },[width,realignPager]);
  const localPhotos=useMemo(()=>local.filter(r=>filter==='all'||r.kinds.includes(filter)).map(localPhoto),[local,filter]);
  const devicePhotos=useMemo(()=>photos.map(devicePhoto),[photos]);
  const openLocal=useCallback((id:string)=>{setViewer({id,source:0});setViewerStatus('');feedback();},[]);
  const openDevice=useCallback((id:string)=>{setViewer({id,source:1});setViewerStatus('');feedback();},[]);
  const viewerPhotos=viewer?.source===1?devicePhotos:localPhotos;
  const viewerIndex=viewerPhotos.findIndex(x=>x.id===viewer?.id),selected=viewerPhotos[viewerIndex];
  function nextPhoto(delta:number){
    if(busyRef.current||pendingAudio)return;const next=viewerPhotos[viewerIndex+delta];
    if(next&&viewer){setViewer({...viewer,id:next.id});setViewerStatus('');feedback();if(viewer.source===1&&viewerIndex+delta>=viewerPhotos.length-4)void loadMore();}
  }
  function closeViewer(){if(!busyRef.current){setViewer(null);setViewerStatus('');setPendingAudio(null);}}
  async function run(work:()=>Promise<void>,inViewer=false){
    if(busyRef.current)return;busyRef.current=true;setBusy(true);(inViewer?setViewerStatus:setStatus)('');
    try{await work();}catch(e){if(mounted.current)(inViewer?setViewerStatus:setStatus)(String(e));}
    finally{busyRef.current=false;if(mounted.current)setBusy(false);}
  }
  function pick(mode:ImportMode){
    setMenu(false);
    void run(async()=>{
      const res=await DocumentPicker.getDocumentAsync({type:mode==='archive'?['application/zip','application/x-zip-compressed','application/octet-stream']:'image/*',multiple:mode!=='archive',copyToCacheDirectory:true});
      if(res.canceled)return;
      if(mode==='archive'){
        setStatus('Checking archive and saving the original photo and sound…');
        const item=await importGalleryArchive(restoreArchive(await readArchiveMedia(res.assets[0].uri,MAX_ZIP_BYTES)));
        setStatus(deviceCopyMessage(item)+' Recording saved in Gallery.');
      }else{
        let saved=0,copyFailed=0;const errors:string[]=[];
        for(const asset of res.assets){
          setStatus('Saving original '+(saved+errors.length+1)+' of '+res.assets.length+'…');
          try{const item=await importGalleryPhoto({...asset,mime:asset.mimeType},{source:mode==='camera'?'camera-export':'device-import',kinds:mode==='camera'?['printed','transferred']:mode==='edited'?['edited']:[],sourceDate:asset.lastModified});saved++;if(item.deviceCopy==='failed')copyFailed++;}
          catch(e){errors.push(asset.name+': '+String(e));}
        }
        setStatus((saved?plural(saved)+' saved to Gallery. ':'')+(errors.length?errors.length+' failed: '+errors[0]:'')+(copyFailed?' '+copyFailed+' device copies failed; retry in photo details.':''));
      }
      setFilter('all');await loadLocal();changePage(0);feedback();
    });
  }
  function importDevicePhoto(photo:GalleryPhoto){
    void run(async()=>{if(!photo.device)return;setViewerStatus('Saving original…');const item=await importGalleryPhoto(await deviceOriginal(photo.device),{source:'device-import',alreadyOnDevice:true,kinds:[],sourceDate:photo.device.date,width:photo.device.width,height:photo.device.height});await loadLocal();setViewer({id:item.id,source:0});setViewerStatus(deviceCopyMessage(item));feedback();},true);
  }
  function pickSound(){
    void run(async()=>{const res=await DocumentPicker.getDocumentAsync({type:['audio/*','video/mp4','video/3gpp'],copyToCacheDirectory:true,multiple:false});
      if(!res.canceled){setPendingAudio({...res.assets[0],mime:res.assets[0].mimeType});setViewerStatus('Confirm that '+res.assets[0].name+' is the recording for this photo.');}},true);
  }
  function confirmSound(){
    if(!pendingAudio||!selected?.local)return;const input=pendingAudio,id=selected.local.id;setPendingAudio(null);
    void run(async()=>{setViewerStatus('Saving original recording…');await attachGalleryAudio(id,input);await loadLocal();setViewerStatus('Recording attached and saved.');feedback();},true);
  }
  function exportMedia(photo:GalleryPhoto,role:'photo'|'audio'){
    void run(async()=>{const item=photo.local,file=role==='photo'?item?.photo:item?.audio,uri=role==='photo'?item?.uri:item?.audioUri;if(!file||!uri)throw Error('Original media is unavailable.');await exportOriginal(uri,file);setViewerStatus(Platform.OS==='web'?'Original download requested.':'Original ready to share.');},true);
  }
  function rotatePostview(photo:GalleryPhoto){
    void run(async()=>{if(!photo.local)return;await rotateGalleryPostview(photo.local.id);await loadLocal();setViewerStatus('Orientation saved. Original JPEG unchanged.');feedback();},true);
  }
  function exportOriented(photo:GalleryPhoto){
    void run(async()=>{const r=photo.local;if(!r?.displayPhoto||!r.displayUri)throw Error('Oriented view unavailable.');await exportOriginal(r.displayUri,r.displayPhoto);setViewerStatus('Oriented PNG export requested.');},true);
  }
  function editPhoto(photo:GalleryPhoto){
    void run(async()=>{const uri=photo.device?(await deviceOriginal(photo.device)).uri:photo.uri;onEdit(uri,photo);},true);
  }
  function managePermissions(){
    void run(async()=>{await manageDeviceSelection();await reloadDevice();});
  }
  const localHeader=<View style={{gap:10,marginBottom:8}}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>{filters.map(k=><Pressable key={k} accessibilityRole="button" accessibilityLabel={shortLabel[k]} accessibilityState={{selected:filter===k}} onPress={()=>{if(k!==filter){setFilter(k);feedback();}}} style={[styles.filter,{backgroundColor:filter===k?p.container:p.surface,borderColor:filter===k?p.container:p.outline}]}>
      {k!=='all'&&<Ionicons name={KIND_ICON[k]} size={17} color={filter===k?p.onContainer:p.muted}/>}<Text style={{color:filter===k?p.onContainer:p.text,fontSize:13,fontWeight:'600'}}>{shortLabel[k]}</Text></Pressable>)}</ScrollView>
    <View style={styles.countRow}><Text style={[styles.count,{color:p.text}]}>{filter==='all'?'Your memories':shortLabel[filter]}</Text><Text style={[styles.body,{color:p.muted}]}>{plural(localPhotos.length)}</Text></View>
    {!!localError&&<View style={[styles.notice,{backgroundColor:p.surfaceHigh}]}><Text style={[styles.body,{color:p.text}]}>{localError}</Text><Button label="Retry" onPress={()=>void loadLocal()} p={p}/></View>}
  </View>;
  const localEmpty=localLoading?<ActivityIndicator color={p.primary} style={{margin:36}}/>:<Empty p={p} icon={filter==='all'?'images-outline':KIND_ICON[filter]} title={filter==='all'?'Your story starts here':'No '+shortLabel[filter].toLowerCase()+' photos'} detail={filter==='all'?'Bring your printed memories, edited photos and sound recordings together.':'Photos with this status will appear here.'} action={<Button p={p} primary label={filter==='all'?'Import photos':'Show all photos'} icon={filter==='all'?'add':'images-outline'} onPress={()=>filter==='all'?setMenu(true):setFilter('all')}/>}/>;
  const deviceHeader=<View style={{gap:10,marginBottom:8}}>
    <View style={styles.countRow}><Text style={[styles.count,{color:p.text}]}>On your device</Text><Text style={[styles.body,{color:p.muted}]}>{permission==='all'||permission==='limited'?plural(total):''}</Text></View>
    {permission==='limited'&&<View style={[styles.notice,{backgroundColor:p.container}]}><Text style={[styles.body,{color:p.onContainer}]}>Showing the photos you allowed.</Text><Button p={p} primary label="Manage access" onPress={managePermissions}/></View>}
    {!!deviceError&&<View style={[styles.notice,{backgroundColor:p.surfaceHigh}]}><Text style={[styles.body,{color:p.text}]}>{deviceError}</Text><Button label="Retry" onPress={()=>photos.length?void loadMore():void reloadDevice()} p={p}/></View>}
  </View>;
  const deviceEmpty=deviceLoading?<ActivityIndicator style={{margin:36}} color={p.primary}/>:permission==='all'||permission==='limited'?<Empty p={p} icon="images-outline" title="No accessible photos" detail="New photos appear here when your device library changes." action={<Button p={p} label="Refresh" icon="refresh-outline" onPress={()=>void reloadDevice()}/>}/>:<Empty p={p} icon={permission==='unsupported'?'folder-open-outline':'lock-closed-outline'} title={permission==='unsupported'?'Browse your files':'Allow photo access'} detail={permission==='unsupported'?'Browsers cannot enumerate your device gallery. Choose local image files to import instead.':'Gallery only reads the photos you allow. You can change access at any time.'}
    action={<Button p={p} primary label={permission==='unsupported'?'Choose photos':permission==='blocked'?'Open settings':'Allow access'} icon={permission==='unsupported'?'folder-open-outline':'images-outline'} onPress={()=>permission==='unsupported'?pick('edited'):permission==='blocked'?void Linking.openSettings().catch(()=>setStatus('Open photo permissions in your device settings.')):void reloadDevice(true)}/>}/>;
  return <View testID="gallery-screen" style={{flex:1,backgroundColor:p.background}} onLayout={e=>{const w=Math.floor(e.nativeEvent.layout.width);if(w>0&&w!==measuredWidth.current){measuredWidth.current=w;resizePending.current=true;setWidth(w);}}}>
    <View style={styles.header}><View style={{flexDirection:'row',alignItems:'center',gap:12}}>
      <IconButton icon="arrow-back" label="Back to home" onPress={onBack} palette={p}/><View style={{flex:1,minWidth:0}}><Text accessibilityRole="header" style={[styles.title,{color:p.text}]}>Gallery</Text></View>
      <IconButton icon="refresh-outline" label="Refresh gallery" palette={p} onPress={()=>page===0?void loadLocal():void reloadDevice()} disabled={busy}/>
    </View>
    <View accessibilityRole="tablist" style={[styles.segment,{backgroundColor:p.surfaceHigh}]}>
      {(['Instax','Device'] as const).map((label,i)=><Pressable key={label} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{selected:page===i}} aria-selected={page===i} onPress={()=>changePage(i as 0|1)} style={[styles.tab,{backgroundColor:page===i?p.container:'transparent'}]}><Ionicons name={i===0?'images-outline':'phone-portrait-outline'} size={19} color={page===i?p.onContainer:p.muted}/><Text style={{fontSize:14,fontWeight:'700',color:page===i?p.onContainer:p.text}}>{label}</Text></Pressable>)}
    </View>
    {!!status&&<View style={[styles.notice,{backgroundColor:p.surfaceHigh}]}>{busy&&<ActivityIndicator color={p.primary}/>}<Text accessibilityLiveRegion="polite" style={[styles.body,{flex:1,color:p.text}]}>{status}</Text>{!busy&&<IconButton icon="close" label="Dismiss message" onPress={()=>setStatus('')} palette={p}/>}</View>}
    </View>
    {width>0&&<ScrollView testID="gallery-pager" ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{flex:1}} contentContainerStyle={{height:'100%',width:width*2,flexGrow:0}}
      nestedScrollEnabled scrollEventThrottle={16} onContentSizeChange={()=>{if(resizePending.current)realignPager();}} onScroll={e=>{if(resizePending.current)return;const x=e.nativeEvent.contentOffset.x;const i=Math.max(0,Math.min(1,Math.round(x/width))) as 0|1;changePage(i,false);}}>
      <View testID="gallery-instax-page" style={{width,height:'100%',flexShrink:0}} aria-hidden={page!==0} accessibilityElementsHidden={page!==0} importantForAccessibility={page===0?'auto':'no-hide-descendants'}><Grid data={localPhotos} width={width} p={p} onOpen={openLocal} reduced={reduced} header={localHeader} empty={localEmpty}/></View>
      <View testID="gallery-device-page" style={{width,height:'100%',flexShrink:0}} aria-hidden={page!==1} accessibilityElementsHidden={page!==1} importantForAccessibility={page===1?'auto':'no-hide-descendants'}><Grid data={devicePhotos} width={width} p={p} onOpen={openDevice} reduced={reduced} header={deviceHeader} empty={deviceEmpty} onEnd={()=>void loadMore()} footer={deviceLoading&&photos.length>0?<ActivityIndicator color={p.primary} style={{margin:10}}/>:undefined}/></View>
    </ScrollView>}
    <View style={[styles.bottom,{backgroundColor:p.background,borderColor:p.outline}]}>
      <Button p={p} icon="add" label="Import" primary onPress={()=>setMenu(true)} disabled={busy}/>
    </View>
    <Modal visible={menu} transparent animationType={reduced?'none':'fade'} onRequestClose={()=>setMenu(false)}>
      <View style={styles.overlay}><Pressable accessibilityLabel="Close import options" style={StyleSheet.absoluteFill} onPress={()=>setMenu(false)}/>
        <View style={[styles.sheet,{backgroundColor:p.background}]}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{gap:10}}><View style={[styles.handle,{backgroundColor:p.outline}]}/><View style={styles.countRow}><Text style={[styles.emptyTitle,{color:p.text}]}>Import memories</Text><IconButton icon="close" label="Close import menu" palette={p} onPress={()=>setMenu(false)}/></View>
          {onCameraTransfer&&<Button p={p} icon="bluetooth-outline" label="Receive from LiPlay camera" onPress={()=>{setMenu(false);onCameraTransfer();}}/>}
          {([{mode:'camera',icon:'swap-horizontal-outline',title:'Printed camera transfers',detail:'Use Transfer Printed Images to Phone, then select the saved originals.'},
            {mode:'edited',icon:'create-outline',title:'Edited device photos',detail:'Keep a full-quality copy of already edited photos.'},
            {mode:'archive',icon:'pulse-outline',title:'Sound Archive ZIP',detail:'Restore a confirmed photo and recording pair.'},
            {mode:'original',icon:'folder-open-outline',title:'Original image files',detail:'Keep images without assigning a printed or edited status.'}] as {mode:ImportMode;icon:Icon;title:string;detail:string}[]).map(option=><Pressable key={option.mode} accessibilityRole="button" onPress={()=>pick(option.mode)} style={({pressed})=>[styles.option,{backgroundColor:p.surface},pressed&&{opacity:.7}]}><View style={[styles.optionIcon,{backgroundColor:p.container}]}><Ionicons name={option.icon} color={p.onContainer} size={24}/></View><View style={{flex:1,minWidth:0}}><Text style={{color:p.text,fontSize:16,fontWeight:'700'}}>{option.title}</Text><Text style={[styles.body,{color:p.muted}]}>{option.detail}</Text></View><Ionicons name="chevron-forward" color={p.muted} size={20}/></Pressable>)}
          <Text style={[styles.body,{color:p.muted}]}>Printed-photo transfer is available on HM1 3.09; sound transfer requires an imported archive.</Text></ScrollView>
        </View></View>
    </Modal>
    {selected&&<GalleryViewer photo={selected} index={viewerIndex} total={viewerPhotos.length} onClose={closeViewer} onPrevious={()=>nextPhoto(-1)} onNext={()=>nextPhoto(1)}
      busy={busy||!!pendingAudio} message={viewerStatus} onEdit={()=>editPhoto(selected)} onImport={selected.device?()=>importDevicePhoto(selected):undefined} onAttach={selected.local&&(!selected.local.audio||selected.local.audioUnavailable)?pickSound:undefined}
      onRotate={selected.local&&hasCameraOrientation(selected.local.sources)?()=>rotatePostview(selected):undefined} onExportOriented={selected.local?.displayUri?()=>exportOriented(selected):undefined}
      onTag={selected.local?coordinates=>void run(async()=>{await tagGalleryLocation(selected.local!.id,coordinates);await loadLocal();setViewerStatus(coordinates?'Geolocation tag saved in Gallery.':'Geolocation tag removed.');},true):undefined}
      onRetry={Platform.OS!=='web'&&selected.local&&selected.local.deviceCopy!=='saved'&&selected.local.deviceCopy!=='already-device'?()=>void run(async()=>{const item=await retryDeviceCopy(selected.local!.id);await loadLocal();setViewerStatus(deviceCopyMessage(item));},true):undefined}
      onExportPhoto={selected.local?()=>exportMedia(selected,'photo'):undefined} onExportSound={selected.local?.audio?()=>exportMedia(selected,'audio'):undefined} onConfirmAudio={pendingAudio?confirmSound:undefined} onCancelAudio={pendingAudio?()=>{setPendingAudio(null);setViewerStatus('');}:undefined}/>}
  </View>;
}
const styles=StyleSheet.create({
  header:{paddingHorizontal:16,paddingTop:16,paddingBottom:12,gap:14},title:{fontSize:34,fontWeight:'700',letterSpacing:-1.3},body:{fontSize:13,lineHeight:19},segment:{minHeight:52,padding:4,borderRadius:30,flexDirection:'row',gap:4},
  tab:{flex:1,minHeight:44,borderRadius:26,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
  filter:{borderWidth:1,borderRadius:18,minHeight:40,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  count:{fontSize:17,fontWeight:'700'},countRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},notice:{padding:12,borderRadius:18,gap:8,flexDirection:'row',alignItems:'center',flexWrap:'wrap'},
  gridContent:{paddingHorizontal:16,paddingBottom:24,flexGrow:1},tile:{borderRadius:18,overflow:'hidden',marginBottom:6,alignItems:'center',justifyContent:'center'},
  empty:{flex:1,minHeight:250,alignItems:'center',justifyContent:'center',padding:16,gap:16},emptyIcon:{width:88,height:88,borderRadius:30,alignItems:'center',justifyContent:'center',transform:[{rotate:'-5deg'}]},emptyTitle:{fontSize:22,fontWeight:'700',letterSpacing:-.4,flexShrink:1,textAlign:'center'},
  button:{minHeight:48,paddingHorizontal:20,paddingVertical:10,borderRadius:24,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},bottom:{borderTopWidth:StyleSheet.hairlineWidth,padding:12,paddingHorizontal:16,alignItems:'flex-end'},
  overlay:{flex:1,backgroundColor:'rgba(0,0,0,.46)',justifyContent:'flex-end',alignItems:'center'},sheet:{borderTopLeftRadius:32,borderTopRightRadius:32,width:'100%',maxWidth:560,maxHeight:'92%',padding:18,paddingBottom:28,gap:10},handle:{width:36,height:4,borderRadius:4,alignSelf:'center',marginBottom:4},
  option:{flexDirection:'row',alignItems:'center',borderRadius:20,padding:12,gap:12},optionIcon:{width:48,height:48,borderRadius:18,alignItems:'center',justifyContent:'center'}
});
