# LiPlay Next: Galaxy A55 + Nobara Bluetooth integration guide

**Scope:** instax mini LiPlay, not LiPlay+ or Mini Evo. Reviewed 16 December 2026 against main `cecd48f` and PR #2 (`feature/gallery-expressive-v2`, originally `d3dbdf6`). A physical camera is required for protocol validation. This procedure does not require rooting, firmware modification, bypassing pairing, or guessing commands.

**17 December 2026 update:** See [SPP capture analysis and read-only test](SPP_CAPTURE.md) for the newly implemented status flow and exact next capture steps. PR #2 is merged into main. See [the remote preview capture and Android test](REMOTE_SHOOTING.md#android-experimental-preview) and [the shutter/post-view trial](REMOTE_SHOOTING.md#android-experimental-digital-shutter-test). The original review appendix below is historical.

## 1. What is available today?

| Function | LiPlay Next now | What must be verified/implemented |
| --- | --- | --- |
| Camera identification/pairing | Android bonded-device list, binary Classic RFCOMM socket; local profiles | Pairing/reconnect, service UUID/channel, secure socket and actual session handshake |
| Battery, film count, charging, firmware | Capture-backed Android and Linux status diagnostic | Next status was read successfully on Galaxy A55 + HM1 3.09; five-sheet count matched one sample. Calibrate battery codes and film count across levels |
| Print from phone | Print Studio, 600 x 800 PNG export, web baseline JPEG export | Negotiated dimensions, JPEG limit, chunk/ACK sequence, cancellation, explicit one-time commit |
| Remote shooting | Android HM1 3.09 physically demonstrated live preview/digital shutter/post-view, flash and owner-tested phone-side self-timer; offline demo and codecs | Nonzero hardware timer writes and desktop preview remain blocked |
| Shortcut buttons 1/2/3 | Local frame/filter assignments | Slot-specific frame/mask writes, acknowledgment, readback or physical button validation |
| Transfer printed photos | Gallery import of official exports; experimental single-slot HM1 3.09 Android JPEG receive | Physical Next transfer test, other slots, stable identity, final 8108 semantics; distinguish printed JPEG from SD original |
| Sound Print | Sound Archive ZIP, manually paired original photo/audio, local playback and export; browser Drive QR | DBIndex/media matching, WAV/audio transfer, native QR/upload lifecycle if supported |
| Firmware update | Information only | Keep using official update method; not an app integration target |
| Nobara desktop | Electron one-shot Classic status via paired BlueZ device; regular-browser GATT property probe | Physical validation, persistent transport and operation-specific sessions |
| Native iOS | Generic fallback for some modules | Separate build, Bluetooth/accessory restrictions and native photo library integration |

These are intentionally separate capabilities. Even an open SPP socket or discovered BLE service does not prove that commands work; only the narrow capture-backed status and Android preview/shutter/post-view and explicit zero-timer flash paths are enabled; a local phone-side self-timer schedules the existing shutter without an additional camera command. The separate Android HM1 3.09 direct-print trial uses captured Classic SPP commands; the owner confirmed an initial successful physical Next print. Raw, nonzero hardware timer writes, generic print and archive media operations remain blocked. The protocol state lives in `src/protocol/capabilities.ts`. Never simply change flags to `verified`.

## 2. Prepare your devices

Charge the camera, retain existing photos and sound backups, load film only when deliberately testing a print. Use a synthetic color chart and a harmless spoken test phrase. Record the LiPlay model/revision, USB connector, exact firmware, official app version, Android/One UI, Nobara version, and Bluetooth adapter. The supplied SPP capture reports 3.09; confirm the actual camera screen and hardware model. Do not update solely to match it.

On Nobara, install tools (verify package names if your release differs):

```bash
sudo dnf install git android-tools bluez wireshark wireshark-cli unzip usbutils ffmpeg
sudo systemctl enable --now bluetooth
bluetoothctl show
rfkill list bluetooth
adb version
```

