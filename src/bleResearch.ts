import {UPSTREAM_GATT} from './protocol/instaxOpcodes';
type Properties={read?:boolean;write?:boolean;writeWithoutResponse?:boolean;notify?:boolean;indicate?:boolean};
type Characteristic={properties:Properties};
type Service={getCharacteristic(uuid:string):Promise<Characteristic>};
type Server={getPrimaryService(uuid:string):Promise<Service>};
type Gatt={connected:boolean;connect():Promise<Server>;disconnect():void};
type Device={gatt?:Gatt};
export interface ResearchBluetooth{requestDevice(options:{filters:{services:string[]}[];optionalServices:string[]}):Promise<Device>;}
function bluetooth():ResearchBluetooth|undefined{
 if(typeof window==='undefined'||!window.isSecureContext||typeof navigator==='undefined'||/Electron/i.test(navigator.userAgent))return undefined;
 return (navigator as unknown as {bluetooth?:ResearchBluetooth}).bluetooth;
}
export function canProbeBle(){return !!bluetooth();}
function deadline<T>(promise:Promise<T>,label:string):Promise<T>{
 return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(label+' timed out')),15000);promise.then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});});
}
/** Only GATT service discovery. No characteristic values read or written and no notification subscription. */
export async function probeBleService(api=bluetooth()){
 if(!api)throw Error('Use a supported regular browser on HTTPS or localhost.');
 const device=await api.requestDevice({filters:[{services:[UPSTREAM_GATT.service]}],optionalServices:[UPSTREAM_GATT.service]});
 const gatt=device.gatt;if(!gatt)throw Error('No GATT interface');
 let finished=false;
 try{
  const pending=gatt.connect();void pending.then(()=>{if(finished&&gatt.connected)gatt.disconnect();},()=>{});
  const server=await deadline(pending,'GATT connection');
  const service=await deadline(server.getPrimaryService(UPSTREAM_GATT.service),'Service discovery');
  const write=await deadline(service.getCharacteristic(UPSTREAM_GATT.write),'Write characteristic discovery');
  const notify=await deadline(service.getCharacteristic(UPSTREAM_GATT.notify),'Notify characteristic discovery');
  return {service:UPSTREAM_GATT.service,write:!!write.properties.write,writeWithoutResponse:!!write.properties.writeWithoutResponse,notify:!!notify.properties.notify,indicate:!!notify.properties.indicate};
 }finally{finished=true;if(gatt.connected)gatt.disconnect();}
}
