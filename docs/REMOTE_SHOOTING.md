# Remote Shooting — LiPlay HM1 3.09 Bluetooth preview, shutter and post-view research

## Evidence and scope

Source: user-supplied com.fujifilm.instaxminiLiPlay 5.9.0 (70) APK.
SHA-256: ed2e8170ed69d1eeffbf3705e8e638921007c31850eda3e3f659f52598cffb08.
Three DEX files are present. The relevant request, response and task classes are in classes.dex.
Analysis used a local DEX parser for string/type/method tables, class_data_item and code_item instruction decoding; not a string-only search and not a network capture. The code below is independently rewritten, not copied Kotlin source. The APK is not redistributed.

Official documentation: https://www.instax.com/mini_liplay/en/support/howtouse/ and https://www.instax.com/mini_liplay/en/spec/. Existing InstaxBLE opcode references were independently corroborated by the APK. The live-only subset is now confirmed by an owner-authorized official-app hardware capture; other commands remain evidence-gated.

## Request structure

Request constructor/build at DEX file offsets 0x404da4 and 0x404a60: ASCII Ab, big-endian uint16 total length (7 + payload length), one-byte mode, one-byte type, payload, one-byte checksum. Request checksum method at 0x404a38 computes the complement modulo 256; all packet bytes sum to 255 modulo 256. Response constructor at 0x405034 reads a two-byte signature, uint16 length, mode, type, one result byte (OK = 0), then length - 8 payload bytes and checksum. Existing codec uses aB for response signature, a prior upstream assumption still to be verified with HCI. APK response constructor reads signature but does not establish its exact literal. SID enum constructor 0x41d948 and initializer 0x41d1a4 establish the mode/type assignments.

| Operation | Opcode | Request payload | Static method/code offset |
|---|---|---|---|
| Camera settings | 0x8000 | flash, timer, 0, 0 | CameraSettingsRequest.build 0x405528 |
| Camera settings get | 0x8001 | Not independently derived | SID initializer |
| Live view start | 0x8200 | 00 | LiveViewStartRequest.build 0x4067ec |
| Live view receive | 0x8201 | empty | LiveViewRequest.dataRequest 0x4066e0 |
| Live view stop | 0x8202 | 00 | LiveViewStopRequest.build 0x406854 |
| Shutter | 0x8210 | 00 | LiveViewTakePictureRequest.build 0x4068bc |
| Post-view start | 0x8220 | empty | LiveViewRequest.imageDownloadStartRequest 0x40673c |
| Post-view chunk | 0x8221 | int32 BE sequence | LiveViewImageDownloadDataRequest.build 0x406628 |
| Post-view end | 0x8222 | empty | LiveViewRequest.imageDownloadEndRequest 0x40671c |
| Post-view print | 0x8230 | empty | LiveViewRequest.printRequest 0x40675c; not enabled or exposed by new builder |

FlashOption initializer 0x41ad14: Auto=0, On=1, Off=2. TimerOption initializer 0x41dc0c: Off=0, 2 seconds=1, 10 seconds=2 (2000/10000 ms).
Example derived request bytes (synthetic, NOT captured): start 41 62 00 08 82 00 00 D2; shutter 41 62 00 08 82 10 00 C2; stop 41 62 00 08 82 02 00 D0.

## Live view and post-view responses

LiveViewDataResponse constructor at 0x408894: after result byte, transfer type byte, frame type byte, signed BE int16 data length, exactly that many data bytes. TransferType initializer 0x41dd7c: Frame=0 and FrameEnd=1. LiveViewTask.processResponse at 0x414dc0 appends each payload fragment and dispatches assembled bytes on FrameEnd, then clears the buffer. The UI references mjpegLiveView. JPEG boundary markers are required by our conservative decoder, but exact frameType semantics, dimensions, orientation, JPEG padding and real frame rate need capture verification.

ImageReceiveStartResponse constructor at 0x4086f8: picture type byte, signed BE int32 pictureSize, signed BE int32 frameSize. PictureType initializer 0x41bce0: JPEG=2, PNG=4, BMP=1, none=0, line order=16. The new decoder supports JPEG/PNG only. ImageReceiveDataResponse at 0x408630: int32 BE sequence number and length-12 data bytes (response overhead 8 + sequence 4). Official task starts sequence at zero, appends data, advances sequence, then requests upload end and decodes the captured image into a Bitmap. The returned post-view may differ from the full-resolution original stored in camera. Do not claim original 2560 x 1920 transfer.