If Bluetooth is soft-blocked, unblock it via system settings. No need to weaken host security or use root for ADB. Install Node.js 22, JDK 17, and Android Studio / SDK platform-tools using your normal trusted installation method; ensure ANDROID_HOME and PATH are configured. A development project with native modules must be rebuilt when native dependencies change.

```bash
git clone https://github.com/OzkanBirak/Instax-LiPlay-Next.git
cd Instax-LiPlay-Next
git switch main
npm install
npm run typecheck
npm run build:web
```

If you cloned previously, use `git fetch origin` and `git switch main`; do not overwrite local work. This repository uses SHA-256 Git objects; use a recent Git supporting them. The package-lock is not currently tracked, so use npm install as in CI.

## 3. Pair and run on the Galaxy A55

1. With the camera in shooting/playback mode, press MENU/OK, choose Bluetooth SETTINGS > PAIRING REGISTRATION. INFORMATION displays the camera name/address and registered terminal; privately compare against the phone's chooser.
2. Turn on Bluetooth in Galaxy Settings > Connections > Bluetooth. In the official INSTAX MINI LIPLAY app open Settings > Bluetooth settings, search/connect and confirm the pairing prompt / camera verification code. Menu labels vary by version. The phone must have any necessary Nearby devices permission. Use the camera's official pairing workflow if Android's generic device screen does not complete registration.
3. Verify one known function in the official app first (e.g., remote preview). Disconnect/close the official app before attempting Next. Only one host should be active; do not remove working bonds casually. If switching is necessary, back up media first, then use the camera's DELETE PAIRING REG. and the phone's Forget device as appropriate and re-pair normally.
4. On the Galaxy open Settings > About phone > Software information, tap Build number seven times and authenticate. In Developer options enable USB debugging. Plug a data cable into Nobara, unlock the phone, and approve the ADB computer fingerprint (only your own computer). Check:

```bash
adb devices -l
# Expect your authorized phone with status "device", not "unauthorized".
npx expo run:android --device
```

This is a native build, not Expo Go. If a generated Android project is stale, regenerate it only after preserving any local native changes; follow Expo's prebuild guidance. If Metro cannot be reached by USB, run `adb reverse tcp:8081 tcp:8081`, then start the development server as appropriate. If installation conflicts with an older signed APK, investigate signature/package before uninstalling (uninstalling removes its private Gallery files). Do not remove the manufacturer's app.

5. In Next, open Devices (Bluetooth icon) > Pairing Guide. Grant Nearby devices when scanning, then Scan Paired Devices. The list reads Android's existing bonded devices, not nearby radio advertisements. Choose your LiPlay and Connect. An RFCOMM socket can fail even when paired (wrong advertised endpoint, official app still connected, or handshake required). A connection is only a socket, not a working camera session.
6. Tap **Read camera status**. Compare firmware, possible film count and raw battery codes with the camera display; record the result. The status card is cleared when disconnected. Inspect Camera feature status and do not enable blocked operations manually. Use Disconnect before returning to the official app. Switching off Bluetooth or disconnecting should clear connected status; verify on actual hardware.

## 4. Nobara Bluetooth discovery and UI

Start the app in an ordinary browser:

```bash
npm run web
# Open http://localhost:19006
# Alternatively: npm run desktop  (Linux read-only status panel; see SPP_CAPTURE.md)
```

With phone Bluetooth off and no competing session, turn on the camera and enter pairing mode if necessary. In terminal A:

```bash
mkdir -p ~/liplay-private
cd ~/liplay-private
sudo btmon -w 09-nobara.btsnoop
```

In terminal B (interactive; replace CAMERA_ADDRESS locally, never publish it):

```text
bluetoothctl
show
power on
scan bredr
# wait for the camera name, then:
scan off
scan le
# wait for the advertised endpoint, then:
scan off
devices
info CAMERA_ADDRESS
quit
```

