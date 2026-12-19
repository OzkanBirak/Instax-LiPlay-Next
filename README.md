# Instax LiPlay Next

See the [SDK 58 migration and native verification report](docs/SDK58.md) before updating an installed development build.

An independent React Native + Expo app for Android, with React Native Web and Electron desktop interfaces for Windows and Linux.

> **Prototype status:** Android includes binary RFCOMM, a physically tested read-only status path and capture-backed experimental HM1 3.09 live preview and digital shutter/post-view; Linux Electron also offers a one-shot status read, but the official-app HM1 3.09 direct-print capture and successful physical print support an experimental Android-only Print Studio flow now physically demonstrated by the owner. An official-app capture also supports an experimental single-slot printed-photo retrieval trial, now owner-reported working in Next (corrected view orientation awaits confirmation). Hardware shortcut protocols remain unverified.

## About the project

Instax LiPlay Next is an independent, community-driven companion app for the FUJIFILM instax mini LiPlay. It explores camera connectivity and creative instant-film editing while keeping experimental or unverified hardware commands disabled.

The application currently includes a 600 × 800 print-composition workspace, twelve independently developed experimental Looks, photo and sticker import, custom frames, locally saved camera profiles, three local shortcut assignments, and a feedback and bug reporting panel. Android Bluetooth Classic has a physical HM1 3.09 status validation and a physically demonstrated experimental live preview, digital shutter, post-view retrieval and Gallery save; Linux Electron has a read-only status diagnostic awaiting physical validation; regular web and Windows remain UI-only for Classic Bluetooth. Experimental Android direct printing and single-slot printed-photo retrieval are available for HM1 3.09 only; archive browsing, actual hardware shortcut updates, USB/MTP transfer, and physical film color calibration remain unavailable or unverified.

Users can find this same overview in **Settings > About Instax LiPlay Next**. The separate **Camera Specifications** and **Acknowledgements & Sources** panels provide device research, third-party credits and licenses. This project is not affiliated with or endorsed by Fujifilm, Google, or Snapseed.

## First-launch onboarding

