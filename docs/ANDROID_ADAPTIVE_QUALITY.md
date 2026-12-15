# Android adaptive quality audit (Tier 1 target)

Audited 2026-12-15. Google Play's November 18 announcement sets April 2027 for mandatory Tier 3 and foldable listing screenshots, and August 2027 for target API 37. Tier 1 is experience-specific, not a universal device list. React Native/Expo is retained. Google's Compose adaptive skill assumes Compose and Navigation 3, which this project does not use. Its design principles inform equivalent React Native changes, not a literal migration. Figma Android UI Kit was inaccessible; no asset or visual comparison is claimed.

## Acceptance matrix

| Guideline | Current implementation / outstanding verification |
| --- | --- |
| Config_Changes, Config_Combinations | Unlocked orientation, measured bounds, safe areas, shared composition during resize, per-destination and editor-mode scroll offsets in mounted workspace. Process/activity recreation, keyboard focus restoration, all nested dialog state and real Android transitions remain unverified. |
| Multi-Window_Functionality, Multi-Resume | Adaptive width/height, scrollable compact layouts. Must test real split screen and resource loss; remote transport is disabled. |
| Camera_Preview | System camera picker plus offline remote preview. Actual device camera preview orientation and external camera session need testing. |
| Media_Projection | No custom screen-sharing feature; evaluate OS screen capture behavior, not a claimed implementation. |
| Keyboard_Input, Mouse_Trackpad_Basic, Stylus_Basic, Stylus_Text_Input | Standard input components and pressure-aware pen; physical keyboard, mouse, handwriting IME and accessibility tests pending. |
| Responsive_adaptive_layouts, UI_Secondary_Elements | Compact bar, medium icon rail on ordinary screens, expanded rail, supporting editor and remote panes, measured film grid. Dialogs constrained but physical hinge placement and all font scales remain unverified. |
| Touch_Targets, Drawable_Focus | Core navigation, swap, pen color and editor choices at least 48 logical units. Full control inventory, focus contrast and native accessibility audit outstanding. |
| Keyboard_Navigation, Keyboard_Shortcuts, Keyboard_Exit, Hover_States | Browser Ctrl/Cmd+S, Ctrl/Cmd+Z, Esc (not in text fields or declared modals); semantic controls. Native hardware key handling, focus order, redo, tooltip/hover and full parity outstanding. |
| Context_Menus, Content_Zoom | Native right-click contextual actions and Ctrl-wheel/pinch zoom remain gaps. |
| Foldables_Postures | Hinge-aware preview above/below or side-by-side, editor swap; remote demo preview and tools separated. Test 1:1 and 4:3 foldables, Z Flip and Z Fold. |
| Foldables_Camera | Front/back outer display preview and real remote shooting not implemented. |
| Foldables_Multi-Instance, Multi-Instance | Independent draft/session isolation and concurrent windows not implemented. |
| Foldables_PiP, Multitasking_PiP, Foldables_Multitasking_Scenarios | No built-in media player or live hardware video yet. Interactive PiP/adjacent windows not implemented; revisit for live view and audio playback. Messaging attachments and send shortcuts not applicable. |
| Stylus_Draw_Write | Pressure-sensitive ink and selectable whole-stroke eraser. Hardware eraser events are interpreted on Android and web when exposed; actual S Pen behavior not verified. |
| Stylus_Enhanced | Pressure samples and pen-only mode; tilt shading uses reported tilt to increase width and lower opacity. Motion prediction, measured low-latency rendering and full palm rejection remain outstanding. |
| Stylus_Drag_Drop, Drag_Drop_Support | System pickers and share import exist; browser accepts a single dropped image. Native cross-window and batch drag/drop outstanding. |
| Camera_Switcher, Audio_Switcher, Audio_Background_Playback | Built-in device camera picker, external LiPlay demo and archive import. Real camera selection, audio routing and foreground media service not implemented. |
| Printing_Support, File_Management_Basics, File_Picker, File_Handlers | PNG/JPEG export, system file picker and Android share import; hardware printing disabled, native Save As and file-handler verification pending. |
| Desktop keyboard parity, cursors, fullscreen and multi-window | Browser drawing crosshair, shared responsive editor. Android desktop windowing and full native desktop experience not verified. |

TV, cars, XR, games and widgets are outside current project targets. Do not mark them as passed. Applicable Tier 3 core quality criteria are a separate release audit.

## Device tests (not executed in repository connector)

Use latest supported Android Studio on Nobara. Run npm install, npx expo prebuild --platform android, npx expo run:android. Android Device Streaming requires a Firebase project and available quota; select a device in Device Manager > Remote Devices (sign in and select project). Install the development APK or build a standalone debug APK using android/gradlew assembleDebug. Do not put Google credentials or real photos in remote devices. Device streaming can exercise UI/posture but cannot pair to your local LiPlay.

- Galaxy A55: portrait/landscape, split-screen, external keyboard attach/detach, font size 200%, TalkBack and switch access.
- 1:1 and 4:3 inner foldable emulator and actual Z Fold: cover -> inner -> book -> landscape -> cover. Retain photo, caption, date, filters, ink, selected layers and scroll; swap panes; test modal bounds and keyboard.
- Z Flip: flat -> tabletop -> flat. Preview top, tools bottom; no hinge overlap. Repeat with remote demo.
- Tablet and Android desktop window: resize through 320, 600, 840, 1200, 1600 logical units; maximize/minimize; keyboard Tab/arrow/Enter/Esc, focus contrast, mouse hover/right click, Ctrl-wheel zoom and file drag/drop.
- Stylus device: pressure, erasure, tilt, palm rejection and latency. Record results, not simply a screenshot.
- Recreation and multi-window: enable Don't keep activities temporarily, background/restore, check state, try simultaneous sessions. Known gaps must not be marked passed.
- Camera/audio: real hardware capture and resource interruption, external device switching and future audio playback; separate from emulator/UI testing.

## Play release evidence

Capture real Android screenshots for 9:16 phone (at least two), 1:1 unfolded, 4:3 unfolded and 10:16 folded outer display (three dedicated foldable screenshots). Browser screenshots are development artifacts, not Android listing proof. Use Android Studio or adb exec-out screencap -p > screenshot.png on the relevant device. Verify target SDK against the August 2027 API 37 requirement; no blind Expo/RN upgrade or manifest opt-out. Upload from Play Console only with release approval. No Play Console access or badge granted by this change.

## Sources

- [Google Play adaptive quality standards](https://developer.android.com/blog/posts/google-play-adaptive-quality-standards)
- [Android Device Streaming](https://developer.android.com/studio/run/android-device-streaming)
- [Google Android adaptive skill](https://github.com/android/skills/blob/main/jetpack-compose/adaptive/SKILL.md)
- [Android adaptive quality guidelines](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality)
- [Android adaptive design overview](https://developer.android.com/develop/adaptive-apps#get-started-with-android-adaptive-design)
- [Android Tier 1 adaptive differentiated](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-1)
- [Android foldables quality](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/foldables)
- [Android UI Kit (Figma)](https://www.figma.com/community/file/1478523627015571873/android-ui-kit)
- [Android postures and orientation](https://developer.android.com/design/ui/mobile/guides/layout-and-content/postures-and-orientation)
- [Android adapt layouts](https://developer.android.com/design/ui/mobile/guides/layout-and-content/adapt-layout)
- [Android Tier 3 adaptive ready](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-3)
- [Android Tier 2 adaptive optimized](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-2)
- [Android desktop quality](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/desktop)
- [Android camera and audio quality](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/camera-audio)
- [Android stylus quality](https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/stylus)
