# Gallery

Gallery is an Expo SDK 54 screen within the existing workspace, not a replacement camera protocol. Open it from mobile navigation, the desktop rail, or Settings. The two pages are independently scrollable; swipe horizontally across the photo area or tap the Instax / Device photos tab. A full-screen viewer supports swipe, two-finger zoom, pan, explicit previous/next and zoom controls, image details and opening an original in Print Studio.

## Media ingestion and provenance

- **Transferred prints:** use the supported camera/official app's Transfer Printed Images to Phone workflow, then choose its resulting files or share them to Instax LiPlay Next on Android. Explicitly choose transferred prints; only this confirmed flow adds Printed and Transferred indicators. No filename is taken as evidence that a photo was printed.
- **Edited photos:** import original files or choose an accessible device photo and use Import edited. Finished PNGs from Print Studio's Save Photo also enter Gallery automatically; the original import is never modified.
- **Recorded sound:** restore a Sound Archive ZIP (existing manifest and SHA-256 validation), or attach an original audio file to a photo after confirming the association. Saving/restoring a Sound Archive in Settings also adds its original media to Gallery. Multiple distinct recordings are retained. Playback, seeking, and original audio export are local; playback support depends on the platform's codecs. Existing Fujifilm Sound Print URLs remain opaque and are not scraped.
- **Device library:** the native page requests photo-only permission after an explicit action, honors limited photo access, uses a paged MediaLibrary query, and refreshes on changes and app foreground. It does not copy images unless the user imports them. Browser/Electron cannot enumerate an OS-wide library; use the file picker instead.

## Storage and performance

Native original media is stored under the app-private document directory gallery-v1. The browser uses IndexedDB Blobs. Per-photo metadata is stored under a versioned AsyncStorage key; the photo's SHA-256 is its identity, duplicate imports merge status flags and retain distinct audio and archive manifests. Original file contents, names, embedded metadata, capture-time provenance, and available dimensions/library times are retained. File modification and library creation times are not treated as confirmed camera capture times. Original audio and images can be exported from the viewer. The app storage is private to this installation, not an independent backup; app data clearing or browser storage eviction can remove it. Android's scoped storage may redact metadata the OS does not grant access to.

Files are imported sequentially (64 MiB per image, 32 MiB per audio; Sound Archive limits are unchanged). Supported image containers are JPEG, PNG, WebP, HEIC/HEIF, GIF, BMP and AVIF, subject to device decoder support. Header checks reject obvious mismatches without decoding full-size images. A virtualized adaptive grid uses Expo Image caching, resizing and recycling. The original is preserved even if a platform decoder cannot display it. No full-size thumbnail data is added to AsyncStorage.

The screen uses expressive rounded containment, contrast-aware tonal palettes, accessible controls, Android 12+ system color resources and light/dark theme selection. Reduced-motion preference suppresses page springs and modal transitions; native haptics acknowledge selection and completed operations. The camera illustrations are the project's supplied SVGs. The gallery follows the existing adaptive single-area fold policy, including tablets and landscape.

## Hardware boundary

The repository's capability gate currently marks media database and audio commands observed, not verified. This is deliberately unchanged. Gallery has no raw RFCOMM writer, guessed opcodes, or automatic download from the camera or Fujifilm servers. A future hardware receiver must establish validated transport/framing, camera media identity, bounded transfers and integrity verification before publishing original bytes through the storage API. Camera transfer progress is not simulated; current progress reports actual local batch imports. Test with a real LiPlay before enabling any new hardware operation.

## Validation checklist

Automated:
- npm run typecheck
- npm run test:gallery (storage identity/provenance, exact bytes, archive pairing, bounded file selection, gesture thresholds)
- npm run build:web
- npm run test:gallery-browser (requires Playwright Chromium and a server on localhost:4173 serving dist)

On a physical Android device or emulator, use a fresh install:
1. Open Gallery, swipe both directions, then scroll vertically; verify the tabs correctly track the page. Verify on compact, landscape, tablet, and a folded device.
2. Deny photo access, then grant selected-only access and expand it; confirm only accessible images are listed. Revoke access and resume app. On web see the file-picker fallback.
3. Import two transferred photos; repeat an import as edited and verify one card with all appropriate icons. Confirm the full original exports and EXIF.
4. Open a Sound Archive ZIP, play and seek audio, switch images and close the viewer; playback must stop. Attach a second confirmed recording and export its original. Verify errors for unsupported/corrupt or missing media.
5. Share image(s) from the official app or Android photo gallery; choose the Gallery import rather than sticker import. Confirm the share stays unsaved until approved.
6. Save a Print Studio composition, return to Gallery, terminate/restart the app and verify all records and originals remain.
7. Verify light, dark, wallpaper-derived colors on Android 12+, reduced motion, TalkBack labels, 48dp touch targets, and haptics.
8. Test real camera transfer separately; direct media/audio extraction remains blocked and is not part of current verified functionality.
