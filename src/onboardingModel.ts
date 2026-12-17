export const ONBOARDING_KEY='liplay-next-onboarding-v1';
export const ONBOARDING_DONE='complete';
export type TourPage={tag:string;title:string;body:string;note:string;color:string;hero:string;items:string[]};
export const TOUR_PAGES:TourPage[]=[
  {
    "tag": "WELCOME",
    "title": "Make memories\nmore yours.",
    "body": "Meet Instax LiPlay Next, an independent creative companion for the Fujifilm instax mini LiPlay.",
    "note": "Explore without connecting a camera.",
    "color": "#FFFF1E",
    "hero": "Your instant film studio",
    "items": [
      "Photo editor",
      "Frame Studio",
      "Mini Films"
    ]
  },
  {
    "tag": "PRINT STUDIO",
    "title": "Bring every\nphoto to life.",
    "body": "Import from Gallery or Files. Try 12 experimental Looks, including scene-adaptive Instax Rich Mode. Adjust intensity, compare with the original, and export a 600 × 800 PNG.",
    "note": "Filters are independent approximations, not calibrated film results.",
    "color": "#E3DDF9",
    "hero": "600 × 800",
    "items": [
      "Portrait",
      "Output with Taken Vibrancy",
      "Instax Rich Mode"
    ]
  },
  {
    "tag": "MAKE IT YOURS",
    "title": "A frame for\nevery feeling.",
    "body": "Create frames, add captions and stickers, and save your favorite designs. Set three local shortcut presets.",
    "note": "Physical shortcut updates are not enabled yet.",
    "color": "#F9E3D8",
    "hero": "Frame Studio",
    "items": [
      "Frame",
      "Sticker",
      "Caption"
    ]
  },
  {
    "tag": "MINI FILMS",
    "title": "Find your\nperfect film.",
    "body": "Explore 23 Mini film products, see packaging and example artwork, and search Amazon. Discover photography tips, too.",
    "note": "Only instax mini format. Availability varies by country.",
    "color": "#D9ECE4",
    "hero": "Mini Films",
    "items": [
      "Pastel Galaxy",
      "Monochrome",
      "Rainbow"
    ]
  },
  {
    "tag": "SOUND ARCHIVE",
    "title": "Keep the sound\nwith the moment.",
    "body": "Import a matching photo and audio file, save a verified ZIP backup, and add a new Google Drive folder QR to your composition.",
    "note": "Drive upload is experimental in a regular browser. Camera audio extraction is not enabled.",
    "color": "#DBE6F8",
    "hero": "Sound Archive",
    "items": [
      "Photo + audio",
      "ZIP backup",
      "Drive QR"
    ]
  },
  {
    "tag": "GET STARTED",
    "title": "Your next\ninstant starts here.",
    "body": "Explore freely or open the pairing guide from Devices. Android Bluetooth Classic is experimental; desktop has no native Bluetooth bridge.",
    "note": "Direct camera printing is an experimental Android HM1 3.09 trial. Hardware shortcut writes remain disabled. No permissions or account required for this tour.",
    "color": "#FFFF1E",
    "hero": "Ready to explore",
    "items": [
      "Preview mode",
      "Local editing",
      "Device guide"
    ]
  }
];
export function shouldShowOnboarding(value:string|null){return value!==ONBOARDING_DONE;}
