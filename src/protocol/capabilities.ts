import { decodeInstaxPacket } from './instaxPacket';
export type CapabilityState='unknown'|'observed'|'verified';
export type Capability='transport'|'framing'|'statusRead'|'imageUpload'|'printCommit'|'customFrameWrite'|'physicalShortcuts'|'liveView'|'remoteCapture'|'imageReceive'|'audioRead'|'mediaDatabase'|'nativeQr'|'usbMedia';
/** Application-level evidence for this project; not editable by users or device names.
 * APK, community and firmware strings corroborate subsystems but do not establish a verified session. Observed alone is not permission to send arbitrary commands. HM1 status has a separate narrow capture-backed diagnostic. */
export const LIPLAY_CAPABILITIES:Readonly<Record<Capability,CapabilityState>>=Object.freeze({
 transport:'observed',framing:'observed',statusRead:'observed',imageUpload:'observed',
 printCommit:'observed',customFrameWrite:'observed',physicalShortcuts:'observed',liveView:'observed',remoteCapture:'observed',imageReceive:'unknown',audioRead:'observed',mediaDatabase:'observed',nativeQr:'observed',usbMedia:'unknown'
});
export function requireVerified(capability:Capability):void {
 if(LIPLAY_CAPABILITIES[capability]!=='verified')throw new Error('LiPlay hardware operation blocked: '+capability+' is not verified.');
}
/** Generic writes remain disabled. The separately scoped HM1 read-only diagnostic never calls this raw API. */
export function rejectUnverifiedWrite(bytes:Uint8Array):never {
 const p=decodeInstaxPacket(bytes);
 if(p.direction!=='request')throw new Error('Only request packets may be sent.');
 requireVerified('transport');
 requireVerified('framing');
 // No live writer exists even if future evidence changes the two states above.
 throw new Error('Live LiPlay commands are disabled pending operation-specific capture verification.');
}