Compare Classic and LE advertisements, service UUIDs, manufacturer data/appearance and address type. Not seeing one transport is useful evidence, not proof it can never be used. If supported by your build, `help` and `menu scan` show scan variants. Do not pair Linux just to discover if keeping the phone bond matters. If explicitly testing a fresh Linux association, use bluetoothctl > agent on > default-agent > pair CAMERA_ADDRESS with the camera's verification prompt, recording the result; capture only your device. Do not use `trust` or open an arbitrary RFCOMM write session unnecessarily. Stop btmon with Ctrl+C and keep the capture private.

In a compatible browser, Devices > BLE connection research > Probe BLE service (no print) (also in Settings > Camera Specifications). Use localhost or HTTPS. If absent, check `navigator.bluetooth` and `window.isSecureContext` in DevTools and browser/platform support; Chrome documents experimental Linux support, but do not disable security features or force permissions. The regular-browser probe requests a device advertising the known service, connects, asks for **properties only**, and disconnects even on failure. A result is evidence of GATT service presence, not verified transfer. The service filter may hide a camera that does not advertise that UUID. Electron and native Android BLE are not implemented. Web Bluetooth is GATT, not Classic SPP; browser Web Serial RFCOMM is a separate possible path requiring support, secure user chooser and measured service compatibility.

## 5. Collect hardware evidence from official app (no root)

The A55's HCI log is the most useful source because it records its own active Bluetooth traffic, including Classic RFCOMM or BLE ATT payloads at the host/controller boundary. A Nobara btmon log does **not** passively capture a separate phone-camera session; it captures the Linux adapter's own activity.

Enable Bluetooth HCI snoop log in Galaxy Developer options (Full if offered), then cycle Bluetooth off/on. Close unrelated Bluetooth apps and disconnect accessories. With the official app only, perform a baseline connection and one operation at a time. Record timestamps with timezone and camera state in a separate manifest. Use harmless test images and audio.

```bash
cd ~/liplay-private
adb shell dumpsys bluetooth_manager > bluetooth-manager.txt
adb bugreport 01-pair.zip
unzip -l 01-pair.zip | grep -Ei 'btsnoop|btsnooz|bugreport.*txt'
# Extract only the relevant entries into a private per-test folder:
mkdir -p 01-pair
unzip -j 01-pair.zip '*btsnoop*' -d 01-pair
```

The exact folder varies by One UI. If no raw log is included, extract the report text and use AOSP's official btsnooz.py utility: `python3 btsnooz.py BUG_REPORT.txt > BTSNOOP.log`. This may produce filtered data; report missing payloads rather than trying to root the phone. Capture immediately following each experiment as logs may rotate and reports can include earlier events. After collection, disable HCI snoop, cycle Bluetooth, revoke USB debugging authorizations if desired, and keep originals offline. Do not publish bugreports, pairing material, serials, private MACs/QRs, account tokens, real photos or audio. Work only with a reviewed, minimal/redacted excerpt or derived packet fixture. Redacting bytes within a frame may require recalculating checksum and labeling it synthetic.

### Capture checklist (one operation at a time)

| ID | Action on your own camera with official app | Evidence needed |
| --- | --- | --- |
| 01 | Pair once and verify registration | SDP/service UUID, channel or ATT service/characteristics, direction, transport, pairing outcome (not keys/code) |
| 02 | Reconnect, view status | Exact handshake, status requests/replies and battery/film compared to camera UI |
| 03 | Direct print one known chart | Official-app capture and initial physical Next print confirmed; never repeat ambiguous commit |
| 04A | Start remote live view, stop | Preflight, frame type, response timing, frame assembly and stop |
| 04B | Flash then timer independently; shutter once | Settings semantics, post-view length and sequence, no accidental print |
| 05 | Change each physical shortcut separately | Slot selection and frame/image/mask data; actual physical button effect |
| 06A | Transfer one printed photo to phone | Printed image list, stable record identity, original/preview distinction, chunk order/length, exact exported bytes |
| 06B | Record two distinct clips, create Sound Print for one | Photo/audio association; WAV/header and sequence; QR URL vs ID, offline vs online stages |
| 07 | Power off, copy microSD to Nobara | Original files/EXIF, matching DSCF stems (hint only), formats and original checksums |
| 08 | Attach camera with known data cable | `lsusb` before/after; official USB is charging-only, no forced MTP |
| 09 | Linux BLE discovery only | BlueZ advertisement and descriptor properties, normal disconnect |

