# Instax mini LiPlay firmware 3.09 - evidence and engineering decisions

Source: supplied Deep Research report, 2026-12-15. This document transcribes its factual observations and limitations. No disassembly or live hardware tests were performed in the original report transcription; the 2026-12-16 follow-up independently verified the header layout against the supplied firmware. All offsets are offsets in the complete firmware file, not runtime addresses. Both attachments were reported byte-for-byte identical. Official page lists 3.09 (enhanced Bluetooth pairing); the exact user-visible version field and official server hash were not independently decoded/verified. No older 3.08 or 3.07 comparison is available.

## Binary identity and structure

- FPUPDATE.DAT and FPUPDATE(1).DAT: 58,412,324 bytes (0x037B4D24), SHA-256 8301ef6d4039f78da1195ad2ae31f64e3a798a432fad3f6905b313bdcb7a8ca2.
- Magic at zero: SUNP BURN FILE. Further matches 0x000A4400, 0x0372D340, 0x0378223C are diagnostic-string candidates, not proven nested containers.
- **Corrected 2026-12-16 from direct read-only inspection:** LE32 at 0x10 = 0x037B4820 (declared container extent, 1,284 bytes shorter than file); 0x14 = 0x000B1A00 (HDR 1); 0x18 = 0x000B2A00 (HDR 2); 0x1C = 0x032B2B20 (candidate code start); 0x20 = 0; 0x24 = 0x037B1D20 (HDR 3); 0x28 = 0. All three pointed-to header signatures match. HDR 3 contains 98 nonempty distinct 112-byte filename records after its 32-byte header, ending exactly at 0x037B4820. The candidate code span between 0x032B2B20 and HDR 3 is 5,239,296 bytes; its runtime address and section boundaries are still unverified. See [community repository review](COMMUNITY_REPOSITORY_REVIEW.md) for provenance and limits.
- ThreadX MIPS32_4Kx/GNU Version G4.0c.4.0 banners near 0x000B154C and 0x037AFB28. Platform strings CA5310A, CA5000A, SPCA5330, BR28-00.08.45a, BASEFW_RELEASE_VERSION, 15759. Evidence of platform components, not exact retail SoC or universal instruction endian mode.
- HM1 product identifier; SIDC_DEVICE_VERSION 1.00 is a PTP field, not firmware version. FFSD_BRN:KC36800 v3.0x09.0x00@HW_KC36800_B0 near 0x032B3228 supports but does not prove version.
- Report counts 314 valid PNG headers, 340 JPEG SOI signatures, 33 bounded RIFF chunks (many WAVE); examples near 0x01C86D20. Headers are not necessarily complete decodable images; UI WAVs are not user recordings. Gzip-looking sequence at 0x034D5864 failed decompression. Low entropy and readable resources exclude a uniformly encrypted/compressed interpretation, not local compression/encryption.
- No complete section extraction, checksum schema, load map or Ghidra XREF/dispatch mapping yet. Report environment lacked Binwalk, Ghidra, Radare2, MIPS GNU objdump. Use the read-only inspection script below to reproduce selected observations, not to extract proprietary code.

## Bluetooth and direct print

Fully reversed 16-byte service UUID 70954782-2d83-473d-9e5f-81e1d02d5273 at 0x037A4368. Community write/notify UUIDs end in 4783/4784 in the first group (70954783/70954784). Community request/reply headers 41 62 / 61 42, big-endian length and opcode, reply status, checksum sum modulo 256 = 0xFF. Firmware byte patterns corroborate but do not establish parser semantics. Community 1808-byte chunks, 182-byte writes at ATT MTU 185, indexed zero-padded final chunk; negotiate and validate instead of guessing. 600 x 800 is app/community target, actual limits must be measured. Busy 0x01 and too-large 0x81 are community interpretations, not verified firmware status map.

| File offset | Observed handler string |
|---|---|
| 0x0373F110 | BTInterface_SendPrintImageInfoToAPP |
| 0x0373F86C | BTInterface_PrintImageDownloadStartFromAPP |
| 0x0373F994 | BTInterface_PrintImageDownloadEndFromAPP |
| 0x0373FA3C | BTInterface_PrintImageDownloadCancelFromAPP |
| 0x0373FA68 | BTInterface_PrintImageDownloadPrintFromAPP |
| 0x0373F3F8 | BTInterface_SendBatteryInfoToAPP |
| 0x0373F4D0 | BTInterface_SendPrinterCapInfoToAPP |

