import {NativeModule, requireNativeModule} from 'expo';

type Peer = {address:string; name:string};
type Events = {
  data:(event:{generation:string;data:string})=>void;
  closed:(event:{generation:string;address:string})=>void;
};
declare class CameraSocket extends NativeModule<Events> {
  paired():Promise<Peer[]>;
  enabled():Promise<boolean>;
  connected():Promise<string|null>;
  connect(address:string,generation:string):Promise<boolean>;
  disconnect(address:string):Promise<boolean>;
  write(address:string,hex:string):Promise<boolean>;
}
const socket=requireNativeModule<CameraSocket>('LiPlaySocket');
let serial=0;
let active:string|undefined;
function wrap(peer:Peer){
  const {address}=peer;
  return {
    ...peer,
    isConnected:async()=>await socket.connected()===address,
    connect:async()=>{
      const generation=String(++serial);
      active=generation;
      try {
        const connected=await socket.connect(address,generation);
        return connected&&active===generation;
      } catch(error) {
        if(active===generation)active=undefined;
        throw error;
      }
    },
    disconnect:()=>socket.disconnect(address),
    write:(hex:string)=>socket.write(address,hex),
    onDataReceived:(receive:(e:{data:string})=>void)=>socket.addListener('data',e=>{
      if(e.generation===active)receive(e);
    })
  };
}
export type BluetoothDevice=ReturnType<typeof wrap>;
export default {
  isBluetoothEnabled:()=>socket.enabled(),
  getBondedDevices:async()=>(await socket.paired()).map(wrap),
  getConnectedDevices:async()=>{
    const address=await socket.connected();
    return address?[wrap({address,name:''})]:[];
  },
  onDeviceDisconnected:(notify:(e:{device:{address:string}})=>void)=>socket.addListener('closed',e=>{
    if(e.generation===active){active=undefined;notify({device:{address:e.address}});}
  })
};
