// Read-only media inspection. Filename matches are hints, never proof of capture identity.
export function dcfPairHint(photo:string,sound:string):'matching-stem'|'different-stem'|'unknown'{
 const p=/^(DSCF[0-9]{4})\.jpe?g$/i.exec(photo),s=/^(DSCF[0-9]{4})\.wav$/i.exec(sound);
 return !p||!s?'unknown':p[1].toUpperCase()===s[1].toUpperCase()?'matching-stem':'different-stem';
}
export type WaveInfo={formatTag:number;channels:number;sampleRate:number;byteRate:number;blockAlign:number;bitsPerSample:number;dataBytes:number;pcmDurationSeconds:number|null};
export function inspectWave(bytes:Uint8Array):WaveInfo{
 const fail=()=>{throw Error('Invalid or unsupported RIFF/WAVE structure.');};
 if(bytes.length<12||bytes.length>32*1024*1024)throw Error('Invalid WAV size.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),tag=(p:number)=>String.fromCharCode(...bytes.subarray(p,p+4));
 if(tag(0)!=='RIFF'||tag(8)!=='WAVE'||d.getUint32(4,true)+8!==bytes.length)return fail();
 let fmt:Omit<WaveInfo,'dataBytes'|'pcmDurationSeconds'>|null=null,dataBytes:number|null=null,p=12,count=0;
 while(p<bytes.length){
  if(++count>4096||p+8>bytes.length)return fail();
  const name=tag(p),n=d.getUint32(p+4,true),start=p+8,end=start+n,next=end+(n%2);
  if(next>bytes.length)return fail();
  if(name==='fmt '){
   if(fmt||n<16)return fail();
   fmt={formatTag:d.getUint16(start,true),channels:d.getUint16(start+2,true),sampleRate:d.getUint32(start+4,true),byteRate:d.getUint32(start+8,true),blockAlign:d.getUint16(start+12,true),bitsPerSample:d.getUint16(start+14,true)};
   if(!fmt.formatTag||!fmt.channels||!fmt.sampleRate||!fmt.byteRate||!fmt.blockAlign)return fail();
  }else if(name==='data'){if(dataBytes!==null||!n)return fail();dataBytes=n;}
  p=next;
 }
 if(!fmt||dataBytes===null)return fail();
 let pcmDurationSeconds:number|null=null;
 if(fmt.formatTag===1){
  if(![8,16,24,32].includes(fmt.bitsPerSample)||fmt.blockAlign!==fmt.channels*fmt.bitsPerSample/8||fmt.byteRate!==fmt.sampleRate*fmt.blockAlign||dataBytes%fmt.blockAlign)return fail();
  pcmDurationSeconds=dataBytes/fmt.byteRate;
 }
 return {...fmt,dataBytes,pcmDurationSeconds};
}
// Treat existing Sound Print URLs as opaque lookup keys, not as a decoded DBIndex.
export function legacySoundUrl(value:string):string{
 const url=value.trim();
 if(url.length>1024||!/^https:\/\/sound\.instax\.(?:com|cn)\/[A-Za-z0-9._~!$&'()*+,;=:@%/?#-]+$/.test(url)||/%(?![0-9a-f]{2})/i.test(url))throw Error('Paste the original HTTPS Fujifilm Sound Print QR URL.');
 return url;
}