PrintImageDownloadStartReq fields picType, printOpt; response filePath; staging B:\PRINT_IMAGE_DOWNLOAD.JPG; print_end_time. SeqNo, FrameSize and PicLength occur in transfer diagnostics. BatteryInfo fields supp_info_type, remain_batt_per, excution_result; PrinterCapInfo fields supp_info_type, remain_film_num, excution_result. Other diagnostics nPinterErrorType, nPinterStatus, bFwUpdateRunning, bFwDataBackup. Do not infer widths, signedness or values from printf strings. Community start/data/end/cancel/print IDs 0x1000/0x1001/0x1002/0x1003/0x1080 remain reference-only.

Pairing routines at 0x0373EA9C and 0x0373EB0C indicate separate BLE and BR/EDR key management; pairing result and reply diagnostics exist. No key collection, security bypass or downgraded pairing. Use standard OS pairing, report authentication failures and validate reconnect on 3.09. An official older binary, if legitimately available, would enable differential research; do not downgrade hardware for this purpose.

## Remote shooting

| Offset | Observed handler string |
|---|---|
| 0x03740660 | BTInterface_LiveViewStartFromAPP |
| 0x037406EC | BTInterface_SendLiveViewFrameToAPP |
| 0x03740788 | BTInterface_LiveViewStopFromAPP |
| 0x037407F4 | BTInterface_LiveViewTakePictureFromAPP |
| 0x03740858 | BTInterface_UploadPostViewImageStartFromAPP |
| 0x037409D0 | BTInterface_UploadPostViewImageDataFromAPP |
| 0x03740AB8 | BTInterface_UploadPostViewImageEndFromAPP |
| 0x03740AE4 | BTInterface_PrintPostViewImageFromAPP |

LiveViewStartReq StartLiveview; LiveViewFrameRes TransferType, DataLenth (literal spelling); LiveViewCaptureReq takePicture; UploadPostViewImageStartRes PicType, PicSize, FrameSize, excution_result; UploadPostImageDataReq/Res SeqNo and response piclength. Frame-based and indexed transfer strongly suggested. Unknown format, timing, setting payloads, frame boundaries and verified wire mapping. Reconcile with the existing APK-derived codec, not a new guessed opcode table.

## Voice memo, media database and QR

WAV path patterns:
- D:\DCIM\%03d%s\%s%04d.WAV
- C:\DCIM\%03d%s\%s%04d.WAV
- C:\DCIM\%d_FUJI\DSCF%04d.WAV
- B:\iOS_8bit.WAV

| Offset | Observed handler string |
|---|---|
| 0x03740230 | BTInterface_UploadAudioStartFromAPP |
| 0x037403D8 | BTInterface_UploadAudioDataFromAPP |
| 0x037404F8 | BTInterface_UploadAudioEndFromAPP |
| 0x03740544 | BTInterface_SendUrlUploadAddressToAPP |
| 0x03740604 | BTInterface_UrlUploadCompleteFromAPP |

UploadAudioStartReq DBIndex; response AudioType, AudioSize, FrameSize; data requests SeqNo and responses SeqNo, audioLength, AudioData. DBIndex also appears in UploadImageStartReq, UrlUploadAddressReq and UrlUploadCompleteReq. Likely links operations for a camera record; not yet proven globally unique, persistent, or equal to a DCF filename. Original WAV encoding and possible iOS conversion remain unknown. Preserve bytes, timestamp source and hash; user confirms pairs.

QR library identifiers qrcodegen_makeBytes, qrcodegen_makeNumeric, qrcodegen_makeAlphanumeric, qrcodegen_encodeSegmentsAdvanced, Hce/Qrcode/hce_Qrcode.c, QrcodeText, QrcodeId, Final QrcodeId. Position/color/rotation diagnostics occur. URL neighborhood:

| Offset | Observation |
|---|---|
| 0x0374056C | %s%s |
| 0x03740574 | https://sound.instax.com/ |
| 0x03740590 | UrlUploadAddressReq DBIndex |
| 0x037405B4 | UrlUploadAddressRes URL_String, URL_Length |
| 0x037405E8 | https://sound.instax.cn/ |

Concatenation of fixed domain and identifier is plausible, not disassembly-proven. Native arbitrary URLs are unknown. Observe whether official phone sends full URL, identifier, or completion status. Never fabricate upload completion. No DNS poisoning: the printed HTTPS hostname remains Fujifilm's, TLS authenticates the endpoint and the domain is not ours. No certificate bypass, impersonation or network changes. Production path is app-generated QR pointing to confirmed Drive folder with local backup and QR validation. Legacy lookup is owner-confirmed, local-only mapping from original URL hash to Drive link; no automatic redirects, remote scanning, sync or recovery from the QR alone. Future opt-in stable HTTPS links on an owner-controlled domain can decouple storage location from newly printed QR, with authenticated editing and access control; not deployed.

