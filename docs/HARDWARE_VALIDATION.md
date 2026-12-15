# Physical LiPlay validation: Galaxy A55 and Nobara Linux

Use only your own camera, phone, synthetic test photos and recordings. Full HCI logs and bug reports can include pairing material, identifiers, media and unrelated personal data. Keep originals private; share only reviewed, relevant traces. Do not upload raw logs, Google tokens, account passwords, private QR links or firmware dumps to GitHub. Do not root, unlock, flash or reset the camera. Pairing changes may disconnect other hosts.

## Prepare

Install Fedora-compatible packages on Nobara: sudo dnf install android-tools bluez wireshark wireshark-cli usbutils unzip ffmpeg. Use a data USB cable. Record camera model/firmware, official app version, Android/One UI versions, Linux version and timezone. On Galaxy A55: Settings > About phone > Software information > tap Build number seven times; Developer options > USB debugging and Bluetooth HCI snoop log (Full if offered); restart Bluetooth. Connect USB, approve the ADB prompt, run adb devices. Disable unrelated Bluetooth accessories.

## Capture matrix (one operation per report)

Record exact local start/end times in notes. Start with official app and a charged camera in shooting mode. Use adb bugreport 01-pair.zip immediately after pairing through the official app; inspect unzip -l 01-pair.zip for btsnoop_hci.log and rotated .last files. Extract selected entries with unzip -j into separate folders. If missing, follow the AOSP btsnooz guide; filtered traces may omit media. Use Wireshark btatt, btrfcomm, btl2cap display filters. No need for root.

- 01-pair: official pairing and any verification prompt (redact code).
- 02-reconnect: close/reopen official app with existing pairing; capture battery/film status and firmware query if available.
- 03-print: choose a non-sensitive 600 x 800 color chart, print exactly once with official direct print; save source image, trace, result and elapsed time. Record film before/after. Do not open film compartment.
- 04-remote: start live view, move camera at test chart, toggle flash/timer separately, shutter once, receive preview/photo if offered, exit. Repeat with distinct settings and no printing.
- 05-frame: assign an original transparent PNG to each shortcut individually; record slot, transfer, physical button behavior and restore previous settings if desired.
- 06-sound: record two distinct spoken test phrases using physical microphone button with separate photos, then use official Sound Print workflow for one. Capture selection, transfer, QR location choice, upload and print separately where possible. Note if internet is necessary. Use official download permission and download your own test Sound Print (FAQ says maximum twice). Save exported file unchanged and identify with file and ffprobe. Do not consume both download attempts unnecessarily.
- 07-sd: power off before removing microSD; copy the test files and directory tree to Linux, inspect file formats and EXIF, do not modify originals. Check whether sound is separate, embedded or absent.
- 08-usb: run lsusb before/after connecting the powered camera with a known data cable. Charging-only is the official specification; absence of enumeration is a useful negative result. Do not force MTP or firmware access.

## BLE on Linux

Close official app and turn off phone Bluetooth. Record bluetoothctl show; use bluetoothctl scan on briefly then scan off. Start sudo btmon -w 09-ble.btsnoop in separate terminal before connecting; Ctrl+C when finished. In the app's regular browser web build (npm install; npm run web; localhost:19006), Settings > Camera Specifications > Probe BLE service (no print). If the browser lacks Web Bluetooth on Linux, try a compatible Chromium build with experimental Web Bluetooth support; report failure rather than changing system security. Probe only discovers service and properties; no Instax messages. Optionally use splch's demo without camera, then on your own camera explicitly choose its test-transfer-only mode after examining the interface. This is third-party software, not our validated code, and cancellation is not independently proven; do not choose Print unless willing to use film. Pairing replacement may be necessary. Record result and btmon trace. Never auto-retry ambiguous print outcomes.

## Drive and QR

See SOUND_ARCHIVE.md. In a regular browser, create Google Cloud project, enable Drive API, configure Auth Platform branding/audience and test account, create Web OAuth client with exact localhost:19006 origin. Use client ID only. Save local archive with original photo and sound, then authorize drive.file and upload. Verify checksums, folder and both media; choose private or explicitly opt in to link access for intended recipients. Add Drive QR to print editor, Save Photo and Prepare Print JPEG; scan each digital output, then print one using the official app and scan physical film after development. Test a private link as intended signed-in user, a public test link in a signed-out browser only with synthetic media. Keep independent ZIP backups. Old Fujifilm printed QR URLs cannot be redirected by our app. Camera-native custom QR payload needs observed command support; a rendered app QR already provides a fallback. Never share OAuth secrets or tokens.

## What to send

A test manifest with firmware/app/OS, test number, timestamps, exact actions, expected vs actual result, original synthetic test media and relevant privacy-reviewed trace. Pairing/reconnect and print first, then remote and sound. Keep raw logs outside the repo; no real serials or personal account data in public fixtures. A positive capture establishes only that operation and firmware, not all camera capabilities. Native Android BLE, status commands, audio extraction, camera-native QR and shortcut upload need their own verification. Native OAuth and Electron device chooser are separate implementation tasks. No firmware change required.

## Sources

- https://source.android.com/docs/core/connect/bluetooth/verifying_debugging
- https://developer.android.com/studio/debug/bug-report
- https://www.instax.com/mini_liplay/en/support/faq/
- https://www.instax.com/mini_liplay/en/support/howtouse/
- https://github.com/splch/instax-print
- https://github.com/javl/InstaxBLE/issues/2
- https://github.com/javl/InstaxBLE/issues/18
- https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid

## Firmware 3.09 evidence-driven additions

Record the displayed firmware version (3.09 is the reference, not a hardware measurement). In the two-sound test copy DCIM before and after official Sound Print interaction, check matching DSCF JPG/WAV stems and use ffprobe on WAV files. Correlate DBIndex, image and audio bytes, sequence numbers and URL stages only from owner-approved traces. In the QR stage record whether the phone receives or sends the full URL, an ID or an upload-complete result; keep actual URLs private. For frame slots use simple original artwork with solid, transparent and graded-alpha regions. Compare separate image/mask transfers. No DNS changes, certificate changes, guessed command replay, forced USB modes or firmware changes. See FIRMWARE_3_09_RESEARCH.md.
