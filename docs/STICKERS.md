# Sticker integrations

## Supported workflow

Instax LiPlay Next uses authorized static image files, not the private databases or messaging credentials of Telegram, WhatsApp or Samsung. The library is accessible from the smile icon in the Print Editor, Frame Studio > Sticker Library, and Settings > Application Modules.

- Telegram: use Save File As on an accessible static sticker in Telegram Desktop when available, or an authorized export of your own files. Telegram static stickers are WebP/PNG, vector animation is TGS, video stickers are WebM. Export an animation to a still PNG using a trusted editor before importing. The app does not log in to Telegram, query saved packs, or retrieve a pack from an addstickers URL.
- WhatsApp: official sticker pack artwork is WebP. WhatsApp's documented third-party ContentProvider is for providing packs TO WhatsApp, not reading the user's personal stickers. On Android, the commonly accessible media directory is Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Stickers (community guidance, varies by installation). Use the system picker or copy selected files to Downloads using My Files. WhatsApp Business and older versions have different paths. On desktop, use Save image as for a sticker when the client offers it, or export authorized media. Not all favorites or packs exist in accessible shared storage.
- Samsung: open Gallery, long-press an object in a supported image, then use Image Clipper's Save as image or Share when available. Import the saved image via Files or Gallery. Samsung Keyboard-only and private Gallery sticker collections do not have a documented public enumeration interface for this app. A flattened JPEG will keep its background; PNG/WebP alpha is preserved.
- Android share sheet: expo-share-intent 5.x is compatible with SDK 54. The app registers single and multiple image SEND intents (including WebP MIME variants via image/*). The user must explicitly approve the shared image import or discard it. Only local file/content URIs are accepted. It works only when the sending app actually provides an image file. A URL, text, private URI that cannot be read, or keyboard-only sticker is not sufficient. Rebuild the native app: npm install; npx expo prebuild --platform android; npx expo run:android. Expo Go cannot load this native integration. iOS share extension is disabled. Windows/Linux use Files/Gallery browser picker, not Android intents.

## Samsung Keyboard and Galaxy Store sticker packs

In an Android native build, open Sticker Library > Import from Samsung Keyboard, tap the dedicated input field, open the active keyboard's sticker panel, and select one installed sticker. Samsung Keyboard is expected to deliver supported images through Android Commit Content (API 25+; AndroidX compatibility wrapper). The receiver does not read Sticker Center's database, enumerate installed packs, access a private content provider without an explicit grant, or install a keyboard. Other keyboards that support image commit can use this field too. Source labels are user-selected. Galaxy Store packs that send only text, links, unsupported formats or proprietary content may not work; use the existing file/share workflow if available.

The local Expo module requests temporary URI access only when the keyboard grants it and copies at most 8 MiB into app-private cache on a worker thread, then releases permission. Only content:// images committed to the focused receiver are accepted. The user reviews the result and explicitly saves a selected still; closing or cancelling discards temporary files. Existing normalized PNG persistence, duplicate checking, frame preset references and print export are reused. No cloud transfer or account credentials are involved.

A bounded GIF decoder samples up to eight times using Android Movie (deprecated API, device compatibility pending). Animated WebP is parsed using the RIFF ANMF structure and decoded frame by frame, compositing on the declared background with blend/disposal flags. It presents up to eight representative frame indices, with timestamps, and saves only the chosen PNG. Limits: 8 MiB input, 1024 x 1024 animation canvas, 120 frames, 15 seconds; stills use existing 4096-pixel/16-megapixel checks. No playback or exact color-managed linear blending is claimed. APNG, TGS, WebM, and other formats are not converted. The frame picker is currently limited to the native keyboard receive route.

Rebuild Android using npm install, npx expo prebuild --platform android, then npx expo run:android. Expo Go cannot load the module; web/Electron and iOS retain file import. Test with Samsung 3D Emojis, Sloth, Watercolor Heart, Alphabet Neon, and 2.5D Animated Emoji on a real Galaxy device. Also test cancellation, inaccessible URI, huge or malformed image, GIF/WebP alpha and disposal, repeat imports and final 600 x 800 export. The Android native module CI prebuilds the project, checks Expo autolinking and compiles the receiver Kotlin sources. Native compilation and hardware behavior are separate checks; do not infer support for every pack.

## Storage and rendering

The library accepts up to 12 files per selection and 120 saved assets. Each input is limited to 8 MB, 4096 pixels per dimension and 16 megapixels. File signatures and dimensions are checked before decoding. APNG and animated WebP are rejected; TGS, WebM, GIF and unsupported types require conversion. Native and browser decoders normalize accepted stills to a transparent 512 x 512 PNG, centered without stretching. Original JPEG opacity is retained. SHA-256 of original bytes deduplicates identical source files, including across source labels. No network media downloads or messaging access tokens are used.

Android stores PNGs in application documents, with metadata in AsyncStorage; web/Electron saves PNG data URIs in the local storage-backed library index, capped at 3 million characters to limit quota pressure. Files persist across normal restarts, not uninstall or cleared site data. Source labels are selected by the user, not authenticated sender identities. The selected image can be placed repeatedly as independent layers; existing position, size and removal controls apply. Saved frame presets store asset IDs and layout, not temporary file paths. Removal is blocked while an asset is referenced by a current layer or a saved frame. Hardware shortcut uploads remain disabled.

The web export draws the square sticker layer inside the image area, with transparent margins and clipping. Android uses the existing native view-shot pipeline. An unreadable sticker causes export to fail instead of silently omitting it. The existing Sound Archive QR is rendered above sticker layers. The app does not redistribute third-party sticker artwork; use images you own or are permitted to use.

## Verification

Offline unit tests cover signature checks, animation rejection, oversized dimensions, hashing, layout, index validation and source wiring. Device acceptance: on a Galaxy phone, try Samsung Gallery Image Clipper Share and Save as image; choose two WhatsApp static WebP files from My Files; import a Telegram desktop WebP; reject animated WebP/TGS; restart app, reopen a saved frame, compare transparent edges and aspect ratio in 600 x 800 PNG; check Android cold/warm share intent, multiple images, discard and revoked URI permissions; test browser/Electron imports and storage quota. No real device or messaging account was used during implementation.

## References

- [Telegram stickers](https://core.telegram.org/stickers)
- [Telegram sticker API](https://core.telegram.org/api/stickers)
- [Telegram Desktop save file discussion](https://github.com/telegramdesktop/tdesktop/issues/6276)
- [WhatsApp sticker developer repository](https://github.com/WhatsApp/stickers)
- [WhatsApp Android sticker developer documentation](https://github.com/WhatsApp/stickers/blob/main/Android/README.md)
- [WhatsApp media directory guide (community)](https://www.popsci.com/story/diy/export-whatsapp-stickers-to-telegram/)
- [Samsung custom stickers](https://www.samsung.com/us/support/answer/ANS10003677/)
- [Samsung Image Clipper](https://r2.community.samsung.com/t5/CamCyclopedia/Image-Clipper/ba-p/13831421)
- [Android receiving shared data](https://developer.android.com/training/sharing/receive)
- [Expo Share Intent](https://github.com/achorein/expo-share-intent)
- [Expo Share Intent 5.0.0 reference](https://github.com/achorein/expo-share-intent/tree/v5.0.0)
- [Expo document picker](https://docs.expo.dev/versions/latest/sdk/document-picker/)
- [Expo image manipulator](https://docs.expo.dev/versions/latest/sdk/imagemanipulator/)

## Keyboard references

- [Samsung Sticker Center](https://galaxystore.samsung.com/detail/com.samsung.android.stickercenter)
- [Android image keyboard support](https://developer.android.com/develop/ui/views/touch-and-input/image-keyboard)
- [AndroidX InputConnectionCompat](https://developer.android.com/reference/androidx/core/view/inputmethod/InputConnectionCompat)
- [Android Receive Rich Content](https://developer.android.com/develop/ui/views/receive-rich-content)
- [Expo local native modules](https://docs.expo.dev/workflow/customizing/)
- [Expo Modules API](https://docs.expo.dev/modules/module-api/)
- [Android Movie API](https://developer.android.com/reference/android/graphics/Movie)
- [WebP RIFF container specification](https://developers.google.com/speed/webp/docs/riff_container)
