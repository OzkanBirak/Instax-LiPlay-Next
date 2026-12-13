// Original educational copy, based on official LiPlay specifications and general photography practice.
export type PhotographyTip={id:string;category:string;title:string;body:string};
export const PHOTOGRAPHY_TIPS:readonly PhotographyTip[]=[
  {
    "id": "exposure",
    "category": "Exposure",
    "title": "Find the right exposure",
    "body": "Experiment with exposure compensation on your instax mini LiPlay for more balanced lighting. Try +1/3 EV for a dark subject or -1/3 EV if bright areas lose detail."
  },
  {
    "id": "exposure-reset",
    "category": "Exposure",
    "title": "Start fresh",
    "body": "Return exposure compensation to 0 EV when the lighting changes. Adjust it again only if the new scene needs it."
  },
  {
    "id": "backlight",
    "category": "Lighting",
    "title": "Balance a bright background",
    "body": "When a bright sky makes a face look dark, try a small positive exposure adjustment or move your subject into softer, more even light."
  },
  {
    "id": "window",
    "category": "Lighting",
    "title": "Use window light",
    "body": "Place your subject beside a window and turn them slightly toward the light for softer portraits and more natural shadows."
  },
  {
    "id": "shade",
    "category": "Lighting",
    "title": "Find open shade",
    "body": "On a sunny day, photograph people in open shade to reduce harsh facial shadows and squinting."
  },
  {
    "id": "flash-range",
    "category": "Flash",
    "title": "Stay within flash range",
    "body": "The LiPlay flash is rated for approximately 50 cm to 1.5 m. Move closer to your subject rather than relying on the flash to light a distant scene."
  },
  {
    "id": "flash-fill",
    "category": "Flash",
    "title": "Try fill flash",
    "body": "For a nearby subject in strong backlight, experiment with Forced Flash to brighten the face. Check the LCD before printing."
  },
  {
    "id": "flash-off",
    "category": "Flash",
    "title": "Keep the atmosphere",
    "body": "Try Suppressed Flash when ambient light is part of the mood. Steady the camera on a solid surface in dim conditions."
  },
  {
    "id": "focus",
    "category": "Focus",
    "title": "Focus before you shoot",
    "body": "Half-press the shutter to focus on your subject before taking the photo. If focus fails, change your distance or aim at a clearer detail."
  },
  {
    "id": "closeup",
    "category": "Focus",
    "title": "Get close, not too close",
    "body": "The LiPlay can focus from approximately 10 cm. Leave a little extra room for close-ups and check that the important detail is sharp."
  },
  {
    "id": "steady",
    "category": "Focus",
    "title": "Hold it steady",
    "body": "Support the camera with both hands and press the shutter gently, especially indoors or at night."
  },
  {
    "id": "timer-two",
    "category": "Composition",
    "title": "Reduce camera shake",
    "body": "Set the 2-second self-timer when the camera is resting securely on a table or stand to reduce movement from pressing the shutter."
  },
  {
    "id": "timer-ten",
    "category": "Composition",
    "title": "Get into the group photo",
    "body": "Use the 10-second self-timer and arrange everyone in the frame before starting the countdown."
  },
  {
    "id": "selfie",
    "category": "Composition",
    "title": "Compose with the selfie mirror",
    "body": "Use the front selfie mirror to check your position before taking a self-portrait. Keep your fingers away from the lens."
  },
  {
    "id": "edges",
    "category": "Composition",
    "title": "Leave breathing room",
    "body": "Leave some space around faces and important details so that your subject still fits comfortably when composed for Mini film."
  },
  {
    "id": "background",
    "category": "Composition",
    "title": "Simplify the background",
    "body": "Try a clean wall or an uncluttered backdrop. A simple background helps the main subject stand out on a small instant print."
  },
  {
    "id": "angle",
    "category": "Composition",
    "title": "Change your perspective",
    "body": "Try shooting a familiar subject from eye level, a lower angle, or a slightly different distance before choosing your favorite photo."
  },
  {
    "id": "preview",
    "category": "Printing",
    "title": "Choose before you print",
    "body": "Review your digital photo on the LiPlay LCD before using a sheet of film. Check focus, brightness and the composition first."
  },
  {
    "id": "contrast",
    "category": "Printing",
    "title": "Make small editing changes",
    "body": "Avoid pushing brightness or saturation too far when preparing a print. A modest adjustment can keep highlights and skin tones looking natural."
  },
  {
    "id": "film",
    "category": "Film Care",
    "title": "Use the correct film",
    "body": "Choose instax mini film for the LiPlay. SQUARE and WIDE cartridges are not compatible."
  },
  {
    "id": "film-door",
    "category": "Film Care",
    "title": "Protect your remaining film",
    "body": "Do not open the film door while unexposed film remains in the cartridge. Keep the film compartment closed until the pack is finished."
  },
  {
    "id": "film-print",
    "category": "Film Care",
    "title": "Let the print develop",
    "body": "Allow the print to develop naturally. Avoid bending, squeezing or shaking it while the image appears."
  },
  {
    "id": "storage",
    "category": "Camera Care",
    "title": "Back up the original photos",
    "body": "Copy important digital photos from your camera to another storage location. A physical print is not a substitute for a digital backup."
  },
  {
    "id": "clock",
    "category": "Camera Care",
    "title": "Check the camera clock",
    "body": "Keep the camera date and time accurate so your photos can be organized by when they were taken."
  },
  {
    "id": "lens",
    "category": "Camera Care",
    "title": "Check your lens",
    "body": "Before a shoot, check for fingerprints on the lens and gently clean it with a suitable lens cloth if needed."
  },
  {
    "id": "frames",
    "category": "Creativity",
    "title": "Try a frame after composing",
    "body": "Leave extra room around the subject when experimenting with decorative frames, so the design does not cover faces or important details."
  },
  {
    "id": "sound",
    "category": "Creativity",
    "title": "Capture the atmosphere",
    "body": "Try recording a short sound to go with a meaningful photo using the LiPlay sound feature. Keep your own accessible backups of important recordings."
  },
  {
    "id": "film-choice",
    "category": "Creativity",
    "title": "Match the film to the mood",
    "body": "Use a classic white border for a timeless look or try a patterned Mini film for a more playful composition."
  },
  {
    "id": "exposure-range",
    "category": "Exposure",
    "title": "Fine-tune the light",
    "body": "The instax mini LiPlay offers exposure compensation from -2 EV to +2 EV in 1/3 EV steps. Start with a small adjustment and review the LCD before printing."
  },
  {
    "id": "white-balance",
    "category": "Lighting",
    "title": "Look for consistent light",
    "body": "When possible, avoid mixing warm indoor bulbs with cool daylight. Moving your subject closer to one light source can help colors look more consistent."
  },
  {
    "id": "silhouette",
    "category": "Exposure",
    "title": "Make a silhouette",
    "body": "Position your subject in front of a bright sky or window, then try a small negative exposure adjustment to emphasize the outline. Review the result before printing."
  },
  {
    "id": "flash-obstruction",
    "category": "Flash",
    "title": "Keep the flash clear",
    "body": "Check that your fingers or camera strap do not cover the flash or lens. This is especially important when shooting vertically or holding the LiPlay for a selfie."
  },
  {
    "id": "portrait-distance",
    "category": "Composition",
    "title": "Choose a flattering distance",
    "body": "Step back a little for portraits instead of holding the camera very close to a face. Use the LCD to check the framing and keep important features away from the edges."
  },
  {
    "id": "print-handling",
    "category": "Film Care",
    "title": "Handle prints by the border",
    "body": "Hold a freshly ejected Mini print gently by its border. Let it develop without pressing or rubbing the image area."
  },
  {
    "id": "print-selection",
    "category": "Printing",
    "title": "Save film for your favorites",
    "body": "Take a few different digital compositions, then review them on the camera LCD. Print the one with the best expression, focus and lighting rather than every attempt."
  },
  {
    "id": "sound-quiet",
    "category": "Creativity",
    "title": "Record a clearer memory",
    "body": "When recording sound with the LiPlay, move away from loud background noise and avoid rubbing the microphone area. Keep a backup of your accessible original recording."
  }
];
export const TIPS_STORAGE_KEY='liplay-next-photography-tips-v1';
export type TipsPreference={enabled:boolean;nextIndex:number};
export function readTipsPreference(raw:string|null):TipsPreference {
  try {
    const p=JSON.parse(raw||'null');
    if(p&&typeof p.enabled==='boolean'&&Number.isSafeInteger(p.nextIndex)&&p.nextIndex>=0)
      return {enabled:p.enabled,nextIndex:p.nextIndex%PHOTOGRAPHY_TIPS.length};
  }catch{}
  return {enabled:false,nextIndex:0};
}
export function takeNextTip(p:TipsPreference):{tip:PhotographyTip|null;preference:TipsPreference}{
  if(!p.enabled)return {tip:null,preference:p};
  const index=p.nextIndex%PHOTOGRAPHY_TIPS.length;
  return {tip:PHOTOGRAPHY_TIPS[index],preference:{enabled:true,nextIndex:(index+1)%PHOTOGRAPHY_TIPS.length}};
}