For additional printed-photo research, use the official app's Transfer Printed Images to Phone workflow (exact labels differ by firmware/app). Use the actual exported file, not a screenshot. Original LiPlay photos on microSD may differ from an official app preview/rendered transfer. For Sound Print the FAQ documents allowing download and a maximum of two downloads; keep an unchanged copy, do not exhaust attempts or delete the source. Export only your own files. If the official app exports a video with audio instead of separate WAV, preserve that container and use `ffprobe` to identify tracks; a derived WAV is not the original. The local app cannot recover unknown sound remotely or redirect old manufacturer QR links.

Wireshark: open the private snoop. Display filters `btsdp`, `btrfcomm`, `btl2cap`, `btatt` isolate relevant layers. Use stream reassembly and compare the two directions. For each observed message record time relative to operation, transport+channel/UUID/handle, length, bytes/excerpt, inferred fields, expected ACK and result. Check boundaries, byte order, checksum, duplicates, retries, terminal completion, negative cases. Candidate values in docs/PROTOCOL.md and REMOTE_SHOOTING.md are not camera-derived proof. Avoid arbitrary write/replay or firmware commands; never infer encryption details from absent data.

## 6. Add the features in the source (integration order)

1. **Transport:** The read-only milestone in `src/deviceTransport.android.ts` uses a dedicated binary RFCOMM socket adapter for the captured service, with authenticated OS pairing, exclusive session ownership, raw byte chunks (not line-delimited text or UTF-8 conversions), cancellation/deadlines, disconnect notifications and bounded buffered input. The dependency is pinned to audited binary-capable 1.73.0-rc.17; do not downgrade to the older delimited-only rc6. Do not expose an arbitrary public raw writer.
2. **Desktop:** The new status-only Linux IPC uses a paired, SDP-confirmed SPP socket. For remaining functions, implement BlueZ D-Bus GATT discovery/notifications/write methods for the *verified* BLE service or authenticated Classic RFCOMM (BlueZ/native socket); start with read-only diagnostics. Keep Electron nodeIntegration false, contextIsolation and sandbox true. Use a small validated preload IPC API for scan/select/open/close/request of verified operations. Do not pass raw shell commands, arbitrary UUID writes, or unrestricted Node access to renderer. Require explicit chooser and cleanup. A phone/Galaxy relay is optional architecture, not necessary for ADB trace collection.
3. **Shared session:** Reuse `src/protocol/instaxPacket.ts` stream parser, enforce captured frame length and checksum, match response to one in-flight request, bound timeout and media, handle errors/disconnect without replay. Validate model/firmware/transport individually; do not assume Mini Link constants. Add actual privacy-reviewed fixtures under `src/protocol/fixtures/` and tests in `tests/instaxPacket.test.cjs`; verify known positive and malformed/fragmented/failure cases. Scope capabilities by measured hardware instead of globally unlocking every device.
4. **Read-only status first:** test `liplayStatusSession.ts` with the capture-backed allowlist and compare actual readings to camera. A disconnected or unverified UI must not show fabricated values. Leave mutation writes blocked until status and framing work reliably.
5. **Print:** connect `printTransfer.ts` and `printJpeg.ts` after confirmed dimensions, encoding, size/chunk/ACK, cancellation and commit. Keep 600 x 800 composition separate from negotiated wire dimensions. Show actual transfer phases and an explicit commit confirmation; never auto-retry a lost response or spend film in a test by default. Verify one successful print and cancel/error behavior.
6. **Remote:** adapt `remoteSession.ts` / `remoteShootingCodec.ts` to the verified binary session; feed actual verified preview/capture into `RemoteShooting.tsx`, distinguish post-view from full original, disable shutter while busy, support disconnect/stop and user cancellation.
7. **Frames and shortcuts:** validate each frame and alpha mask format, target slot and acknowledgment before enabling hardware upload; read back or verify physical shortcut effect. Local assignments must remain usable offline.
8. **Gallery and sound:** add a bounded media directory/download service after proving DB identity, sequence and expected exact lengths. Preserve bytes and check signatures/hash and association. Only pass completed camera originals/actual exported derivatives with known provenance to `src/gallery/store.ts: receiveCompletedCameraMedia` (requires verified transport, framing, mediaDatabase, imageReceive and audioRead when needed). Never attach a recording based solely on filename/stem. A local editor or downloaded preview is not original full-resolution camera media. Keep local Archive ZIP checks and QR privacy policies.
9. For every feature, capture both successful and error cases on your exact firmware, write fixtures/tests, review changes, then implement the operation-specific gate. `rejectUnverifiedWrite` intentionally always rejects: a real, reviewed writer is required, not just editing the state enum. Firmware update should stay official. Keep future features feature-gated and local fallback usable.