## State machine

LiveViewTask.doAction (0x414a38), checkNextLiveView (0x414998) and processResponse confirm a preflight with InstaxInfo, battery and camera status, start, repeated receive calls, flash/timer settings, shutter, post-view start/data/end, optional print and stop. CAMERA_BUSY = 2. Official logic polls camera/battery state and retries certain busy responses. Our transport-independent controller requires a preflight adapter, serializes requests, validates result/opcode/length, bounds image size and sequence count, and only retries busy post-view start. It never automatically resends shutter. On fault it closes the adapter. Its polling and retry policy are a conservative implementation, not an exact reconstruction of the official startup, timing or error handling. No firmware, printing or unrelated opcodes are sent.

The original offline UI included a dark viewfinder, flash Auto/On/Off, 0/2/10s timer, offline demo, local sample import, countdown and Print Studio handoff. The demo uses a user-selected image, not phone camera or a simulated LiPlay connection. Device connection state alone does not enable a shutter. RemoteSession accepts an isolated fixture adapter; real hardware construction requires verified transport, framing, liveView and remoteCapture capabilities. The fixture controller is unchanged and still does not accept a hardware adapter. The separate capture-scoped Android path below does not enable that fixture controller or its setting writes.

## Required verification with the physical camera

1. Capture Android Bluetooth HCI snoop with the official app, on your paired camera. Start with fresh connection, enter Remote Shooting, wait for live view, stop. Save a separate trace for each operation. Record LiPlay model/firmware and app version.
2. Repeat with flash auto/on/off and timer off/2s/10s individually. Capture one shutter and post-view transfer; avoid printing unless deliberately wanted.
3. Compare RFCOMM/L2CAP channel and packet signature, startup negotiation, status payloads, frame types, fragment boundaries, checksums, busy replies, sequence size, response timing and disconnect/stop behavior. Redact unrelated traffic and account credentials before sharing. No guessed command replay.
4. Implement and verify an exclusive binary RFCOMM adapter (no UTF-8 or newline framing), one outstanding request, bounded timeout, stop/disconnect cleanup. Prove exact session handshake and validate firmware/model capabilities before updating the evidence gate. Confirm image orientation and preview transfer sizes.
5. Test connection loss mid-frame, delayed shutter response, busy status, failed capture, timer, malformed chunks, repeated start/stop, and no film consumption during remote capture. Physical printing stays independently gated.

## Tests and limitations

Synthetic tests validate derived packets, flash/timer mappings, fragments, malformed lengths, post-view sequence, complete transfer, and hardware gate. Additional tests now use captured control pairs and a synthetic JPEG, as detailed below. Linux Electron supports read-only status only; Windows and regular web have no native Classic transport. The Android status read and initial Next live-image display were validated by the owner on a physical HM1 3.09 and Galaxy A55. Further preview lifecycle/physical acceptance tests remain below.

## 17 December 2026 — owner official-app preview capture

The owner exported an isolated SPP interval of a real HM1 3.09 remote preview on Galaxy A55. Source is private; the repository contains only control packets, aggregate metadata and a generated test JPEG. All 1,788 SPP rows reassemble into 926 valid packets (463 requests + 463 responses). Framing, direction, checksums, lengths and complete consumption of both byte streams were checked. The preview was bracketed by ordinary status polling.

| Operation | Captured request | Captured response |
|---|---|---|
| Start | 41 62 00 08 82 00 00 d2 | 61 42 00 08 82 00 00 d2 |
| First receive / busy | 41 62 00 07 82 01 d2 | 61 42 00 08 82 01 02 cf |
| Receive | 41 62 00 07 82 01 d2 | aB, length, 8201, 00 01 00, uint16 BE JPEG length, JPEG, checksum |
| Stop | 41 62 00 08 82 02 00 d0 | 61 42 00 08 82 02 00 d0 |

431 successful receives, each one complete baseline RGB JPEG (160 × 120, 2,192–2,263 bytes), with one explicit busy result (02) immediately after start. All 431 were decoded locally; 292 distinct images by content hash. Preview start ACK to stop ACK: approximately 19.9 seconds; roughly 22 received JPEGs/s and 15 distinct images/s in this capture, not guaranteed camera performance. Successful image packets were fragmented across RFCOMM rows but the application-level transfer/end marker was 01 and frame type 00 for every observed image. The current narrow implementation intentionally rejects unknown frame types and dimensions. Two acknowledged 8000 settings writes (01 00 00 00 and 02 00 00 00) were also observed; user action/settings semantics still need targeted confirmation. No shutter or post-view traffic was observed. Raw images, hashes, addresses and trace are not published.

