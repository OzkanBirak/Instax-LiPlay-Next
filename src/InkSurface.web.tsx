import React,{useRef} from 'react';
import {pointFromSurface,type InkEvent} from './printAnnotations';
import type {InkSurfaceProps} from './InkSurface';
export const INK_PEN_ONLY_SUPPORTED=true;
export default function InkSurface({penOnly,onInk}:InkSurfaceProps){
 const active=useRef<number|null>(null);
 const points=(e:React.PointerEvent<HTMLDivElement>)=>{
  const bounds=e.currentTarget.getBoundingClientRect(),native=e.nativeEvent;
  const batch=typeof native.getCoalescedEvents==='function'?native.getCoalescedEvents():[];
  return (batch.length?batch:[native]).map(p=>pointFromSurface(p.clientX-bounds.left,p.clientY-bounds.top,bounds.width,bounds.height,p.pointerType==='pen'?p.pressure||0.05:0.5,p.pointerType==='pen'?Math.atan(Math.hypot(Math.tan(p.tiltX*Math.PI/180),Math.tan(p.tiltY*Math.PI/180)))/(Math.PI/2):undefined));
 };
 const finish=(e:React.PointerEvent<HTMLDivElement>,cancel=false)=>{if(active.current!==e.pointerId)return;active.current=null;onInk({phase:cancel?'cancel':'end',points:[]});};
 return <div data-testid="ink-surface" aria-label="Draw on print" style={{position:'absolute',inset:0,touchAction:'none',userSelect:'none',cursor:'crosshair'}}
  onPointerDown={e=>{if(active.current!==null||(e.button!==0&&!(e.pointerType==='pen'&&e.button===5))||(penOnly&&e.pointerType!=='pen'))return;e.preventDefault();active.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);onInk({phase:'start',points:points(e),eraser:e.pointerType==='pen'&&(e.button===5||(e.buttons&32)!==0)});}}
  onPointerMove={e=>{if(active.current===e.pointerId)onInk({phase:'move',points:points(e)});}}
  onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}
  onContextMenu={e=>e.preventDefault()}/>;
}
