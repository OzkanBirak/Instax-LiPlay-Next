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
let active:{address:string;generation:string}|undefined;
function wrap(peer:Peer){
  const {address}=peer;
  return {
    ...peer,
    isConnected:async()=>await socket.connected()===address,
    connect:async()=>{
      // Reserve the generation before awaiting native connect. A second caller
      // must never replace the token used by the live socket's event listeners.
      if(active)throw Error('Camera socket already connecting or connected.');
      const generation=String(++serial);
      const owner=active={address,generation};
      try {
        const connected=await socket.connect(address,generation);
        if(!connected&&active===owner)active=undefined;
        return connected&&active===owner;
      } catch(error) {
        if(active===owner)active=undefined;
        throw error;
      }
    },
    disconnect:async()=>{
      const owner=active;
      const disconnected=await socket.disconnect(address);
      // Local closes do not emit a native "closed" event.
      if(disconnected&&owner?.address===address&&active===owner)active=undefined;
      return disconnected;
    },
    write:(hex:string)=>socket.write(address,hex),
    onDataReceived:(receive:(e:{data:string})=>void)=>socket.addListener('data',e=>{
      if(active?.address===address&&e.generation===active.generation)receive(e);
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
    if(active?.address===e.address&&e.generation===active.generation){active=undefined;notify({device:{address:e.address}});}
  })
};
