import type {LiPlayStatus} from './protocol/liplayStatusSession';
export type BatteryLevel='enough'|'half-or-less'|'low';
export const BATTERY_LABEL:Record<BatteryLevel,string>={enough:'Enough charge','half-or-less':'Half or less',low:'Low — charge soon'};
export type CameraPreferences={autoConnect:boolean;lastAddress:string|null;autoGeotag:boolean;names:Record<string,string>;battery:Record<string,BatteryLevel>};
export const DEFAULT_CAMERA_PREFS:CameraPreferences={autoConnect:false,lastAddress:null,autoGeotag:false,names:{},battery:{}};
export function parseCameraPreferences(value:unknown):CameraPreferences{
 const v=value as Partial<CameraPreferences>|null;
 const names:Record<string,string>={},battery:Record<string,BatteryLevel>={};
 if(v?.names&&typeof v.names==='object')for(const [k,n] of Object.entries(v.names).slice(0,100))if(typeof n==='string'&&n.trim())names[k]=n.trim().slice(0,40);
 if(v?.battery&&typeof v.battery==='object')for(const [k,n] of Object.entries(v.battery).slice(0,300))if(n==='enough'||n==='half-or-less'||n==='low')battery[k]=n;
 return {autoConnect:v?.autoConnect===true,lastAddress:typeof v?.lastAddress==='string'?v.lastAddress:null,autoGeotag:v?.autoGeotag===true,names,battery};
}
export function batteryKey(address:string,status:LiPlayStatus):string{return [address,status.model,status.firmware,status.batteryStateCode,status.batteryLevelCode].join('|');}
export function reconnectDelay(attempt:number):number{return [1000,4000,12000,30000][Math.min(3,Math.max(0,attempt))];}