### Useful now, without hardware changes

- Android HM1 3.09 > Devices > Transfer printed photo > Receive printed photo opens the [capture-backed single-slot trial](PRINTED_PHOTO_TRANSFER.md); start waiting on the phone, then select and send a previously printed photo through the camera menu. Other camera archive operations remain gated.
- Official app > export/transfer a printed image > Android share to LiPlay Next (review and choose printed transfer), or Gallery > Import > Printed camera transfers. For untouched SD photos use Original image files instead. Gallery's labels indicate selected provenance, not live receipt.
- Use Gallery > Device (Android photo permission or selected-photo access); other platforms use file picker. Open viewer > Export original photo; select Add sound, confirm matching recording, play/seek/export. Use Sound Archive ZIP backups; do not delete original media.
- Print Studio > import original, edit, Save Photo (PNG, also Gallery), or on web Prepare Print JPEG. Move the exported file to the phone and use official direct print. On Android HM1 3.09, Print Studio > Print opens a separate one-sheet review and experimental printing flow; see [Direct Printing](DIRECT_PRINT.md).
- Test Drive QR with a new synthetic file and an intended recipient, following docs/SOUND_ARCHIVE.md; native camera QR and native OAuth are not available. Old QR targets remain the manufacturer's URLs.

## 7. Interface and theme validation

This application uses the existing neutral/light home and settings workspace, dark Print Studio and Remote Shooting preview, and a Material-inspired Gallery with Android system tonal colors (Android 12+) or branded web fallback. This is not a guarantee of a global dark theme; define a separate app-wide theme migration if desired. Protect canonical photo/print colors from chrome theme changes.

Run software checks on Nobara:

```bash
npm run typecheck
for test in engine protocol language layout annotations timing gallery; do npm run test:$test || break; done
npm run build:web
npx playwright install chromium
# terminal A
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
# terminal B
npm run test:browser
npm run test:gallery:browser
node tests/connectivity.browser.cjs
```

Physical acceptance on Galaxy A55: portrait/landscape, Android light/dark and dynamic wallpaper palettes, normal/large font, display zoom, TalkBack, gesture/three-button nav, photo permission denied/limited/full/revoked, incoming share, scrolling/paging, rotation while connected, Bluetooth disable/disconnect and cancellation, pinch/zoom and local playback/seek/background, byte-identical original export. On Nobara check regular browser and Electron at 320x480, phone-like 390x820, 820x1000 tablet and 1280x850 desktop; light/dark Gallery, narrow windows, keyboard focus, download and device fallback. Test actual camera settings/status/remote/shortcuts/print only when corresponding operation is ready. Test real Android and Linux separately; browser emulation and successful Kotlin module compilation are not installation or live Bluetooth verification.

## 8. Send the next evidence

