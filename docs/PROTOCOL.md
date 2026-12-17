# Instax Mini LiPlay 5.9.0 (70) - Initial static APK analysis

**Update:** the subsequent [HM1 SPP capture](SPP_CAPTURE.md) confirms the wire framing and observed read-only request/reply pairs. Earlier static and community findings below are historical.

## Evidence

Source: the approximately 111 MB original APK supplied for analysis. The findings below came from an ASCII string scan of `classes.dex`, `classes2.dex`, and `classes3.dex` inside the APK. This is **not** a complete decompilation or a capture of real Bluetooth traffic.

| Identifier found in APK | Interpretation |
| --- | --- |
| `Lcom/fujifilm/bluetooth/BtcConnectionService;` | Manufacturer Bluetooth Classic connection service class |
| `Landroid/bluetooth/BluetoothSocket;` | Access to Bluetooth Classic sockets |
| `createRfcommSocketToServiceRecord` | RFCOMM client connection call |
| `createInsecureRfcommSocketToServiceRecord` | Insecure RFCOMM connection alternative |
| `00001101-0000-1000-8000-00805F9B34FB` | Standard Serial Port Profile (SPP) UUID |
| `MY_UUID` | Connection UUID field or constant |
| `InstaxBo19Service`, `BtcConnectionService` | Manufacturer-specific connection/data layer |
| `CustomFrame1PrintTimes` / `CustomFrame2PrintTimes` / `CustomFrame3PrintTimes` | Print counters for three custom-frame slots |

**At the time of the initial APK scan, not yet known:** whether the UUID is used by every LiPlay hardware revision, packet framing, the handshake, session identifiers, command set, image encoding, frame-storage commands, acknowledgment behavior, checksums, and error codes.

## Official support reference

https://www.instax.com/mini_liplay/en/support/faq/

- Pairing the camera requires confirmation of the verification code displayed on the camera.
- The manufacturer states that **only one phone can connect at a time**; switching phones requires removal or replacement of the previous pairing.
- Custom JPG/PNG frames can be created and assigned to physical shortcuts.
- Camera-side frames have limitations when printing directly from a phone.

## Safe verification plan

1. Capture an Android Bluetooth HCI snoop log while pairing and printing a single non-sensitive image with the original app. Redact MAC addresses, personal photos, and device identifiers before sharing.
2. Identify service discovery, L2CAP sessions, the RFCOMM channel, and packet boundaries in Wireshark.
3. Isolate non-destructive read-only queries and identify sequence numbers, checksums, and acknowledgments.
4. Write tests using a mock transport or captured packets.
5. Test against actual hardware only after confirming the necessary write protocol.
6. Validate shortcut/frame upload and photo printing as separate command families.

**No blind commands, camera firmware modifications, or attempts to bypass manufacturer encryption are implemented in this repository.**

## Application integration

- **Editor:** a 600 × 800 composition canvas. The actual LiPlay print format still needs verification.
- **Stickers:** only user-selected PNG, JPG, or WebP assets that have been shared or exported; no private database access to other applications.
- **Windows/Linux:** Electron + React Native Web interface; a native RFCOMM desktop bridge is not yet implemented.
- **Multiple profiles:** multiple stored device profiles in the app do not imply simultaneous connections from multiple phones.

## InstaxBLE reference integration (offline)

Pinned upstream: [javl/InstaxBLE @ 804dca8cfaba5db48bc5f961aab106006e600303](https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303), MIT (see ../THIRD_PARTY_NOTICES.md). Sources: InstaxBLE.py, Types.py, readme.md.

- Requests use 41 62, responses 61 42, two-byte big-endian total size and opcode, payload, and a checksum making the byte sum 255 modulo 256. The TypeScript parser handles fragmented and concatenated frames; invalid framing fails closed.
- SUPPORT_FUNCTION_INFO (0002) types 0/1/2 are decoded offline for dimensions, battery, film and charging. Response byte 6 is retained without assigning unverified meaning. Camera/print/frame opcodes are catalogued, not executed.
- The upstream GATT UUIDs are recorded as reference only. The generic writeBytes entry point always rejects. A later HM1 capture-backed read-only diagnostic is available on Android and Linux Electron; no printing or mutation writes are enabled. Native BLE is not implemented.
- Upstream lists LiPlay as tested but describes its image size as guessed. Its 900-byte Mini Link chunks, 182-byte GATT fragments and 105 KiB JPEG target are not LiPlay constants; issue #18 and #21 describe model differences. Print sequence 1000/1001/1002/1080 and custom frame family 8300–8304 are candidates only. Physical shortcut and live view require independent captures.
- Original tests use synthetic bytes; the status-specific fixture now contains selected nonserial captured packet pairs. Capture pairing/reconnection, device information, direct print, and three individual shortcut assignments with the official app. Compare RFCOMM payload framing, direction, length, checksum, ACK, image encoding and chunk limits before enabling each operation separately. Record firmware/revision without assuming USB connector type defines Bluetooth capability.

