# HM1 3.09 printed-photo retrieval trial

## Evidence - 17 December 2026

The owner supplied a reassembled, privacy-minimized official-app SPP summary for frames 26421-26562. All 22 application packets (11 requests and matching replies) have valid declared lengths and checksums. No unassembled bytes remain. The JPEG start marker is at byte 5 of the first DATA payload; its end marker is at byte 16 of the final DATA payload. No private image bytes, addresses, identifiers, screenshots or original logs are included.

| Operation (tentative interpretation) | Opcode | Captured request payload | Captured reply payload |
|---|---|---|---|
| Slot information | 8100 | empty | 00 08 followed by 24 zero bytes |
| Select slot 0, image metadata | 8101 | 00 00 00 00 | 00 02 00 00 E7 9D 00 00 26 98 |
| Receive indexed chunks | 8102 | 32-bit big-endian index 0 through 6 | 00 + matching index + JPEG bytes |
| Complete download | 8103 | empty | 00 |
| Complete printed-image record | 8108 | 00 00 00 00 08 | 00 |

The observed metadata length is 59293 bytes (0xE79D) with a 9880-byte (0x2698) chunk size. Six full chunks contain 9880 JPEG bytes each; the final chunk contains 13 bytes with no padding. JPEG contents, image orientation, dimensions and official-app Gallery export equality were not independently checked from the summary. The first descriptor marker 08 is not treated as a general record-table or presence flag. APK serializer analysis identifies 8108 as BE32 DBIndex followed by completion flags; bit 0x08 is the printed-image flag. This exact captured index-0 command is now sent after the original is durably staged.

## Android experimental implementation

- Connect the paired HM1, choose an existing printed photo to send on the camera, then open Receive printed photo and explicitly start one receive. The trial uses an exclusive binary RFCOMM socket with the verified identity/status preflight, firmware 3.09 and reported 600 x 800 print geometry. No other model or firmware is enabled.
- Require the exact observed 26-byte successful 8100 shape and slot 0 marker 08. Do not infer semantics of the other 24 bytes. Only request slot 0; no bulk transfer or stable record IDs are claimed. If a marker has changed after an official-app transfer, show the marker and stop without guessing another command.
- Require type 02, nonempty bounded JPEG size (local maximum 153600 bytes) and the observed 9880-byte chunk negotiation. Each DATA response must have exact success status, matching index and length including a short final chunk; verify strict framing/checksum on reassembly, with bounded exchanges, no retries and no unsolicited/duplicate responses.
- Send 8103 only after all declared bytes were received. Its success is mandatory before any review. Require baseline JPEG structure with start/end markers and conservative decoded-dimension bounds (max 1600 per side and 1.28M pixels); show the actual image through the native decoder before offering Save to Gallery.
- Cancel, background, timeout, unknown marker, refused metadata and malformed/incomplete replies stop the operation, release listeners and close the socket. No speculative cleanup after failure. On successful JPEG validation and durable staging, send the exact captured 8108 index-0 flag-8 command and require a success reply. Never acknowledge media that was not stored. An uncertain acknowledgement is not retried. Reconnect manually; there is no automatic retry. No 1080 print, 8210 shutter, deletion or firmware command is sent.
- The valid original is staged before the completion acknowledgement; the explicit review/save action adds the chosen orientation and device copy. Exact received JPEG bytes are kept without cropping, rotating or re-encoding, with Printed and Transferred categories and distinct hm1-printed-transfer provenance. No timestamp is fabricated as original capture time. A repeat save deduplicates by content hash. This is NOT a full-resolution SD original or general camera archive browser.
- Linux/Electron, iOS, ordinary web, other slots, sound retrieval and hardware shortcuts remain unavailable through this trial.

## Hardware validation

1. Update main and reload the existing Android development app. Close the official app and connect to the LiPlay from Devices. Check actual sheet count on the camera first.
2. Choose the photo on the camera first. Then use Devices > Transfer printed photo > Receive printed photo > Receive selected photo (or Gallery > Import > Receive from LiPlay camera to navigate to Devices).
3. Wait for the transfer, then inspect the exact received image and dimensions. No print or shutter is requested. If successful, tap Save to Gallery and Open Gallery. Verify both Printed and Transferred filters, and compare the picture with the official-app result.
4. Confirm film count is unchanged. If the trial refuses a slot marker, stop and report the exact error; do not change camera flags or print a new sheet. If the image orientation is incorrect, report its dimensions and orientation rather than altering original bytes.
5. Further capture evidence should distinguish other records, already transferred vs new photos, other 8108 flags and whether the official export modifies the received JPEG. No raw photo payload or bugreport is required in the repository.

Unit tests use captured control frames and synthetic JPEG-shaped bytes, not the owner's picture. The owner verified reception, but reported the camera stayed in the Sending screen. Completion-flag handling and the one-check empty queue behavior require a new hardware test. See [shortcut and sound capture guide](HM1_SHORTCUT_SOUND_CAPTURE_GUIDE.md).
