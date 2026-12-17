# Android HM1 3.09 Direct Printing trial

## Evidence — 17 December 2026

The owner supplied a privacy-reviewed SPP excerpt with 171 RFCOMM application-data rows. Both directions fully reassemble into 117 packets (one status reply at the beginning of the interval, followed by 58 request/response pairs); declared lengths, checksum sums and packet boundaries were validated. The owner confirmed that the official app printed one correctly oriented, fully visible photograph and reduced the actual camera film count from five to four. This is evidence for HM1 firmware 3.09 on the Galaxy A55, not other firmware, BLE or desktop. The subsequent Next owner test is described below.

The transferred JPEG was independently decoded: 600 x 800 RGB, baseline-compatible JPEG, 57,137 actual bytes, JFIF and ICC metadata. Six 9,880-byte data chunks, each with a four-byte big-endian zero-based index, were used. Each full application packet is 9,891 bytes including header, length, opcode and checksum; the last data block has 2,143 zero pad bytes beyond the declared image length. RFCOMM fragmented the large application packets transparently; this is not the community BLE 1,808-byte chunk size. No captured photograph, raw log, device identity or private image hash is committed.

| Operation | Opcode | Captured request payload | Captured response payload |
|---|---|---|---|
| Start download | 1000 | 02 00 00 00 00 00 DF 31 (57,137 bytes) | 00 00 00 26 98 (9,880) |
| Data | 1001 | index u32 + 9,880 bytes | 00 + matching index u32 |
| End download | 1002 | empty | 00 |
| Printer precheck | 0002 / 02 | 02 | success, selector 02, flags 35 and opaque fields |
| Print exactly one | 1080 | empty | 00 0C (second byte meaning unknown) |
| Poll while printing | 0002 / 02 | 02 | C2 (observed 11 times) |
| Confirm status | 0002 / 02 | 02 | success, selector 02, flags 34 and opaque fields |

The start request to print request took ~2.0 s. After the single print request, 11 explicit C2 responses occurred at roughly one-second intervals; the first normal response with flags 34 arrived 13.832 s after the request. The low nibble changed 5 to 4, physically confirmed by the owner. Exact control pairs and aggregate evidence are in `src/protocol/fixtures/hm1-print.json`. The printer high bits, 0C and C2 semantics outside this sequence remain unverified.

## Implementation and safeguards

- Android Classic RFCOMM only, exclusive socket, same-socket nonserial status preflight. Require FUJIFILM HM1 firmware 3.09 and 600 x 800 reported geometry, a positive film count, and the observed 0x30 high-nibble flag family. Other pre-print flag families are intentionally rejected; do not bypass them. The 153,600-byte reported budget is also a conservative local cap, not proof of a physical print at that upper limit.
- Print Studio renders the current composition via its existing native PNG pipeline including all annotations and optional QR. Encode a baseline portrait JPEG with decreasing quality only as needed; decode the accepted image and verify dimensions and QR if present. Review the exact uploaded JPEG, then explicitly confirm a single sheet. Gallery > Edit photo uses the same path.
- Validate each 9,880-byte negotiation and index acknowledgement. Finalize and read printer status; only unchanged film before commit is accepted. No new commands are sent merely by connecting or preparing a review.
- Cancel before 1080 (including backgrounding) stops further writes and closes the socket after the bounded outstanding exchange. No 1003 cancel command is sent because it was not captured on HM1. The camera may retain a staged upload; check the camera, reconnect normally, and do not assume cancellation reset camera state.
- Send 1080 at most once; check exact 00 0C acknowledgement and poll only 0002/02 every second, treating only exact C2 as busy. Require a normal status with exactly one fewer sheet within 45 seconds. The UI labels the result as camera-reported and asks the owner to check the actual photo. After commit cancellation cannot undo physical printing. No automatic reprint, retry, reconnect, generic write or firmware change.
- Close the socket on success, fault or cancellation. If a response is lost, do not assume no film was used: physically check camera display and ejection before another explicit attempt. If disconnect cannot be confirmed, close it in Android settings.
- Save printed copy is optional and requires the completed result plus explicit owner confirmation after ejection. It keeps exact uploaded JPEG bytes as Edited and Printed, with `hm1-print` provenance, not Transferred. No claim of full camera archive retrieval.
- The older fixture-only BLE planner and generic hardware gates stay blocked. Web/Electron, iOS, other camera models and firmware, frame shortcuts, media archive, and native sound commands are not enabled by this trial.

## Owner physical Next test

1. Stop old Metro; pull main, run `npm run typecheck` and `npm run test:protocol`, reload the existing Android development build using USB Metro. No native dependency or Gradle change.
2. Disconnect the official app. Turn on camera; confirm actual remaining sheets (the prior official-app test left four). Connect in Devices and read status. Camera should report HM1 3.09, 600 x 800, expected possible count and observed status flags 0x34. If the app reports other flags, do not force the test; send the status result.
3. Open Gallery > Edit photo, or import one nonpersonal test image into Print Studio. Select Print, inspect the exact portrait JPEG. Cancel the review once and confirm no film was consumed.
4. If willing to spend one sheet, reopen the review and confirm one print. Keep the phone awake and app open. Watch checking, upload, sending/printing and the final reported count. Wait for physical film ejection. Do not print twice or disconnect deliberately during a commit.
5. Verify one print, upright and fully visible, then choose Photo ejected correctly — save printed copy. Verify the Printed Gallery category. If starting with four sheets, the camera should report three. Reconnect in Devices and read status again.
6. Report any exact error, progress phase and observed count. Do not repeat an uncertain attempt. If needed capture a short, privacy-reviewed HCI trace of the one Next attempt; no second print required.

Automated validation covers checksums, exact captured control frames, synthetic chunk padding, sequence, ready/no-film/firmware guards, cancellation, corrupt or refused acknowledgements, timeout, disconnect and uncertain commit. Quantitative physical print quality, additional flag states, camera models/firmware, and long-term device behavior remain untested.

## Owner-reported Next physical print success (17 December 2026)

After the Android trial was implemented in `9e69355`, the owner reported that the camera successfully printed an image from Instax LiPlay Next. This confirms initial end-to-end physical printing on the owner's HM1 3.09 / Galaxy A55. The owner subsequently supplied a screenshot of the exact review and a photograph of the physical result: the app reported 4 → 3 sheets, and the photograph was upright. Gallery save, pre-commit cancellation, timing and measured color quality were not separately confirmed. The scoped protocol and no-retry safeguards remain unchanged. The next independent test is retrieval of a previously printed image, without initiating another print.


## Owner-reported print alignment and full-bleed correction

The first Next print was physically successful, but showed an unintended white strip inside the film's existing colored frame. The exact JPEG review already showed this strip: the former digital-frame composition reserved 14 pixels on the sides/top and 62 pixels at the bottom, even with no caption (before any chosen decorative border). This is an application composition issue, not evidence of a failed Bluetooth transfer. Do not publish the owner's photo, screenshot or hardware identifier.

The default Full bleed layout now covers the entire 600 × 800 printable image area with no added border or blank footer. The source is cover-cropped without stretch, and intentionally selected decorative borders, caption overlays, stickers, handwriting, date stamps and QR remain supported. The original white art-card layout is still available explicitly as Digital frame; legacy presets retain that look. A pre-existing border in an imported image is not removed automatically. Inspect the exact review JPEG and cancel without using film before approving any further physical print. No printer-side geometry, transfer parameters or Bluetooth commands changed. The final edge alignment of the corrected output, physical film registration and printer crop tolerance are not yet measured on the camera.
