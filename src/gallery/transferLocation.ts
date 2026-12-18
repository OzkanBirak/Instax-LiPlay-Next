import {AppState,Platform} from 'react-native';
import * as Location from 'expo-location';
import {validCoordinates,type LocationTag} from './metadata';
/** Only explicit opt-in may start a foreground location request; never prompts at transfer time. */
export async function transferLocation(enabled:boolean):Promise<LocationTag|undefined>{
 if(!enabled||Platform.OS==='web'||AppState.currentState!=='active')return;
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  if(!(await Location.getForegroundPermissionsAsync()).granted)return;
  const result=await Promise.race([Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}),new Promise<null>(resolve=>{timer=setTimeout(()=>resolve(null),10000);})]);
  if(result&&AppState.currentState==='active'&&validCoordinates(result.coords))return {latitude:result.coords.latitude,longitude:result.coords.longitude,taggedAt:result.timestamp,source:'transfer'};
 }catch{}finally{if(timer)clearTimeout(timer);}
}
export async function enableTransferLocation():Promise<boolean>{
 if(Platform.OS==='web')return false;
 try{return (await Location.requestForegroundPermissionsAsync()).granted;}catch{return false;}
}
