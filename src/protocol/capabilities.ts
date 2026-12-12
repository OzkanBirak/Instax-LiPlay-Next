import { decodeInstaxPacket } from './instaxPacket';
export type CapabilityState='unknown'|'observed'|'verified';
export type Capability='transport'|'framing'|'statusRead'|'imageUpload'|'printCommit'|'customFrameWrite'|'physicalShortcuts'|'liveView'|'remoteCapture';
/** Application-level evidence for this project; not editable by users or device names.
 * APK strings suggest Classic transport but do not establish a verified session. */
export const LIPLAY_CAPABILITIES:Readonly<Record<Capability,CapabilityState>>=Object.freeze({
 transport:'observed',framing:'observed',statusRead:'unknown',imageUpload:'unknown',
 printCommit:'unknown',customFrameWrite:'unknown',physicalShortcuts:'unknown',liveView:'observed',remoteCapture:'observed'
});
export function requireVerified(capability:Capability):void {
 if(LIPLAY_CAPABILITIES[capability]!=='verified')throw new Error('LiPlay hardware operation blocked: '+capability+' is not verified.');
}
/** All device writes are disabled in this build, even status queries. */
export function rejectUnverifiedWrite(bytes:Uint8Array):never {
 const p=decodeInstaxPacket(bytes);
 if(p.direction!=='request')throw new Error('Only request packets may be sent.');
 requireVerified('transport');
 requireVerified('framing');
 // No live writer exists even if future evidence changes the two states above.
 throw new Error('Live LiPlay commands are disabled pending operation-specific capture verification.');
}
