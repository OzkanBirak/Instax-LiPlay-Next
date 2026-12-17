// Presentation only: HM1 3.09 delivers landscape 160 × 120 JPEGs;
// the user's camera is normally held upright. Never mutate the JPEG bytes.
export type PreviewRotation=0|90|180|270;
export const DEFAULT_PREVIEW_ROTATION:PreviewRotation=90;
export const rotatePreview=(angle:PreviewRotation):PreviewRotation=>((angle+90)%360) as PreviewRotation;
export const previewAspectRatio=(angle:PreviewRotation):number=>angle%180===0?4/3:3/4;

/** Center the unrotated landscape image so its rotated bounds fit inside the
 * measured finder, including split/tabletop layouts. A rotate transform alone
 * would clip the image or introduce letterboxing using the wrong aspect. */
export function previewImageGeometry(width:number,height:number,angle:PreviewRotation){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return null;
 const ratio=previewAspectRatio(angle);
 const displayWidth=Math.min(width,height*ratio),displayHeight=displayWidth/ratio;
 const quarterTurn=angle%180!==0;
 const imageWidth=quarterTurn?displayHeight:displayWidth;
 const imageHeight=quarterTurn?displayWidth:displayHeight;
 return {width:imageWidth,height:imageHeight,left:(width-imageWidth)/2,top:(height-imageHeight)/2,rotate:`${angle}deg`};
}