### Android experimental preview

1. From the merged main checkout, update, typecheck and run the native build or restart Metro with the existing matching development APK. Connect the camera as usual; close the official app first. Use a non-sensitive test scene.
2. Devices > Remote Shooting > Start live preview. The implementation repeats the existing capture-backed nonserial read-only status sequence, requires the exact FUJIFILM HM1 / 3.09 identity from the same binary socket, and sends 8200/00, 8201/empty, 8202/00 for preview alone. The independent explicit shutter path is described below. The preflight is Next's existing diagnostic, not an exact reconstruction of the official launch handshake.
3. Strict reply matching, single outstanding exchange, bounded native write/reply deadline, checksum/length checks, baseline image dimensions and bounded explicit busy retries. Display is throttled to about 15 updates/s, suppresses repeated images, and requests no disk cache or Gallery save. Stop is sent once after an in-flight exchange completes. An ambiguous timeout/malformed reply closes the socket rather than retry or send another command. Stop ACK is required for a successful run.
4. Test for 10–15 seconds; tap Stop live preview, then reconnect in Devices. Preview also stops on leaving the screen, app backgrounding or a 60-second trial limit (the pending exchange and stop ACK may take additional time). Android process kill or Bluetooth loss cannot guarantee a stop ACK; disconnect/reopen the camera normally if necessary. While operating preview alone, no shutter or post-view command is sent. The independent explicit zero-timer flash trial is below; hardware timer changes, print and archive media operations remain blocked. The fixture-only full remote controller and global capability gates remain unchanged.
5. Confirm movement, orientation, stability, stop, reconnect, and no change to film count. The native JPEG remains 160 × 120; Next defaults to a 90-degree portrait display (120 × 160). Rotate preview cycles through the four quarter turns locally, so the owner can determine the correct upright rotation without changing camera commands or JPEG data. Report any error/blank image and a sanitized short Next-only HCI excerpt if needed. Desktop preview is not implemented by this change.

### Initial physical Next preview success (17 December 2026)

Owner reported the live preview working on Galaxy A55 using `main` commit `60f5487` (initial preview implementation plus native render fix). Owner screenshot shows RFCOMM connected, a real 160 × 120 camera image in Remote Shooting and the active Stop live preview control. Metro log shows successful Android bundling without the previous render error. This confirms the initial end-to-end Android HM1 3.09 preview display. The owner subsequently confirmed smooth motion, but reported sideways landscape display while holding the camera upright. Actual frame rate, long-session stability, stop ACK, reconnect, film count after preview, and other camera operations still require direct validation. These still need direct owner confirmation. No screenshot, image content or device identifier is published. At that milestone the session was experimental, time-limited and preview-only; generic capability gates remain unchanged.


## 17 December 2026 — owner official-app shutter and post-view capture

The owner took one digital photo without printing using the official app on the HM1 3.09. An isolated SPP interval contains 55 rows, reassembled into 22 valid packets (11 request/reply pairs), with all declared lengths and checksums verified. No original photo, raw image bytes, addresses, or private snoop are committed. The recovered JPEG decoded locally: baseline RGB, 800 × 600, 28,854 bytes, no EXIF orientation or capture time. This is a post-view, not proof of full-resolution SD original retrieval. The earlier preview capture established stop (8202); the shutter excerpt ends at 8222, and the separate packet summary shows the official app resumed live receive afterward. Next's stop immediately after transfer is a conservative trial and was subsequently demonstrated on the owner's HM1 3.09.

| Operation | Request opcode and payload | Captured response payload |
|---|---|---|
| Shutter | 8210 / 00 | 00 |
| Battery and camera status | 0002 / 01, then 04 | 00 01 03 34 00 00; 00 04 04 02 00 00 00 00 00 00 |
| Post-view preparation | 8220 / empty | 02 (three replies, approx. 500 ms polling); then 00 02 00 00 70 b6 00 00 26 98 (JPEG, 28,854 bytes, 9,880 bytes per chunk) |
| Data | 8221 / zero-based 32-bit BE sequence (0, 1, 2) | 00 + sequence + 9,880 / 9,880 / 9,094 image bytes |
| Transfer completion | 8222 / empty | 00 |