Send a privately reviewed manifest (device/firmware/OS, test IDs, local timestamps, outcome, test media checksums), then a minimal pairing/reconnect and status trace. Use this format:

```text
Test ID:
Camera model / firmware:
Official app version:
Galaxy Android / One UI:
Nobara / BlueZ version:
Transport and service (redact device identity):
Action / expected result:
Actual result:
Start and end (timezone):
Relevant sanitized request/response excerpt and evidence:
Media hash (synthetic only):
Film count before/after (for deliberate print only):
```

Start with 01/02 and 09; these cost no film. Next, one direct print and remote capture, then media and shortcuts. Keep raw private traces outside Git, and never upload secrets. Full feature enablement requires those results; this guide cannot establish physical functionality from code review alone.

## Appendix: review record (16 December 2026)

- Active branches at review: main (cecd48f) and feature/gallery-expressive-v2 (d3dbdf6, PR #2, open and mergeable). PR #1 (feature/material-expressive-gallery) is closed and unmerged; its changes were not revived.
- Main's recent history: cecd48f community/firmware evidence and SUNP offsets; e2bdca0 firmware 3.09 and Sound Print recovery; e1f89b6 BLE print research; 9d033a4 remote shooting codec/gate; 667e737 adaptive posture/navigation/scroll/stylus improvements. The original PR #2 adds 29 changed files (895 additions, 37 removals), Gallery originals/metadata/audio, separate imageReceive gate, Android photo permissions and browser/unit coverage. No real camera write path.
- Original PR CI reported success for Responsive Web Smoke Test (49876954118), Typecheck (49876953747), and Android Keyboard Receiver (49876953813). The third job compiled the local Kotlin receiver and checked autolinking, not a full installed camera app.
- Local verification: TypeScript plus 72 unit checks across seven suites; web and Android bundle export; responsive editor and Gallery browser flows (synthetic exact-byte imports/downloads, audio, resizing, selected-page alignment). Additional four-size web navigation covers Camera feature status, platform-specific pairing guide, disabled camera shutter, Frames, Shortcuts and Settings. Browser snapshots were visually reviewed. Android dynamic color, permission UI, real audio gestures, physical Bluetooth/film, Electron packaging and every browser/device combination require additional testing.
- Changes stay on the PR branch: correct camera pairing instructions, visible evidence status and discovery-only BLE probe, Android socket-state controls, no unsupported paired scanning on desktop, improved contrast, Gallery pager/short-viewer adjustments, slider theme and remote headline correction. No verified capability changed and no application-level camera commands were enabled.

## References

- Fujifilm mini LiPlay manual: https://www.instax.com/mini_liplay/assets/pdf/manual_wwen_202406.pdf
- Model FAQ: https://www.instax.com/mini_liplay/en/support/faq/
- Camera specifications/charging-only USB: https://www.instax.com/mini_liplay/en/spec/
- Firmware reference: https://www.instax.com/mini_liplay/en/support/firmware/
- Samsung developer setup: https://developer.samsung.com/mobile/galaxy-sdk-getting-started.html
- AOSP Bluetooth verification: https://source.android.com/docs/core/connect/bluetooth/verifying_debugging
- BlueZ bluetoothctl: https://manpages.debian.org/testing/bluez/bluetoothctl.1.en.html
- Chrome Web Bluetooth: https://developer.chrome.com/docs/capabilities/bluetooth
- Expo local app development: https://docs.expo.dev/guides/local-app-development/
- In-repo: HARDWARE_VALIDATION.md, PROTOCOL.md, REMOTE_SHOOTING.md, FIRMWARE_3_09_RESEARCH.md, COMMUNITY_REPOSITORY_REVIEW.md, GALLERY.md and SOUND_ARCHIVE.md.

**Direct-print update:** the official-app HM1 3.09 trace now establishes the complete Classic SPP image upload/print sequence. See [the restricted trial and owner test](DIRECT_PRINT.md). The generic capability flags remain unchanged.
