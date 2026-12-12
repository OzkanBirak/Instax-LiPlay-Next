# Instax Mini LiPlay 5.9.0 (70) — Initial static APK analysis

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

**Not yet known:** whether the UUID is used by every LiPlay hardware revision, packet framing, the handshake, session identifiers, command set, image encoding, frame-storage commands, acknowledgment behavior, checksums, and error codes.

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