Six English screens introduce the independent app, Print Studio, frames and stickers, Mini Films, Sound Archive, and experimental camera connectivity. Continue, Back, Skip and Get started work without requesting camera permissions or account authorization. Completion or Skip is saved locally using a versioned AsyncStorage key; Settings > Preferences > Show onboarding reopens the tour. The editable [Figma design](https://www.figma.com/design/CkgeXAoO2GaYFdu7bWkjHv) includes click-through navigation and an illustrative home destination.

## Appearance and personalization

Open **Settings → Appearance** to choose **Auto Dynamic** (local-calendar seasons, including orange in October and red in December), **Material You 3: Expressive** (Android 12+ system color palette; a tonal fallback elsewhere), or **Custom color** (eight hues, vivid or pastel). Choose System, Light, or Dark independently. Preferences persist locally and apply to Gallery, the camera screens, settings, and onboarding. Google Sans Flex is bundled using Expo's font package. Spring transitions honor the device's reduced-motion preference; photo/film composition colors remain independent. See [the theme guide](docs/THEMING.md).

## Installation and development

Use Node.js 22 and npm. Android development requires an Android toolchain and a custom development build containing the native Bluetooth Classic module; **Expo Go does not provide that third-party module.**

```bash
npm install
npx expo run:android
npm run web
npm run desktop
```

The desktop command starts the Expo web server and opens an Electron window. Linux Electron includes a restricted one-shot RFCOMM status diagnostic; Windows has no Classic bridge.

## Handwriting & Date Stamp

Print Studio includes an opt-in drawing surface for pen, touch and mouse input. Web/Electron uses Pointer Events (Windows Ink, Wacom and compatible iPad browsers); Android native builds use MotionEvent stylus pressure and historical samples. Native iOS uses a single-touch fallback with force when exposed. Pen-only mode is available on Android and web. Four timestamp styles, three date/time modes, four date formats, corner placement, adjustable size and a transparent style with 50% default opacity are included. Original JPEG EXIF capture time is used when available; otherwise select current time or enter a manual timestamp. Shared canonical 600 x 800 geometry keeps handwriting and date stamps independent of input photo resolution and screen layout. The final PNG composites annotations at output resolution and protects Sound Archive QR codes. Android HM1 3.09 Direct Printing uses a separately reviewed JPEG of this composition; the owner confirmed one successful physical Next print. See [annotation documentation](docs/PRINT_ANNOTATIONS.md).

## Capture dates and Save Photo

Automatic date stamps use original EXIF DateTimeOriginal for imported LiPlay and device photos, the confirmed Sound Archive capture time, or the device clock recorded at the remote demo shutter. The date stamp is enabled automatically for remote demo compositions. Files without capture metadata use an available device photo library date (only with existing permission), a labeled picker modification date or device import time; explicit LiPlay imports with no original capture timestamp require user input. Device camera capture uses EXIF or the device clock at capture return. Current time and manual override are available. Save Photo exports the fully edited 600 x 800 PNG to browser downloads or the native photo library; Share PNG is a separate native action. Original files are never overwritten. Experimental HM1 post-view saves use the phone shutter-attempt time as a source date, not verified camera EXIF.

## Android adaptive quality target

Tier 1 is the target, not a certification. The audit adds medium-window navigation, 48-unit core controls, adaptive film grids, remote preview and control separation, in-session scroll restoration, browser keyboard shortcuts and single-image drop import, a stroke eraser and tilt-based shading. See [Android adaptive quality audit and device acceptance matrix](docs/ANDROID_ADAPTIVE_QUALITY.md). Native recreation, external input, camera/audio continuity, multi-instance and Play listing evidence remain release gates.

## Adaptive workspace

The app uses available window dimensions instead of a simulated 420-pixel phone frame. Compact windows show a scrolling editor; windows at least 600 logical units wide show independently scrolling tools beside a persistent preview. Larger desktop and tablet windows provide a navigation rail where space permits. Android orientation is unlocked and system safe areas are respected. Native Android builds use AndroidX WindowManager: horizontal half-open (tabletop/Flex mode) puts the preview above the hinge and all editor controls below; vertical folding features use two panes with a swap button adjacent to the center. The unfolded inner display also uses a width-based side-by-side layout when no folding feature is reported. Editor state is shared while resizing or swapping. Unsupported devices fall back to window-size adaptation. A Chromium CI smoke test checks rendered desktop, tablet and compact layouts, swapping, caption retention and PNG dimensions. See [adaptive layout implementation and test matrix](docs/ADAPTIVE_LAYOUT.md).

## Photography Tips

Enable **Settings > Preferences > Show photography tips on startup** to show an English LiPlay tip on Home after launch. The feature is off by default. The 36 offline tips rotate in order across launches without immediate repetition until the catalogue wraps. A category and catalogue position are shown on the card. Next tip advances manually; Got it or the close icon dismisses the current card without disabling future tips. Enabling the preference also prepares a tip for the current session when returning to Home. The preference and rotation position are saved locally using AsyncStorage. No notifications, timers, network access, or camera commands are needed.

The tips cover exposure compensation, lighting, flash, focus, composition, printing, film care, camera care and creative sound/frame use. Device-specific settings are based on [official specifications](https://www.instax.com/mini_liplay/en/spec/), [official user manuals](https://www.instax.com/mini_liplay/en/support/manuals/) and [usage guidance](https://www.instax.com/mini_liplay/en/support/howtouse/); the educational suggestions are original copy rather than manufacturer promises.

## Mini Films

Settings > Mini Films lists all 23 Mini products in the supplied Fujifilm US catalogue (18 film designs including White 2-Pack, and five multipacks). Rounded Material 3 Expressive-inspired cards open a responsive details modal with official packaging, independently summarized descriptions, exposure counts, film dimensions, and a Purchase button that opens an encoded Amazon.com search for that exact Mini film. SQUARE and WIDE are excluded. No affiliate ID or automatic checkout is used. The supplied HTML (12 December 2026) and PDF (13 December 2026, pages 1-3) agree on all 23 products. The PDF contains 600 x 400 packaging artwork with example prints, not standalone test photos. Product-specific packaging and example crops enlarge the relevant artwork without altering its aspect ratio. A retry button handles failed image loads. Official image URLs require internet by default. An optional local artwork manifest (`src/miniFilmLocalArtwork.ts`) can reference user-provided 600 x 400 images under `assets/mini-films/` for offline use; the personal artwork pack must be installed locally and the app rebuilt. No manufacturer image files are redistributed by the repository. See [catalogue artwork documentation](docs/MINI_FILM_ARTWORK.md).

## Bluetooth Classic read-only status (experimental)

After normal pairing, open Devices > Connect > Read camera status in a rebuilt Android native app. On Nobara/Linux, use the Electron status panel with a paired camera address and SDP-confirmed channel, or `python3 tools/liplay_status.py --help`. The supplied Galaxy capture establishes framing and query/reply pairs for FUJIFILM HM1 firmware 3.09. The diagnostic reports identity, image dimensions/limit and raw battery/film codes; it deliberately does not display a battery percentage or guarantee film count. Android status was successfully tested on Galaxy A55 with HM1 3.09; the film count matched the camera and now appears as a ten-segment bar for the verified HM1 status family. Electron status still requires a physical test. Android Remote Shooting > Start live preview is a separate capture-backed trial, limited to HM1 3.09, with stop/disconnect and one explicitly requested digital shutter plus post-view download. Successful Android operations now retain the Classic socket; failures close it. See [device and Gallery update](docs/DEVICE_AND_GALLERY_UPDATE.md). See [remote shooting test guide](docs/REMOTE_SHOOTING.md#android-experimental-digital-shutter-test). Remote Shooting also includes owner-tested flash control and an owner-tested phone-side Off/2 s/10 s self-timer. Experimental Android Direct Printing is available separately in Print Studio; nonzero hardware self-timer writes, frames/shortcuts and direct archive media/audio remain disabled pending their own traces. See [capture report and next tests](docs/SPP_CAPTURE.md).

## BLE printing research (experimental)

Settings > Camera Specifications includes a browser-only BLE service probe that connects briefly, discovers characteristic properties and disconnects without sending application commands. Print Studio > Prepare Print JPEG exports the finished 600 x 800 composition as a checked baseline JPEG on web, including QR verification when present. The offline protocol planner tests the candidate chunk negotiation, indexed acknowledgements, fragmentation and transfer cancellation. An independent capture-backed Android Classic print path is available; BLE transfer, audio extraction and native BLE remain disabled. See [hardware validation guide](docs/HARDWARE_VALIDATION.md) and [Galaxy A55 / Nobara integration guide](docs/BLUETOOTH_INTEGRATION.md). Special thanks to [splch](https://github.com/splch/instax-print) and hermanneduard for their research.

## Gallery

Open Gallery from Home or the navigation rail. Swipe horizontally or use the Instax and Device tabs. The Instax tab keeps original camera-exported, edited, and sound-recorded media with independent status indicators and filters. Device shows the photos permitted by Android, using paginated media queries; web/Electron and the current iOS fallback use the system file picker instead. Open a photo to zoom, swipe, play an associated recording, or begin a non-destructive Print Studio edit. Saved Print Studio PNGs and verified Sound Archive pairs are included automatically. Direct LiPlay media/audio commands remain blocked pending device-specific hardware verification; use the official Transfer Printed Images to Phone workflow, then import its saved files. See [Gallery integration and validation](docs/GALLERY.md).

## Sound Archive (experimental)

Settings > Sound Archive imports a user-confirmed photo/audio pair, extracts JPEG EXIF capture time when available, preserves original bytes in a dated, restorable ZIP with SHA-256 manifest, and creates an on-device, decoded Drive-folder QR for the 600 × 800 print export. Manual Drive import is available on all platforms. A regular web browser can optionally authorize a configured Google Web OAuth client and upload the three files using Drive API v3, with private default sharing and an explicit link-sharing option. No account credentials are committed. Direct camera audio acquisition, native OAuth, and persistent upload queues remain unverified or unimplemented. The Android HM1 print trial verifies the QR in the decoded JPEG, but physical-film scanning requires testing. See [Sound Archive setup and research](docs/SOUND_ARCHIVE.md).

## Remote Shooting (experimental)

Home, Devices and Settings > Remote Shooting open a camera-control workspace with flash, self-timer, live-view area and offline local-image demo. Direct DEX bytecode analysis of the supplied official APK 5.9.0 (70) confirms request IDs, binary payloads, checksums, fragmented live frames and post-view image retrieval. A transport-independent session controller and synthetic protocol tests are included. Android HM1 3.09 now has separate capture-scoped preview and experimental digital shutter/post-view paths on the binary RFCOMM socket. Initial owner testing confirmed preview, captured JPEG retrieval, Gallery save and unchanged five-sheet film count. Gallery renders a separate oriented PNG and preserves the exact camera JPEG. A capture-backed flash trial allows explicit Auto/On/Off during a valid HM1 preview with timer off; the owner confirmed expected flash behavior. The official-app trace for 2 s and 10 s showed zero hardware timer bytes and delayed immediate shutter requests, so Next provides a cancellable phone-side countdown while live preview continues. The owner subsequently reported that the Next self-timer validation checklist worked correctly on the physical HM1 3.09. Nonzero hardware self-timer writes, remote post-view print and the generic remote controller remain blocked; see the separate Print Studio trial. See [Remote Shooting research](docs/REMOTE_SHOOTING.md).

## Smart Print Engine

An **independent experimental** filter engine provides twelve Looks: eleven independent interpretations referencing the classic Snapseed 2.22 Looks, plus a new scene-adaptive Instax Rich Mode.

- **Portrait:** brightness-based recommendation to help balance excessively bright skies and backgrounds.
- **Output with Taken Vibrancy:** the former Instax Rich Mode, with the original Accentuate-inspired processing recipe preserved for balanced photos (internal ID `rich`).
- **Instax Rich Mode:** a separate third main filter (`adaptiveRich`). Once selected, it automatically recalculates brightness, contrast, vibrance, vividness, shadow lift and highlight protection for the incoming image. It uses measured luminance, tonal range, saturation and skin-like colors, with gamut-aware color scaling. This is independent software processing, not Fujifilm's proprietary print mode.
- **Other Filters:** Smooth, Pop, Faded Glow, Morning, Bright, Fine Art, Push, Structure, and Silhouette.
- **Editing:** 0–100% intensity, original-image comparison, undo/reset, adaptive recommendations, and a warning when multiple main filters are combined. Recommendations are suggestions, not automatic changes to the original photo.
- **Rendering:** shared TypeScript processing engine, Canvas on web/Electron, and Expo ImageManipulator, FileSystem, and UPNG on Android.

**Important:** The original Snapseed preset UUIDs and numeric fields have not been reliably mapped to particular Look names. Our algorithms are independently estimated, **not verified reproductions of proprietary Snapseed code**. The Android image pipeline still needs physical-device testing, including performance, EXIF orientation, codec compatibility, and sharing. Actual Instax film color calibration is also pending.

See [Snapseed research](docs/SNAPSEED_RESEARCH.md) for evidence and open questions.

## Current features

- Rounded light/dark interface with neon-yellow accents.
- 600 × 800 pixel print-composition canvas.
- Photo selection from the gallery or system Files picker, including compatible PNG/WebP stickers.
- Frame editing with captions, borders, colors, and sticker placement/size.
- Multiple locally saved camera profiles; Android paired-device discovery and user-initiated RFCOMM connections.
- Three locally saved frame/filter shortcut assignments.
- Web PNG export and Android PNG system sharing.
- **No unverified print or shortcut-upload commands are sent to the camera.**

## Bluetooth protocol research

Static inspection of the original `com.fujifilm.instaxminiLiPlay` 5.9.0 (70) APK revealed `com/fujifilm/bluetooth/BtcConnectionService`, `BluetoothSocket`, `createRfcommSocketToServiceRecord`, `createInsecureRfcommSocketToServiceRecord`, and standard SPP UUID `00001101-0000-1000-8000-00805F9B34FB`. Three DEX files also referenced `InstaxBo19Service` and three custom-frame usage counters. The HM1 SPP captures demonstrate read-only exchanges and the separate live-preview start, receive and stop commands. An independent official-app shutter capture establishes one JPEG post-view retrieval sequence; it does not establish print or archive media transfer sequences.

The [official Fujifilm Mini LiPlay FAQ](https://www.instax.com/mini_liplay/en/support/faq/) states that only **one phone** can connect to a camera at a time. Saving multiple camera profiles does not allow simultaneous multi-phone connections.

600 × 800 is the editing canvas size, **not a verified Bluetooth print payload**. See [Protocol research](docs/PROTOCOL.md).

## Stickers and privacy

Open Sticker Library from the Print Editor smile icon, Frame Studio, or Settings. Import static PNG/WebP/JPEG from Telegram Desktop exports, WhatsApp's user-accessible media folder, Samsung Gallery Image Clipper, or the system picker. Android single/multiple image sharing is supported through a rebuilt native app (expo-share-intent 5.x); review and explicitly approve incoming images. The library stores 512 x 512 transparent PNG copies locally, deduplicates by SHA-256, groups by source, and preserves asset references in saved frames. Reuse an asset as independent print layers. Android native builds also offer Import from Samsung Keyboard, using the system Commit Content API. GIF and animated WebP received through that field can be sampled into up to eight still-frame choices. File and share-menu import still requires a static image; APNG, TGS and WebM need external conversion. Galaxy Store pack compatibility is not yet hardware-verified. No private messaging or keyboard databases, accounts, or cloud uploads are used. See [Sticker integration guide](docs/STICKERS.md) for platform paths, limitations and testing. Do not publish HCI logs containing private photographs or pairing information.

## Quality checks

```bash
npm run typecheck
npm run test:engine
```

Passing these tests does not establish real-camera compatibility or physical-film accuracy.

## Disclaimer

This project is not affiliated with or endorsed by Fujifilm, Snapseed, or Google.

## Feedback and bug reports

Open **Settings → Feedback & Bug Reports** to prepare a report, then review and submit it on [GitHub Issues](https://github.com/OzkanBirak/instax-LiPlay-next/issues). A GitHub account is required; reports are public. Optional app/platform details are included only when selected. No automatic diagnostic uploads occur.

## Community protocol research

An offline TypeScript packet codec, stream parser, opcode catalogue and status decoder reference [InstaxBLE](https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303) (MIT; see [third-party notices](THIRD_PARTY_NOTICES.md)). Generic print, nonzero hardware timer settings and generic media writes remain blocked; the HM1 diagnostic and experimental Android preview/shutter/post-view/direct-print paths use separate restricted allowlists of captured commands. Run `npm run test:protocol` for synthetic and capture-derived tests. **Settings → About → Camera Specifications** includes separately labelled community Sunplus SPCA hardware research and protocol references; exact SoC and physical-device protocol remain unverified.

## Acknowledgements & Sources

Thank you to the open-source maintainers, researchers and authors listed below. The same catalogue is available offline in **Settings → About → Acknowledgements & Sources**. Links open externally on request. Direct adaptations, references, and indirect acknowledgements are distinguished; no endorsement is implied. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the retained InstaxBLE MIT license and copyright.

### Open-source code and protocol research

- [instax-print - splch](https://github.com/splch/instax-print) - Thank you to splch for demonstrating browser-based LiPlay BLE printing and adaptive JPEG preparation. Protocol research reference only; no application code copied.
- [instax-print pinned research revision](https://github.com/splch/instax-print/tree/b0d8fa9d645b70160d6d55860d0f71259792aae8) - b0d8fa9d645b70160d6d55860d0f71259792aae8 - GATT endpoint, transfer sequence, retries and encoder research; no root license identified.
- [hermanneduard - LiPlay GATT captures](https://github.com/javl/InstaxBLE/issues/2#issuecomment-1358929135) - Independent community report of working 1808-byte LiPlay image chunks and 182-byte BLE writes.
- [jSquash JPEG](https://github.com/jamsinclair/jSquash) - Apache-2.0 MozJPEG encoder reference bundled by instax-print; not bundled or used in this app.
- [MDN Web Bluetooth](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API) - Secure-context GATT service discovery and explicit browser device selection.
- [Android Bluetooth debugging](https://source.android.com/docs/core/connect/bluetooth/verifying_debugging) - HCI snoop capture and bugreport extraction guidance.
- [Android bug reports](https://developer.android.com/studio/debug/bug-report) - ADB bugreport capture for user-owned test devices.
- [Fujifilm LiPlay how to use](https://www.instax.com/mini_liplay/en/support/howtouse/) - Official Sound Print recording and download workflow.
- [SwiftMTP - EffortlessMetrics](https://github.com/EffortlessMetrics/SwiftMTP-dev) - Swift-native MTP implementation for macOS; research reference only, not included as source code or a USB dependency. Repository is AGPL-3.0 licensed.
- [SwiftMTP pinned revision](https://github.com/EffortlessMetrics/SwiftMTP-dev/tree/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05) - eb4480c901d9bd463b1f5d62bb4284cdc2c88e05 - pinned upstream revision used to inspect the proposed device record.
- [SwiftMTP LiPlay 0359 device profile](https://github.com/EffortlessMetrics/SwiftMTP-dev/blob/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05/Docs/SwiftMTP.docc/Devices/fujifilm-instax-mini-liplay-0359.md) - Proposed VID 04CB / PID 0359 and USB/MTP configuration. No LiPlay hardware verification established.
- [SwiftMTP AGPL-3.0 license](https://github.com/EffortlessMetrics/SwiftMTP-dev/blob/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05/LICENSE) - Upstream licensing reference. No SwiftMTP code copied or linked into this project.
- [InstaxBLE - Jasper van Loenen (javl)](https://github.com/javl/InstaxBLE) - MIT-licensed upstream protocol reference; framing and status decoding adapted into TypeScript. Not a verified LiPlay hardware implementation.
- [Pinned InstaxBLE revision](https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303) - 804dca8cfaba5db48bc5f961aab106006e600303
- [InstaxBLE MIT license](https://github.com/javl/InstaxBLE/blob/804dca8cfaba5db48bc5f961aab106006e600303/LICENSE.md) - Copyright (c) 2023 Jasper van Loenen. Full original notice retained in this project's THIRD_PARTY_NOTICES.md.
- [InstaxBLE source: InstaxBLE.py](https://github.com/javl/InstaxBLE/blob/804dca8cfaba5db48bc5f961aab106006e600303/InstaxBLE.py) - Packet framing, checksums, GATT and status parsing reference.
- [InstaxBLE source: Types.py](https://github.com/javl/InstaxBLE/blob/804dca8cfaba5db48bc5f961aab106006e600303/Types.py) - Reference opcodes and model settings; not confirmed LiPlay command support.
- [InstaxBLE documentation](https://github.com/javl/InstaxBLE/blob/804dca8cfaba5db48bc5f961aab106006e600303/readme.md) - Upstream compatibility, implementation notes and acknowledgements.
- [InstaxBLE issue #4](https://github.com/javl/InstaxBLE/issues/4) - Bluetooth capture discussion linked by upstream.
- [InstaxBLE issue #18](https://github.com/javl/InstaxBLE/issues/18) - Community model-compatibility discussion referenced in protocol notes.
- [InstaxBLE issue #21](https://github.com/javl/InstaxBLE/issues/21) - Community model-compatibility discussion referenced in protocol notes.
- [instax_api - jpwsutton](https://github.com/jpwsutton/instax_api) - Earlier Instax research credited by InstaxBLE; indirect reference, not bundled.
- [instax_api issue #21](https://github.com/jpwsutton/instax_api/issues/21) - Community protocol research cited by InstaxBLE, including contributions from hermanneduard and others.
- [simplepyble](https://pypi.org/project/simplepyble/) - Python BLE dependency used by InstaxBLE; credited indirectly, not installed by this app.

### Official Fujifilm resources

- [Fujifilm LiPlay Remote Shooting guide](https://www.instax.com/mini_liplay/en/support/howtouse/) - Official feature reference for remote shooting, flash and self-timer. Protocol research independently derived from the user-supplied Android APK 5.9.0 (70).
- [Official instax mini LiPlay user manuals](https://www.instax.com/mini_liplay/en/support/manuals/) - Manufacturer operation and photography reference for the English startup tips.
- [Fujifilm US instax mini film catalogue](https://www.fujifilm.com/us/en/consumer/instax/film) - User-supplied HTML snapshot dated 12 December 2026 and PDF dated 13 December 2026, pages 1-3. All 23 Mini entries and product-specific packaging crops verified. Live image URLs and detail pages are referenced; optional user-installed artwork is not redistributed by the repository.
- [instax mini LiPlay - product website](https://instax.com/mini_liplay/en/) - Manufacturer product reference.
- [Product specifications](https://www.instax.com/mini_liplay/en/spec/) - Official hardware and print specification source, also supplied as a PDF.
- [Official support FAQ](https://www.instax.com/mini_liplay/en/support/faq/) - Pairing limits, frame features and support reference.
- [FPUPDATE.DAT](https://instax.com/mini_liplay/en/data/FPUPDATE.DAT) - Manufacturer firmware file linked by spca-fun; reference only, not downloaded or flashed by the app.

### Community hardware research

- [spca-fun - mheistermann](https://github.com/mheistermann/spca-fun) - Independent Sunplus SPCA research; reference only.
- [spca-fun issue #2](https://github.com/mheistermann/spca-fun/issues/2) - Community-reported LiPlay association with Sunplus SPCA; exact SoC remains unknown.
- [iCatch-V50-Playground - Linouth](https://github.com/Linouth/iCatch-V50-Playground) - Related research linked in spca-fun issue #2; indirect reference only.
- [GoPrawn - iCatch firmware discussion](https://www.goprawn.com/forum/sunplus-cams/10333-icatch-sunplus-firmware-hacks) - Related community research linked in spca-fun issue #2; not integrated.
- [GoPrawn - Sunplus forum](https://www.goprawn.com/forum/sunplus-cams) - Additional community reference linked in spca-fun issue #2.

### Image processing references

- [Google Snapseed - Tune Image](https://support.google.com/snapseed/answer/6157802) - Editing concepts used as reference; no proprietary implementation copied.
- [Google Snapseed - Details / Structure](https://support.google.com/snapseed/answer/6157856?hl=en) - Detail and structure terminology reference.
- [Google Snapseed - Automatic](https://support.google.com/snapseed/answer/3110878?hl=en) - Automatic enhancement reference.
- [Photogpedia - Snapseed Looks overview](https://photogpedia.com/how-to-use-snapseed-editing-photos-made-easy/) - Reference for classic Look names and appearance; our filters are independent estimates.

### User-supplied research and design materials

- [Travel APP - Al Razi Siam](https://share.google/azkURwuQViOGIe5Ik) - User-selected onboarding inspiration; original community template identified, editable source and preview not retrieved. No template artwork copied.
- **Official instax mini LiPlay Android APK 5.9.0 (70)** - User-provided binary inspected for Bluetooth-related strings; not redistributed.
- **Snapseed Android APK 2.22.0.633363672** - User-provided reference for preset inventory; proprietary binaries and LUTs are not redistributed.
- **Snapseed 4.2.5.1041434154 APKM (APKMirror)** - User-provided archive used for preliminary native library inspection; the base APK could not be fully read. Exact original download URL was not recorded.
- [FUJIFILM product specifications PDF](https://www.instax.com/mini_liplay/en/spec/) - User-provided copy of official product specifications, dated 12 December 2026.
- **Original UI design references** - User-provided reference images; original creator and source URL were not supplied. Lufga was requested as a design reference, but the font is not bundled.
- **Misty White camera photograph** - User-provided visual reference. Background integration was prepared separately but this image is not currently bundled in the repository. Original photographer and license not supplied.

### Project resources

- [Instax LiPlay Next repository](https://github.com/OzkanBirak/instax-LiPlay-next) - Project source code and development history.
- [Feedback & bug reports](https://github.com/OzkanBirak/instax-LiPlay-next/issues) - Public issue tracker; reports are submitted by users.
- [Bluetooth protocol research](https://github.com/OzkanBirak/instax-LiPlay-next/blob/main/docs/PROTOCOL.md) - Evidence, known limitations and validation plan.
- [Snapseed research](https://github.com/OzkanBirak/instax-LiPlay-next/blob/main/docs/SNAPSEED_RESEARCH.md) - Preset provenance and independent image-engine implementation.
- [Third-party notices](https://github.com/OzkanBirak/instax-LiPlay-next/blob/main/THIRD_PARTY_NOTICES.md) - Retained upstream copyright and MIT license.

### Runtime dependencies

- [@expo-google-fonts/google-sans-flex](https://www.npmjs.com/package/@expo-google-fonts/google-sans-flex) - 0.4.9 - MIT package; Google Sans Flex font under SIL Open Font License 1.1. Bundled offline typography.
- [@expo/metro-runtime](https://www.npmjs.com/package/@expo/metro-runtime) - 58.0.19 - See upstream package metadata and license.
- [@expo/vector-icons](https://www.npmjs.com/package/@expo/vector-icons) - 15.1.1 - See upstream package metadata and license.
- [@noble/hashes](https://www.npmjs.com/package/@noble/hashes) - 2.5.1 - npm package; upstream license and package metadata.
- [@react-native-async-storage/async-storage](https://www.npmjs.com/package/@react-native-async-storage/async-storage) - 2.2.0 - npm package; see upstream package metadata and license.
- [@react-native-community/slider](https://www.npmjs.com/package/@react-native-community/slider) - 5.2.1 - See upstream package metadata and license.
- [exifreader](https://www.npmjs.com/package/exifreader) - 4.58.0 - MPL-2.0; reads original photo metadata locally.
- [expo](https://www.npmjs.com/package/expo) - 58.1.4 - npm package; see upstream package metadata and license.
- [expo-asset](https://www.npmjs.com/package/expo-asset) - 58.0.21 - MIT - Native asset loading.
- [expo-audio](https://www.npmjs.com/package/expo-audio) - 58.0.12 - MIT - Gallery audio playback.
- [expo-constants](https://www.npmjs.com/package/expo-constants) - 58.0.16 - npm package; upstream license and package metadata.
- [expo-document-picker](https://www.npmjs.com/package/expo-document-picker) - 58.0.5 - npm package; see upstream package metadata and license.
- [expo-file-system](https://www.npmjs.com/package/expo-file-system) - 58.0.18 - npm package; see upstream package metadata and license.
- [expo-font](https://www.npmjs.com/package/expo-font) - 58.0.12 - See upstream package metadata and license.
- [expo-haptics](https://www.npmjs.com/package/expo-haptics) - 58.0.8 - MIT - Gallery selection feedback.
- [expo-image](https://www.npmjs.com/package/expo-image) - 58.0.19 - MIT - Gallery thumbnail loading and caching.
- [expo-image-manipulator](https://www.npmjs.com/package/expo-image-manipulator) - 58.0.16 - npm package; see upstream package metadata and license.
- [expo-image-picker](https://www.npmjs.com/package/expo-image-picker) - 58.0.10 - npm package; see upstream package metadata and license.
- [expo-keep-awake](https://www.npmjs.com/package/expo-keep-awake) - 58.0.4 - MIT - keeps the screen awake during the printed-photo receive trial.
- [expo-linking](https://www.npmjs.com/package/expo-linking) - 58.0.17 - npm package; upstream license and package metadata.
- [expo-location](https://www.npmjs.com/package/expo-location) - 58.0.24 - MIT; foreground photo geotag permission.
- [expo-media-library](https://www.npmjs.com/package/expo-media-library) - 58.0.15 - See upstream package metadata and license.
- [expo-share-intent](https://www.npmjs.com/package/expo-share-intent) - 9.0.0 - npm package; upstream license and package metadata.
- [expo-sharing](https://www.npmjs.com/package/expo-sharing) - 58.0.24 - npm package; see upstream package metadata and license.
- [expo-system-ui](https://www.npmjs.com/package/expo-system-ui) - 58.0.7 - See upstream package metadata and license.
- [fflate](https://www.npmjs.com/package/fflate) - 0.8.4 - npm package; upstream license and package metadata.
- [jsqr](https://www.npmjs.com/package/jsqr) - 1.4.0 - npm package; upstream license and package metadata.
- [qrcode](https://www.npmjs.com/package/qrcode) - 1.5.4 - npm package; upstream license and package metadata.
- [react](https://www.npmjs.com/package/react) - 19.3.0 - npm package; see upstream package metadata and license.
- [react-dom](https://www.npmjs.com/package/react-dom) - 19.3.0 - npm package; see upstream package metadata and license.
- [react-native](https://www.npmjs.com/package/react-native) - 0.88.2 - npm package; see upstream package metadata and license.
- [react-native-safe-area-context](https://www.npmjs.com/package/react-native-safe-area-context) - 5.11.1 - See upstream package metadata and license.
- [react-native-svg](https://www.npmjs.com/package/react-native-svg) - 15.16.0 - See upstream package metadata and license.
- [react-native-view-shot](https://www.npmjs.com/package/react-native-view-shot) - 6.1.1 - npm package; see upstream package metadata and license.
- [react-native-web](https://www.npmjs.com/package/react-native-web) - 0.21.4 - npm package; see upstream package metadata and license.
- [upng-js](https://www.npmjs.com/package/upng-js) - 2.1.0 - npm package; see upstream package metadata and license.

### Development and testing dependencies

- [@eslint/js](https://www.npmjs.com/package/@eslint/js) - 10.0.1 - See upstream package metadata and license.
- [@types/qrcode](https://www.npmjs.com/package/@types/qrcode) - 1.5.6 - npm type declarations.
- [@types/react](https://www.npmjs.com/package/@types/react) - 19.3.4 - npm package; see upstream package metadata and license.
- [@types/upng-js](https://www.npmjs.com/package/@types/upng-js) - 2.1.5 - npm package; see upstream package metadata and license.
- [concurrently](https://www.npmjs.com/package/concurrently) - 10.1.0 - npm package; see upstream package metadata and license.
- [electron](https://www.npmjs.com/package/electron) - 45.8.2 - npm package; see upstream package metadata and license.
- [eslint](https://www.npmjs.com/package/eslint) - 10.17.0 - See upstream package metadata and license.
- [eslint-plugin-react-hooks](https://www.npmjs.com/package/eslint-plugin-react-hooks) - 7.1.1 - See upstream package metadata and license.
- [playwright](https://playwright.dev/) - 1.66.1 - browser-based responsive layout and PNG export smoke tests.
- [prettier](https://www.npmjs.com/package/prettier) - 3.10.3 - See upstream package metadata and license.
- [typescript](https://www.npmjs.com/package/typescript) - 6.0.3 - npm package; see upstream package metadata and license.
- [typescript-eslint](https://www.npmjs.com/package/typescript-eslint) - 8.76.0 - See upstream package metadata and license.
- [wait-on](https://www.npmjs.com/package/wait-on) - 9.5.1 - npm package; see upstream package metadata and license.

### Build infrastructure

- [Node.js](https://nodejs.org/) - Runtime used by the development and CI tools.
- [GitHub Actions - setup-node](https://github.com/actions/setup-node) - CI action used to configure Node.js.

### Sound Archive and Drive research

- [Fujifilm Sound Print service notice](https://www.instax.com/news/en/mini_liplay_20230718/) - Manufacturer service notice about captured images and audio data.
- [Fujifilm LiPlay how to use](https://www.instax.com/mini_liplay/en/support/howtouse/) - Official Audio Print download and camera usage guidance.
- [Google Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) - Minimal drive.file authorization.
- [Google Drive file resource](https://developers.google.com/workspace/drive/api/reference/rest/v3/files) - File metadata, checksums and webViewLink.
- [Google Drive resumable uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads) - Drive v3 resumable media transfers.
- [Google Drive sharing](https://developers.google.com/workspace/drive/api/guides/manage-sharing) - Permission management; private by default.
- [Google Drive resource keys](https://developers.google.com/workspace/drive/api/guides/resource-keys) - Preserve links returned by Drive.
- [Google Drive quotas](https://developers.google.com/workspace/drive/api/guides/quotas) - Quota and service limits.
- [Google Identity Services token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model) - Browser-only authorization using session-memory tokens.
- [Google OAuth native apps](https://developers.google.com/identity/protocols/oauth2/native-app) - Reference for future native PKCE/system-browser authorization.
- [Google OAuth best practices](https://developers.google.com/identity/protocols/oauth2/resources/best-practices) - Credential and token protection guidance.
- [InstantLink reverse engineering](https://wu-hongjun.github.io/InstantLink/development/reverse-engineering/) - Community Bluetooth capture methodology; no code reused.
- [InstantLink repository](https://github.com/wu-hongjun/InstantLink) - Community protocol research reference only.

### Sticker integration research

- [Telegram sticker formats](https://core.telegram.org/stickers) - Static, vector and video formats.
- [Telegram sticker API](https://core.telegram.org/api/stickers) - Official protocol and format reference; no account access integrated.
- [Telegram Desktop sticker saving discussion](https://github.com/telegramdesktop/tdesktop/issues/6276) - Community evidence of static sticker Save File As support.
- [WhatsApp sticker developer repository](https://github.com/WhatsApp/stickers) - Official third-party pack publishing specification, not a private sticker reader.
- [WhatsApp Android sticker documentation](https://github.com/WhatsApp/stickers/blob/main/Android/README.md) - WebP formats and ContentProvider direction.
- [WhatsApp media directory guide](https://www.popsci.com/story/diy/export-whatsapp-stickers-to-telegram/) - Community file export workflow; paths vary.
- [Samsung custom stickers](https://www.samsung.com/us/support/answer/ANS10003677/) - Official Gallery and keyboard sticker guidance.
- [Samsung Image Clipper](https://r2.community.samsung.com/t5/CamCyclopedia/Image-Clipper/ba-p/13831421) - Samsung community reference for saving or sharing cutouts.
- [Android receive shared data](https://developer.android.com/training/sharing/receive) - ACTION_SEND and granted URI permissions.
- [Expo Share Intent - achorein](https://github.com/achorein/expo-share-intent) - MIT-licensed native image share integration.
- [Expo Share Intent 5.0.0 reference](https://github.com/achorein/expo-share-intent/tree/v5.0.0) - SDK 54 compatibility and hook source reference.
- [Expo DocumentPicker](https://docs.expo.dev/versions/latest/sdk/document-picker/) - User-selected files.
- [Expo ImageManipulator](https://docs.expo.dev/versions/latest/sdk/imagemanipulator/) - Local static image normalization.

### Keyboard sticker research

- [Samsung Sticker Center](https://galaxystore.samsung.com/detail/com.samsung.android.stickercenter) - Galaxy Store sticker package manager; no private provider enumeration is used.
- [Android image keyboard support](https://developer.android.com/develop/ui/views/touch-and-input/image-keyboard) - Commit Content API, MIME negotiation and temporary URI grants.
- [AndroidX InputConnectionCompat](https://developer.android.com/reference/androidx/core/view/inputmethod/InputConnectionCompat) - Compatibility wrapper for keyboard image delivery.
- [Android Receive Rich Content](https://developer.android.com/develop/ui/views/receive-rich-content) - Modern Android rich content background and interoperability reference.
- [Expo local native modules](https://docs.expo.dev/workflow/customizing/) - Local Android Expo module autolinking and custom development builds.
- [Expo Modules API](https://docs.expo.dev/modules/module-api/) - Native view event and property declarations.
- [Android Movie API](https://developer.android.com/reference/android/graphics/Movie) - Deprecated but available GIF time sampling; device support must be tested.
- [WebP RIFF container specification](https://developers.google.com/speed/webp/docs/riff_container) - ANMF frame bounds, alpha blending and disposal semantics.

### Adaptive and foldable layouts

- [Android adaptive window size classes](https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes) - Logical window width and adaptive pane layouts.
- [Android fold-aware layouts](https://developer.android.com/develop/adaptive-apps/guides/foldables/make-your-app-fold-aware) - WindowInfoTracker, FoldingFeature, hinge bounds and tabletop/book postures.
- [AndroidX WindowManager](https://developer.android.com/jetpack/androidx/releases/window) - Native window-java 1.4.0 dependency for fold posture callbacks.

### Handwriting and print timestamp research

- [MDN Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) - Browser pen pressure, pointer capture and touch-action.
- [Android MotionEvent](https://developer.android.com/reference/android/view/MotionEvent) - Native stylus tool type, historical samples and pressure.
- [Apple Pencil input](https://developer.apple.com/documentation/uikit/handling-input-from-apple-pencil) - Apple Pencil force and input reference; native iPad hardware validation pending.
- [Expo SVG](https://docs.expo.dev/versions/v54.0.0/sdk/svg/) - Shared vector preview renderer.
- [Expo Slider](https://docs.expo.dev/versions/v54.0.0/sdk/slider/) - Date stamp opacity and brush width controls.

### Photo timestamp and save references

- [Expo SDK 54 MediaLibrary](https://docs.expo.dev/versions/v54.0.0/sdk/media-library/) - Save finished images to the device photo library.
- [Expo SDK 54 ImagePicker](https://docs.expo.dev/versions/v54.0.0/sdk/imagepicker/) - Original EXIF tags and device camera capture.
- [Expo SDK 54 DocumentPicker](https://docs.expo.dev/versions/v54.0.0/sdk/document-picker/) - Picker-supplied file modification timestamps, not guaranteed capture timestamps.

### Adaptive quality and Android design standards

- [Google Play adaptive quality standards](https://developer.android.com/blog/posts/google-play-adaptive-quality-standards) - November 2026 policy milestones and foldable screenshots.
- [Android Device Streaming](https://developer.android.com/studio/run/android-device-streaming) - Remote physical Android testing; not executed in this audit.
- [Google Android adaptive skill](https://github.com/android/skills/blob/main/jetpack-compose/adaptive/SKILL.md) - Compose and Navigation 3 workflow consulted for equivalent React Native design outcomes; no Compose migration.
- [Android adaptive quality guidelines](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality) - Tier framework and acceptance criteria.
- [Android adaptive design overview](https://developer.android.com/develop/adaptive-apps#get-started-with-android-adaptive-design) - Canonical adaptive design reference.
- [Android Tier 1 adaptive differentiated](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-1) - Relevant experience categories and validation gates.
- [Android foldables quality](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/foldables) - Posture, camera continuity and multitasking requirements.
- [Android UI Kit (Figma)](https://www.figma.com/community/file/1478523627015571873/android-ui-kit) - User-supplied reference; file contents inaccessible during audit, no assets copied.
- [Android postures and orientation](https://developer.android.com/design/ui/mobile/guides/layout-and-content/postures-and-orientation) - Posture-aware panes and rotation.
- [Android adapt layouts](https://developer.android.com/design/ui/mobile/guides/layout-and-content/adapt-layout) - Reflow, reveal, window classes and constrained content.
- [Android Tier 3 adaptive ready](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-3) - Baseline continuity and input compatibility.
- [Android Tier 2 adaptive optimized](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-2) - Responsive navigation, targets and external input.
- [Android desktop quality](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/desktop) - Keyboard, drag/drop, multi-instance and file workflows.
- [Android camera and audio quality](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/camera-audio) - Camera and audio route selection and background playback.
- [Android stylus quality](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/stylus) - Drawing, erasing, drag/drop, tilt, pressure and latency.

## Firmware 3.09 research and legacy Sound Prints

See [Firmware 3.09 evidence and implementation roadmap](docs/FIRMWARE_3_09_RESEARCH.md). Two supplied binaries matched byte-for-byte; subsystem names and file offsets support print, battery/film, live view, audio, QR and frame research, not live command activation. Sound Archive now reports WAV header metadata and DCF filename hints, and can associate an owner-pasted legacy QR URL with a confirmed Drive archive locally. The old QR remains unchanged. No DNS poisoning, third-party impersonation or TLS bypass; no automatic QR scan, server-side resolver or synchronized association backup. Original media and physical tests remain essential.

### Firmware 3.09 and secure Sound Print research

- [Fujifilm official LiPlay firmware](https://www.instax.com/mini_liplay/en/support/firmware/) - Official firmware 3.09 and pairing-security release notes; read-only owner-supplied binary research.
- [Fujifilm Sound Print download instructions](https://www.instax.com/mini_liplay/en/support/howtouse/) - Owner-authorized export and archival workflow.
- [Fujifilm Sound Print service notice](https://www.instax.com/news/en/mini_liplay_20230718/) - Historical firmware 3.05 Sound Print compatibility notice.
- [MDN TLS security](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security) - HTTPS authenticates the server hostname; no DNS poisoning or certificate bypass.
- [jpwsutton/instax_api](https://github.com/jpwsutton/instax_api) - Historical SP-2/SP-3 Wi-Fi protocol reference, not LiPlay transport evidence.

### Direct Printing (Android experimental)

Connect HM1 firmware 3.09, open a photo in Print Studio (Gallery > Edit photo also works), and tap Print. **Full bleed** is the default: fill the 600 × 800 printable area without an artificial film border or blank footer (the physical film already has a frame). Select **Digital frame** only when you want the decorative border included in the printed image. Review the exact 600 × 800 JPEG, then explicitly confirm one sheet. Full bleed may crop a differently proportioned original; a white border already in an imported image is not automatically removed. The trial validates the camera identity and reported image budget, uploads acknowledged indexed chunks, sends one print request and polls for the observed film-count decrement. Check the ejected photo and optionally save the exact uploaded JPEG to Gallery as Printed. No automatic retries or reprints. Official-app physical printing and an initial successful physical Next print were confirmed by the owner. The Next print revealed the former decorative white footer; the full-bleed correction awaits a new physical alignment check. Other flag states, measured color quality and other firmware remain unverified. See [Direct Printing research and test](docs/DIRECT_PRINT.md).


### Transfer printed photos (Android experimental)

After connecting HM1 firmware 3.09, open Devices > Transfer printed photo > Receive printed photo. Gallery > Import > Receive from LiPlay camera also opens Devices. Tap Start waiting for camera, then use the camera's printed-image transfer menu to select and send one previously printed JPEG. The receiver polls the observed table while the first marker is 00 (up to two minutes), receives on the captured single-queue pattern, and lets you inspect and save the exact camera bytes as Printed and Transferred. Landscape transfers default to a 90-degree view, with a Rotate photo control and separate lossless oriented PNG; Export original photo preserves the original camera JPEG. Previously saved transfers migrate without another Bluetooth session. The trial only selects slot 0 with the observed 0x08 marker followed by 24 zero bytes and does not send the unknown final 8108 command. No print or shutter command is sent; no full camera archive access is claimed. [Evidence and physical test instructions](docs/PRINTED_PHOTO_TRANSFER.md).
