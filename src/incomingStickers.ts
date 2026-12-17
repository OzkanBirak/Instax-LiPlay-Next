import type { StickerInput } from './stickerModel';
export type IncomingStickers={pending:boolean;files:(StickerInput & {mime?:string})[];clear:()=>void};
export function useIncomingStickers():IncomingStickers{return {pending:false,files:[],clear:()=>{}};}