Elapsed shutter request to completion ACK: approximately 2.65 seconds in this capture. Exact control packets and aggregate evidence are in `src/protocol/fixtures/hm1-shutter.json`; the fixture uses an independent generated 800 × 600 JPEG with three chunks. No generic capability flag was promoted.

### Android experimental digital shutter test

1. Update main. Use the existing matching Android development APK; restart Metro or reload the bundle. Close the official app and connect your HM1 3.09 in Next. If no setting is selected in Next, the camera's current settings apply. The optional flash trial below requests flash plus timer off; Next never sends a nonzero timer byte.
2. Open Remote Shooting, start live preview, and rotate until upright. Wait for an actual image, then tap Take photo once. The bounded session consumes one explicitly queued shutter, sends the two captured read-only status selectors, then polls only an explicit busy response at 500 ms intervals (up to 20 attempts). The total capture deadline is 30 seconds; malformed/unexpected replies, failed writes, disconnect or cancellation fail closed. No shutter retry, print request, firmware write, or camera archive command is sent.
3. Once metadata, sequence, exact size, checksums, baseline JPEG markers/dimensions and completion ACK pass, the app offers the post-view for review. It uses the preview's display rotation; it does not rotate or recompress original bytes. Stop is then requested once and the socket closed. A failed stop/disconnect is reported; a complete already received image may still be saved. No partial transfer is saved. Keep the screen open until finished; unsaved review is lost on leaving.
4. Tap Save post-view to Gallery, then Open Gallery. The local record is Transferred with distinct remote-postview provenance; not marked Printed. Timestamp is the phone clock when attempting shutter, not verified camera EXIF capture time. The exact raw landscape 800 × 600 JPEG is retained as the original. Gallery, viewer and Print Studio use a separate lossless PNG physically rotated to match the selected review orientation. At 90° or 270° the view is 600 × 800, without crop or resizing. Export oriented PNG shares the upright copy, while Export original photo retains exact JPEG bytes. Older untagged HM1 post-views default to the physically confirmed 90° rotation on Gallery load; Rotate photo can correct any orientation. Other imports are not migrated.
5. Verify exactly one camera photo, a corresponding review and Gallery item, correct upright review rotation, camera stop/disconnect/reconnect, and unchanged film count. If uncertain or failed, check the camera before taking another shot. Initial physical shutter and Gallery acceptance were confirmed; see the owner result below. Hardware self-timer, physical printing, frames and shortcuts, printed-image enumeration and audio transfer remain independently blocked. The observed zero-timer flash trial is below. See the owner self-timer capture and phone-side trial below. Next gather a deliberately authorized direct print trace only if film consumption is acceptable.

### Owner hardware result (17 December 2026)

On Galaxy A55 / HM1 3.09 with main commit `654df47`, the owner reported successful remote capture, a clear upright post-view at 90° (600 × 800 display), and successful Gallery save. The screen showed the completed capture and disconnected session. The owner confirmed the app and camera still reported five film sheets; no print was requested or observed. The first Gallery save displayed the raw landscape JPEG rather than its review rotation. The orientation update uses a separate lossless PNG, with original bytes preserved and a local migration for older unrotated post-views. The owner subsequently confirmed Gallery correctly showed portrait images after the orientation update. The camera command allowlist and one-shot session restriction remain unchanged; no print or archive capabilities were enabled by the orientation update.

## 17 December 2026 — owner official-app flash and timer settings output

The broader SPP extraction from the owner's settings capture showed acknowledged 8000 writes with all three distinct four-byte payloads: 00 00 00 00, 01 00 00 00, and 02 00 00 00. The first-byte mapping (Auto=0, On=1, Off=2) agrees with the prior APK analysis. The second, third and fourth bytes were always zero. The latest preview interval contained five acknowledged settings writes with first bytes 1, 2, 0, 1, 1; no nonzero timer value or 8001 reply was present. The trace did not independently label each UI action or establish actual flash illumination. The timestamp filter initially missed the session because the extracted log timestamps appeared three hours ahead of the reported local bugreport time; use packet-relative sequencing, not absolute wall clock. See `src/protocol/fixtures/hm1-flash.json` for the three unique exact control pairs.

| Flash mode (static mapping) | Captured 8000 request | ACK |
|---|---|---|
| Auto | 41 62 00 0b 80 00 00 00 00 00 d1 | 61 42 00 08 80 00 00 d4 |
| On | 41 62 00 0b 80 00 01 00 00 00 d0 | 61 42 00 08 80 00 00 d4 |
| Off | 41 62 00 0b 80 00 02 00 00 00 cf | 61 42 00 08 80 00 00 d4 |

