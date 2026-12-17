# HM1 3.09 printed-photo retrieval trial

## Evidence - 17 December 2026

The owner supplied a reassembled, privacy-minimized official-app SPP summary for frames 26421-26562. All 22 application packets (11 requests and matching replies) have valid declared lengths and checksums. No unassembled bytes remain. The JPEG start marker is at byte 5 of the first DATA payload; its end marker is at byte 16 of the final DATA payload. No private image bytes, addresses, identifiers, screenshots or original logs are included.

| Operation (tentative interpretation) | Opcode | Captured request payload | Captured reply payload |
|---|---|---|---|
| Slot information | 8100 | empty | 00 08 followed by 24 zero bytes |
| Select slot 0, image metadata | 8101 | 00 00 00 00 | 00 02 00 00 E7 9D 00 00 26 98 |
| Receive indexed chunks | 8102 | 32-bit big-endian index 0 through 6 | 00 + matching index + JPEG bytes |
| Complete download | 8103 | empty | 00 |
| Uninterpreted final command | 8108 | 00 00 00 00 08 | 00 |

The observed metadata length is 59293 bytes (0xE79D) with a 9880-byte (0x2698) chunk size. Six full chunks contain 9880 JPEG bytes each; the final chunk contains 13 bytes with no padding. JPEG contents and dimensions were not independently decoded from the summary. The owner later confirmed that the official app saved the photograph previously printed by Next, that the saved file is a 600 x 800 JPEG of about 99.9 kB, and that three film sheets remained afterward. That exported size differs from the 59293-byte wire metadata; byte equality or the reason for the difference is not established. The initial Next trial obtained marker 00 rather than 08; it correctly did not request an image but closed too early. The owner clarified that the transfer is initiated through the camera's printed-image transfer menu, corroborated by [Fujifilm's LiPlay guide](https://magazine.instax.jp/cheki-press/how-to/019-miniliplay-usage/). The 00 state is treated as waiting for a supported selection, not proof that the print history is empty. The first slot marker 08 is not interpreted as a general presence/transfer flag. The final 8108 command could affect camera state and is deliberately not replayed.

## Android experimental implementation

- In Devices connect the paired HM1 and explicitly open Receive printed photo. The trial uses an exclusive binary RFCOMM socket with the verified identity/status preflight, firmware 3.09 and reported 600 x 800 print geometry. No other model or firmware is enabled.
- Start a foreground receiver and keep the phone awake while its review dialog is open. Require the observed 26-byte successful 8100 shape. While the first marker is 00, poll only 8100 at one-second intervals for at most 120 seconds after identity preflight. Show the camera-side selection instructions and remaining time; report other nonzero markers without interpreting them. Require the captured single-selection pattern (08 followed by 24 zero bytes) before requesting slot 0. Other patterns are not guessed; report the marker table if unsupported or on expiry. No bulk transfer or stable record IDs are claimed.
- Require type 02, nonempty bounded JPEG size (local maximum 153600 bytes) and the observed 9880-byte chunk negotiation. Each DATA response must have exact success status, matching index and length including a short final chunk; verify strict framing/checksum on reassembly, with bounded exchanges, no retries after failed requests and no unsolicited/duplicate responses. Polling a successful waiting-state list response is not a failure retry.
- Send 8103 only after all declared bytes were received. Its success is mandatory before any review. Require baseline JPEG structure with start/end markers and conservative decoded-dimension bounds (max 1600 per side and 1.28M pixels); show the actual image through the native decoder before offering Save to Gallery.
- Cancel, background, timeout, unknown marker, refused metadata and malformed/incomplete replies stop the operation, release listeners and close the socket. No speculative cleanup command after failure and no 8108 flag write. Reconnect manually; there is no automatic retry. No 1080 print, 8210 shutter, deletion or firmware command is sent.
- Only a completed transfer can be saved. Exact received JPEG bytes are kept without cropping, rotating or re-encoding, with Printed and Transferred categories and distinct hm1-printed-transfer provenance. No timestamp is fabricated as original capture time. A repeat save deduplicates by content hash. This is NOT a full-resolution SD original or general camera archive browser.
- Linux/Electron, iOS, ordinary web, other slots, sound retrieval and hardware shortcuts remain unavailable through this trial.

## Hardware validation

1. Update main and reload the existing Android development app. Close the official app and connect to the LiPlay from Devices. Check actual sheet count on the camera first.
2. Use Devices > Transfer printed photo > Receive printed photo > Start waiting for camera (or Gallery > Import > Receive from LiPlay camera to navigate to Devices). Wait for the waiting screen. On the camera open the printed-image transfer option from MENU/OK, select one existing previously printed image, then confirm transfer on the camera. Do not select reprint or press the print button.
3. Wait for the transfer, then inspect the exact received image and dimensions. No print or shutter is requested. If successful, tap Save to Gallery and Open Gallery. Verify both Printed and Transferred filters, and compare the picture with the official-app result.
4. Confirm film count is unchanged. If the camera does not begin transfer, the listener times out, or the trial refuses a marker table, stop and report the exact camera and phone messages; do not change camera flags or print a new sheet. If the image orientation is incorrect, report its dimensions and orientation rather than altering original bytes.
5. Further capture evidence should distinguish other slots, already transferred vs new photos, the meaning of 8108 and whether the official export modifies the received JPEG. No raw photo payload or bugreport is required in the repository.

Unit tests use captured control frames and synthetic JPEG-shaped bytes, not the owner's picture. The initial Next hardware test confirmed a successful 8100 response with first marker 00, but no image request was made. Synthetic tests exercise delayed selection, timeout and cancellation; the actual transition from 00 to 08 in Next and subsequent native JPEG display and Gallery save still require the owner's test. The new polling cadence is experimental, not captured from the official app.
