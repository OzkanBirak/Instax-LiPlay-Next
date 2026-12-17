import {useAppTheme,type ThemePalette} from '../AppTheme';
export type GalleryPalette=ThemePalette;
export function useGalleryPalette():GalleryPalette{return useAppTheme().palette;}