Android experimental flash: after same-socket HM1 3.09 preflight and a valid preview frame, a user can explicitly choose Auto/On/Off. A single valid request occupies the exclusive exchange until the strict success ACK arrives. The UI does not assume a current setting or send a setting automatically, and the shutter stays disabled while acknowledgement is pending. Preview continues before the next shutter in this trial. Failure, malformed ACK, timeout or disconnect closes the socket rather than automatically retrying. The payload always requests timer off with zero reserved bytes. Nonzero hardware self-timer writes remain disabled; no 8001 query, generic writes, print or new capability flags. Test Auto/On/Off with separate photos on HM1; ACK confirms reception, not actual illumination. The owner subsequently confirmed that the physical Next flash behaviors were as expected. This is owner-reported hardware acceptance on HM1 3.09, not automatic validation of every firmware.


## 17 December 2026 — owner self-timer capture (flash held Off)

The owner reported taking three official-app digital photographs in order with timer Off, 2 seconds, and 10 seconds, all with flash Off. The provided tail of `05-timer10.btsnoop` includes the complete settings/shutter pairs for the second and third take, plus the first take's post-view completion. Both delayed takes use the same acknowledged zero-timer settings packet and the same immediate shutter request. The earlier log (`.last`) includes other sessions and is not used for this comparison. No raw snoop, image, device identifier or unrelated traffic is published.

| Owner-labelled take | Settings request (relative seconds) | Shutter request (relative seconds) | Elapsed settings-to-shutter |
| --- | ---: | ---: | ---: |
| 2 s | 631.075048 | 633.832631 | 2.757583 s |
| 10 s | 638.060457 | 649.090602 | 11.030145 s |

Both settings requests: `41 62 00 0B 80 00 02 00 00 00 CF`; success ACK: `61 42 00 08 80 00 00 D4`. Both shutter requests: `41 62 00 08 82 10 00 C2`; success ACK: `61 42 00 08 82 10 00 C2`. Both subsequently have successful post-view completion ACK (at 635.943843 and 651.187441 seconds). The observed timer field is zero, including the 10-second take. The delays strongly support scheduling the shutter on the phone; the excerpt alone does not prove the official app's internal countdown implementation. The elapsed figures include UI interaction and are not exact timer measurements. The first take's shutter/settings are outside the provided tail.

### Android experimental phone-side self-timer test

1. Pull main, reload the existing Android native development build, connect HM1 3.09, start live preview and wait for a real frame. Optionally explicitly select Flash Off and wait for its ACK. Choose Self-timer Off, 2 s, or 10 s. No timer setting packet is sent when selecting a duration.
2. Tap Take photo once. A local monotonic countdown begins when the pending request is consumed after a preview frame (and any prior settings acknowledgement). Live JPEG receives continue during the delay. The shutter is sent only at or after the local deadline, using the same captured immediate request, then the existing bounded post-view flow. Bluetooth response and exposure/transfer latency can add time. Each session still permits only one photograph; there is no print command.
3. Try a 10-second timer and tap Cancel self-timer before the shutter starts. Wait for cancellation acknowledgement in the UI; live preview remains available and a new explicit take can be requested. Stop, leaving, going into the background, session expiry or connection failure also prevents a pending shutter. Cancellation cannot undo an already transmitted shutter. If uncertain, check the camera before trying again.
4. Reconnect between completed takes; test Off, 2 s and 10 s and verify the countdown, physical shutter, oriented Gallery result and unchanged film count. Next's phone-side timer was tested with simulated exchanges and subsequently accepted by the owner on the physical camera.

Nonzero timer writes, arbitrary setting packets, printing, firmware and archive operations remain blocked. The prior APK-derived timer values remain research only. The 60-second preview trial remains in effect; expiry cancels an outstanding countdown rather than extending the session or sending a late shutter.

### Owner-reported physical self-timer acceptance (17 December 2026)

After updating to timer implementation commit `2a6ecaf`, the owner was asked to test the 2-second and 10-second countdowns, cancel a pending 10-second countdown, verify portrait Gallery saves and confirm the unchanged five-sheet film count. The owner replied that everything was working correctly. This is owner-reported acceptance of the checklist on HM1 3.09 / Galaxy A55, not an independently instrumented timing measurement or a test of every firmware. No generic capability gates or nonzero hardware timer writes are enabled. The next independent research target is Direct Printing; do not consume film unless the owner chooses to run the official-app single-print capture.
