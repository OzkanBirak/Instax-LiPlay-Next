import type { StickerInput } from './stickerModel';
export type IncomingStickers={pending:boolean;files:(StickerInput&{mime?:string;width?:number|null;height?:number|null})[];clear:()=>void};
export function useIncomingStickers():IncomingStickers{return {pending:false,files:[],clear:()=>{}};}