## Community hardware research

[spca-fun issue #2](https://github.com/mheistermann/spca-fun/issues/2) lists Fujifilm instax mini LiPlay among Sunplus SPCA SoC devices and links the manufacturer's FPUPDATE.DAT firmware file. The issue gives no specific LiPlay SoC model; SPCA6330 and SPCA6550 refer to other cameras in that list. This is a community lead, not a confirmed hardware identification. The app neither downloads nor flashes firmware.

## SwiftMTP - proposed LiPlay USB/MTP device profile

Source: [EffortlessMetrics/SwiftMTP-dev](https://github.com/EffortlessMetrics/SwiftMTP-dev), [pinned device record](https://github.com/EffortlessMetrics/SwiftMTP-dev/blob/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05/Docs/SwiftMTP.docc/Devices/fujifilm-instax-mini-liplay-0359.md) at `eb4480c901d9bd463b1f5d62bb4284cdc2c88e05`. The upstream repository is AGPL-3.0 licensed. **No source code has been copied or linked into this app.** The device page lists its status as **Proposed** and the device-profile author, date and originating commit as unknown. The upstream README warns that most device quirks are research-based; this is not a verified successful LiPlay USB file-transfer trace.

| Field in upstream LiPlay 0359 profile | Reported value |
| --- | --- |
| USB vendor ID | `0x04cb` |
| USB product ID | `0x0359` |
| Device Info Pattern | `None` |
| Interface class / subclass / protocol | `0x06 / 0x01 / 0x01` |
| Maximum chunk size | 4.2 MB (source does not specify an exact integer byte count) |
| Handshake timeout | 8000 ms |
| I/O timeout | 30000 ms |
| Stabilization delay | 200 ms |
| Inactivity timeout / overall deadline | `default` (unspecified) |
| 64-bit partial object retrieval | No |
| Partial object sending | No |
| Prefer object property list | No |
| Write resume disabled | Yes |

These are proposed **USB/MTP** parameters, not Bluetooth RFCOMM/GATT settings, print packet constants, or confirmed camera capabilities. The application does not open USB sessions, exchange MTP commands, transfer files over USB, or write firmware. The LiPlay's Micro USB and USB-C charging variants have not been shown by this record to support MTP in practice.

## Sound Archive research

See [SOUND_ARCHIVE.md](SOUND_ARCHIVE.md). Manual import and Drive QR export are separate from the unverified camera media and audio-transfer protocol. No new camera opcodes are enabled.

## Remote Shooting static analysis

See [REMOTE_SHOOTING.md](REMOTE_SHOOTING.md). The official APK bytecode independently corroborates the remote opcode catalogue and request framing. This updates evidence to observed, not verified; live hardware writes remain disabled.

## LiPlay BLE corroboration (community reference)

https://github.com/splch/instax-print/tree/b0d8fa9d645b70160d6d55860d0f71259792aae8 implements Web Bluetooth with the same service and characteristic UUIDs. InstaxBLE issue #2 independently reports LiPlay success on the IOS-labelled BLE endpoint: 1808-byte JPEG data chunks plus 11 bytes of framing/index/checksum, fragmented to 182-byte writes. Actual negotiated parameters must be measured. Issue #18 reports an optional big-endian JPEG byte limit at response payload offset 8 (after status, info type, dimensions and two undocumented bytes), not a universal LiPlay cap. The offline parser now exposes that optional field only on a successful response. New independently authored printTransfer helpers build candidate requests, verify indexed replies, and test cancellation with a fixture; no hardware writer is connected. Baseline JPEG marker inspection is not full image decoding; the web preparation path separately decodes its output and verifies any QR. No source from the unlicensed instax-print application or its vendored encoder is copied. See docs/HARDWARE_VALIDATION.md.

## Firmware 3.09 evidence

See FIRMWARE_3_09_RESEARCH.md for exact binary identity, file offsets, field names, confidence and experiments. Firmware strings corroborate print, status, live view, DBIndex, WAV transfer, QR and custom frame subsystems. Capability states marked observed remain blocked; no dispatch table, field widths, transport direction or live hardware session has been verified. USB remains unknown. Use only normal OS pairing.
