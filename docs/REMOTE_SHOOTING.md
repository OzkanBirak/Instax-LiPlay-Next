# Remote Shooting - LiPlay 5.9.0 (70) static protocol research

## Evidence and scope

Source: user-supplied com.fujifilm.instaxminiLiPlay 5.9.0 (70) APK.
SHA-256: ed2e8170ed69d1eeffbf3705e8e638921007c31850eda3e3f659f52598cffb08.
Three DEX files are present. The relevant request, response and task classes are in classes.dex.
Analysis used a local DEX parser for string/type/method tables, class_data_item and code_item instruction decoding; not a string-only search and not a network capture. The code below is independently rewritten, not copied Kotlin source. The APK is not redistributed.

Official documentation: https://www.instax.com/mini_liplay/en/support/howtouse/ and https://www.instax.com/mini_liplay/en/spec/. Existing InstaxBLE opcode references are independently corroborated by the APK, not by hardware.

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

The current UI includes a dark viewfinder, flash Auto/On/Off, 0/2/10s timer, offline demo, local sample import, countdown and Print Studio handoff. The demo uses a user-selected image, not phone camera or a simulated LiPlay connection. Device connection state alone does not enable a shutter. RemoteSession accepts an isolated fixture adapter; real hardware construction requires verified transport, framing, liveView and remoteCapture capabilities. No hardware binary adapter is implemented in this commit.

## Required verification with the physical camera

1. Capture Android Bluetooth HCI snoop with the official app, on your paired camera. Start with fresh connection, enter Remote Shooting, wait for live view, stop. Save a separate trace for each operation. Record LiPlay model/firmware and app version.
2. Repeat with flash auto/on/off and timer off/2s/10s individually. Capture one shutter and post-view transfer; avoid printing unless deliberately wanted.
3. Compare RFCOMM/L2CAP channel and packet signature, startup negotiation, status payloads, frame types, fragment boundaries, checksums, busy replies, sequence size, response timing and disconnect/stop behavior. Redact unrelated traffic and account credentials before sharing. No guessed command replay.
4. Implement and verify an exclusive binary RFCOMM adapter (no UTF-8 or newline framing), one outstanding request, bounded timeout, stop/disconnect cleanup. Prove exact session handshake and validate firmware/model capabilities before updating the evidence gate. Confirm image orientation and preview transfer sizes.
5. Test connection loss mid-frame, delayed shutter response, busy status, failed capture, timer, malformed chunks, repeated start/stop, and no film consumption during remote capture. Physical printing stays independently gated.

## Tests and limitations

Synthetic tests validate derived packets, flash/timer mappings, fragments, malformed lengths, post-view sequence, complete transfer, and hardware gate. They are not captured fixtures. No actual camera, binary transport or physical image was exercised. Windows/Linux have no native RFCOMM bridge. The existing device connection is only scaffolding. Hardware status remains observed, not verified.
