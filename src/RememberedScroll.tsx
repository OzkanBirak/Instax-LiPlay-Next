import React,{useRef} from 'react';
import {ScrollView,type ScrollViewProps} from 'react-native';
export type ScrollMemory=Record<string,number>;
export default function RememberedScroll({memory,slot,...props}:ScrollViewProps&{memory:ScrollMemory;slot:string}){
 const ref=useRef<React.ComponentRef<typeof ScrollView>>(null),viewport=useRef(0),content=useRef(0),restored=useRef(false);
 const restore=()=>{if(restored.current||!viewport.current||!content.current)return;restored.current=true;const y=Math.max(0,Math.min(memory[slot]||0,content.current-viewport.current));if(y)ref.current?.scrollTo({y,animated:false});};
 return <ScrollView {...props} ref={ref} scrollEventThrottle={16}
  onLayout={e=>{viewport.current=e.nativeEvent.layout.height;restore();props.onLayout?.(e);}}
  onContentSizeChange={(w,h)=>{content.current=h;restore();props.onContentSizeChange?.(w,h);}}
  onScroll={e=>{if(restored.current)memory[slot]=Math.max(0,e.nativeEvent.contentOffset.y);props.onScroll?.(e);}}/>;
}
