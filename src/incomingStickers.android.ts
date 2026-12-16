import { useShareIntent } from 'expo-share-intent';
import type { IncomingStickers } from './incomingStickers';
export function useIncomingStickers():IncomingStickers{
  const {hasShareIntent,shareIntent,resetShareIntent}=useShareIntent({resetOnBackground:false});
  return {pending:hasShareIntent,files:(shareIntent.files||[]).map(f=>({uri:f.path,name:f.fileName||'Shared image',size:f.size,mime:f.mimeType,width:f.width,height:f.height})),clear:()=>resetShareIntent()};
}