## Custom frames and USB

B:\USER_RES\FR\CUSTF_01.JPG, CUSTF_02.JPG, CUSTF_03.JPG and corresponding CUSTFA01.DAT, CUSTFA02.DAT, CUSTFA03.DAT. Staging B:\FRAME_IMAGE_MASK_L.JPG, FRAME_IMAGE_MASK_S.JPG, FRAME_IMAGE_PICTURE_L.JPG, FRAME_IMAGE_PICTURE_S.JPG. FrameImageDownloadStartReq fields picType, nMaskType, FrameNO, PicSize. CustomFrameRes_SaveImg, SaveAlpha and SaveAlphaDirect diagnostics. Separate visible image and mask plausible; dimensions, encoding, compression and slot numbering require official upload captures. No custom-frame writer.

USB PTP, SP5K_USB_MODE_SIDC and SP5K_USB_MODE_MSDC strings are direct evidence of code in firmware, not of exposed retail interfaces. Charging-only official specs remain. SwiftMTP proposed profile is not verified. Read lsusb before/after; probe standard PTP/MTP only if naturally enumerated.

## Implementation and validation gates

| Work | Current software / next evidence |
|---|---|
| Pair/reconnect | Existing Classic scaffold and BLE discovery; capture 3.09 normal pairing/reconnect, separate transport and auth errors. |
| Status | Existing offline reference decoder; capture model/version, battery, charging, film and error replies. |
| Print | Existing baseline JPEG export and fixture transfer planner; capture official start/data/end/cancel if supported and one explicit print. Verify lengths, indexes, limits and ACKs. Never retry ambiguous print commits. |
| Remote | Offline codec/demo; capture live-view start/stop, frames, shutter and postview retrieval; reconstruct bounded assembler. |
| Audio | New WAV header and DCF hints; capture selection, image/audio start/data/end for two distinct records; verify original bytes, codec and DBIndex mapping. |
| QR | Existing app-generated Drive QR and new legacy lookup; capture URL direction and completion metadata, do not assume arbitrary URL support. |
| Frame | Existing editor/three local slots; capture three individual official assignments with original transparent/opaque gradients. |
| USB | Read-only enumeration and official specifications. |
| Archive | Test live Google authorization, permission policy, hashes, QR scans and physical prints; native OAuth and actual print remain unverified. |

Follow HARDWARE_VALIDATION.md with Galaxy A55 and Nobara. Enable HCI snoop and USB debugging, record firmware/app/OS and exact test times; one operation per adb bugreport. Inspect btatt, btl2cap and btrfcomm. For two test recordings copy DCIM before/after using rsync -a --checksum into private folders, compare diff -qr and sha256sum. Use file and ffprobe on WAV, compare timestamps and bytes. Record USB enumeration. Keep raw logs, secrets, proprietary blobs and private media outside the repo; sanitized synthetic or consented packet fixtures only. Exact file offsets, endian rules, opcodes, status values and negotiated limits require trace-backed specifications. No hardware capability is marked verified.

## Local reproduction

Run python3 tools/inspect_liplay_firmware.py /path/to/FPUPDATE.DAT (optionally supply second file for comparison). The independent script reports size/hash, known signatures, header words and selected literal offsets without writing anything. For deeper work use binwalk/Ghidra on a local copy; first reconstruct section/load map and endianness, then cross-reference string neighborhoods. Report tool limitations and do not redistribute firmware/resources or decompiled code.

## Sources and licenses

- https://www.instax.com/mini_liplay/en/support/firmware/
- https://www.instax.com/mini_liplay/en/support/faq/
- https://www.instax.com/mini_liplay/en/support/howtouse/
- https://www.instax.com/news/en/mini_liplay_20230718/
- https://github.com/splch/instax-print (no root license identified in prior audit; research only)
- https://github.com/javl/InstaxBLE (MIT; prior pinned reference)
- https://github.com/mheistermann/spca-fun (AGPL-3.0; SPCA6350/EKEN H9 methodology only)
- https://github.com/jpwsutton/instax_api (SP-2/SP-3 Wi-Fi only)
- https://github.com/EffortlessMetrics/SwiftMTP-dev (generic MTP pre-alpha; proposed profile only)
- https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security
