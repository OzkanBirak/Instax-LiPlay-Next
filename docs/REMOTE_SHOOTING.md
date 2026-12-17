# Remote Shooting — LiPlay HM1 3.09 Bluetooth preview and static protocol research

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

The original offline UI included a dark viewfinder, flash Auto/On/Off, 0/2/10s timer, offline demo, local sample import, countdown and Print Studio handoff. The demo uses a user-selected image, not phone camera or a simulated LiPlay connection. Device connection state alone does not enable a shutter. RemoteSession accepts an isolated fixture adapter; real hardware construction requires verified transport, framing, liveView and remoteCapture capabilities. The fixture controller is unchanged and still does not accept a hardware adapter. The separate capture-scoped Android preview path below does not enable that controller or its settings, shutter or post-view operations.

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
2. Devices > Remote Shooting > Start live preview. The implementation repeats the existing capture-backed nonserial read-only status sequence, requires the exact FUJIFILM HM1 / 3.09 identity from the same binary socket, and only sends 8200/00, 8201/empty, 8202/00. The preflight is Next's existing diagnostic, not an exact reconstruction of the official launch handshake.
3. Strict reply matching, single outstanding exchange, bounded native write/reply deadline, checksum/length checks, baseline image dimensions and bounded explicit busy retries. Display is throttled to about 15 updates/s, suppresses repeated images, and requests no disk cache or Gallery save. Stop is sent once after an in-flight exchange completes. An ambiguous timeout/malformed reply closes the socket rather than retry or send another command. Stop ACK is required for a successful run.
4. Test for 10–15 seconds; tap Stop live preview, then reconnect in Devices. Preview also stops on leaving the screen, app backgrounding or a 60-second trial limit (the pending exchange and stop ACK may take additional time). Android process kill or Bluetooth loss cannot guarantee a stop ACK; disconnect/reopen the camera normally if necessary. No shutter, flash/settings update, post-view, print or media write is exposed. The fixture-only full remote controller and global capability gates remain unchanged.
5. Confirm movement, orientation, stability, stop, reconnect, and no change to film count. The native JPEG remains 160 × 120; Next defaults to a 90-degree portrait display (120 × 160). Rotate preview cycles through the four quarter turns locally, so the owner can determine the correct upright rotation without changing camera commands or JPEG data. Report any error/blank image and a sanitized short Next-only HCI excerpt if needed. Desktop preview is not implemented by this change.

### Initial physical Next preview success (17 December 2026)

Owner reported the live preview working on Galaxy A55 using `main` commit `60f5487` (initial preview implementation plus native render fix). Owner screenshot shows RFCOMM connected, a real 160 × 120 camera image in Remote Shooting and the active Stop live preview control. Metro log shows successful Android bundling without the previous render error. This confirms the initial end-to-end Android HM1 3.09 preview display. The owner subsequently confirmed smooth motion, but reported sideways landscape display while holding the camera upright. Actual frame rate, long-session stability, stop ACK, reconnect, film count after preview, and other camera operations still require direct validation. These still need direct owner confirmation. No screenshot, image content or device identifier is published. The session remains experimental, time-limited and preview-only; generic capability gates are unchanged.

For the next capture, use the **official Fujifilm app**, not Next: separately perform a flash change, timer setting, and one deliberate remote digital shutter on a non-sensitive scene, including full post-view reception and exit; do not print. Next still intentionally disables the physical flash, self-timer and shutter controls. The shutter is never automatically retried. Then capture a single authorized direct print independently (film consumption).
