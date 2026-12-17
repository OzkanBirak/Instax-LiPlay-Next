# LiPlay HM1 SPP capture and first Bluetooth integration
17 December 2026 — PR #2 merged into `main`. Initial status capture below; see [remote preview analysis](REMOTE_SHOOTING.md#17-december-2026--owner-official-app-preview-capture) for the subsequent independent official-app session.

## Evidence and limitations

The supplied `spp-payloads.tsv` was a 394-row export of SPP application payloads, approximately 78 seconds long. All 394 rows have a valid direction header, declared total size and checksum (byte sum modulo 256 = 255). 197 requests and 197 replies alternate, with matching opcodes. The companion packet listing shows the RFCOMM multiplexer and data channel negotiation; this is Bluetooth Classic, not an ATT/GATT print capture. Wireshark channel/DLCI labels are not automatically the server channel; verify the actual SDP SPP record.

| Request opcode / selector | Observed information |
|---|---|
| 0000 | Session/support reply, raw support bytes; semantics not fully mapped |
| 0001 / 00,01 | FUJIFILM, HM1 |
| 0001 / 02 | Serial-like identifier, intentionally omitted from implementation/fixture |
| 0001 / 03,04,05 | Version-like strings; readable firmware 3.09 |
| 0002 / 00 | 600 × 800, candidate JPEG byte limit 153600 (150 KiB); not proof of a successful print |
| 0002 / 01 | Battery bytes initially 02 08, later 01 04; 75 request/reply pairs. Not percent; charging semantics unknown |
| 0002 / 02 | Printer flags initially 25h, later 15h; low nibble 5 is a possible film count, needs camera display comparison |
| 0002 / 03,04 | Repeated history/camera-status-like replies, opaque fields kept out of user telemetry |
| 8010 / 00 | One response, unknown meaning; not replayed |

No image upload/download, print commit, remote live view/shutter, frame or shortcut write, audio or database transfer was captured **in this initial status trace**. Other device traffic in the broader listing is not relevant. Do not publish raw btsnoop, serial numbers, addresses, bugreports, account tokens or personal media.

## Implementation

Android binary secure RFCOMM, native dependency explicitly pinned to 1.73.0-rc.17 (the newer upstream release retains binary mode and removes the obsolete Java `hasConstants()` override that failed to compile against React Native 0.81; the old non-dotted rc6 lacks binary mode). On-device status is explicit and read-only; connect sends no app requests by itself. The session sends 11 allowlisted selectors, validates manufacturer/model, framing/checksum, reply opcode/selector/length and response status, and stops without automatic retry on failure. The diagnostic omits 0001/02 and 8010/00; it is not a byte-for-byte reproduction of the official handshake. No universal capability is marked verified; this diagnostic is read-only. Other restricted Android trials have separate allowlists. A subsequent capture supports the separate experimental preview path described in REMOTE_SHOOTING.md. The native library may internally fall back to a secure channel-1 socket if SDP connection fails; do not manually force unsupported channels. Android APK build and an initial live read-only hardware test have succeeded on the owner's Galaxy A55; see the results below.

Nobara uses a narrow Electron IPC to a Python Bluetooth Classic socket. It requires an already paired device named Instax/LiPlay, confirmed SPP service and matching SDP server channel. It sends the same query allowlist and closes the socket after a single read. No raw shell or command interface is exposed, no addresses or replies persisted by this diagnostic. This implementation must still be tried against the actual BlueZ adapter and camera. Normal web browsers and Windows/iOS do not gain Classic access from this change.

The selected fixture excludes serial and unknown command; it is private-data-minimized, not the original trace. Run:

```bash
npm run test:protocol
python3 tools/liplay_status.py --self-test
```

## First Android live validation (17 December 2026)

Owner-reported device test on Galaxy A55 (SM-A556E) using the native APK built from PR #2 with `react-native-bluetooth-classic` 1.73.0-rc.17. The app connected to the physical LiPlay and displayed a successful read-only status result (owner screenshot and confirmation):

- Manufacturer/model: FUJIFILM HM1; firmware 3.09.
- Reported image dimensions 600 × 800; reported candidate image limit 153600 bytes. A successful image transfer/print has not been tested.
- Printer flags `0x35`; low nibble `5` matched the owner's confirmed five sheets remaining. This is one hardware-correlated sample, not a general proof across film levels or flag combinations.
- Raw battery fields `3 / 100` while the camera was charging (confirmed by owner). A follow-up screenshot supplied after the unplug/refresh request showed the same codes and flags, so no immediate charging distinction was established. Charging is an observed condition, not a decoded flag; neither field is established as a percentage. Compare unplugged/charging samples at similar charge and film levels before assigning meaning.
- The app reported that the camera replied to read-only status queries. This verifies the Android Classic connection and one status exchange on this model/firmware; it does not establish persistent telemetry, desktop compatibility, printing, remote shooting, shortcuts, or media transfer.

This observation is deliberately documented rather than changing the generic verification gates or enabling additional commands. No identifiers, screenshot, or raw Bluetooth capture are published here.

## Galaxy A55

1. On Nobara update the existing PR checkout without overwriting local edits:
   ```bash
   git fetch origin
   git switch main
   git pull --ff-only origin main
   npm install
   npm ls react-native-bluetooth-classic
   npm run typecheck
   npx expo run:android --device
   ```
   Verify version 1.73.0-rc.17. If upgrading from the previous commit, use `npm install` rather than `npm ci` initially so the existing local lockfile is updated. Rebuild because native connection behavior changed; Expo Go is unsuitable. If Android prebuild is stale, preserve native changes and private Gallery data before regenerating.
2. Turn on LiPlay and pair normally via camera MENU/OK > Bluetooth SETTINGS > PAIRING REGISTRATION, official app + Galaxy Nearby devices permission. Confirm camera code on both devices; close/disconnect the official app. Keep the camera awake.
3. In Next open Devices > Scan Paired Devices > Connect. Tap Read camera status once. Compare firmware, battery indicator, film remaining, charging state with the camera display. The battery codes are raw and the possible film count is tentative. No film is used.
4. If timeout/invalid response, stop, disconnect, reopen the camera connection, and send a sanitized Next-only SPP trace plus the exact error. Do not change flags or retry a mutation. Disconnect before switching to the official app.

## Nobara

Keep the phone disconnected (turn its Bluetooth off temporarily) and back up media before intentionally changing the camera's single registered host. If Linux pairing would replace your phone bond, finish the phone experiments first.

```bash
sudo dnf install bluez python3
sudo systemctl enable --now bluetooth
bluetoothctl
```

In bluetoothctl: `power on`, `agent on`, `default-agent`, `scan bredr`, then `scan off`, `pair CAMERA_ADDRESS` (confirm normally), `info CAMERA_ADDRESS`, `quit`. Check Paired: yes and Serial Port UUID 00001101-0000-1000-8000-00805f9b34fb. If `sdptool` is absent, use `dnf provides '*/sdptool'` to find its package. Do not run as root merely to avoid permissions.

```bash
sdptool browse CAMERA_ADDRESS
# Find the Serial Port (0x1101) service record and its RFCOMM Channel.
python3 tools/liplay_status.py --address CAMERA_ADDRESS --channel SDP_CHANNEL
npm run desktop
```

In Electron open Devices > Nobara camera status, enter the same address and channel, tap Read camera status. This is not a persistent connection; the socket closes after the result. Do not use the Wireshark display channel blindly. If pairing or SDP fails, send the redacted service record and exact error, not keys or address. Browser `npm run web` remains local editor/Gallery and optional BLE discovery only.

## What to capture next (official app, one operation per file)

Start with no-film tests. On Galaxy Settings > Developer options > Bluetooth HCI snoop log (Full if offered), cycle Bluetooth, disconnect unrelated devices. Note operation start/end, software version, camera firmware and real display readings. Use a synthetic image and harmless audio. Collect one bugreport per test from Nobara using `adb bugreport TEST.zip`; extract only the relevant btsnoop file locally, as described in [BLUETOOTH_INTEGRATION.md](BLUETOOTH_INTEGRATION.md). Capture while the official app is performing the operation; Linux btmon on a separate computer cannot passively see that session.

| Trace | Action and needed evidence |
|---|---|
| 01-status | Connect Next and read once; camera battery/film display before/after, charging state; with official app separate captures unplugged and charging, and if possible different battery/film levels |
| 02-remote-preview | Official app capture analyzed; physical Android Next preview demonstrated with smooth motion; confirm portrait direction, stop/reconnect and film count |
| 03-remote-shutter | Official-app digital shutter, post-view and flash/timer traces analyzed; the owner reported successful Next shutter, portrait Gallery, flash and phone-side timer acceptance. See [Remote Shooting](REMOTE_SHOOTING.md). |
| 04-shortcuts | Assign one different synthetic frame to each of buttons 1, 2, 3 in separate captures; record physical button outcome and repeat readback if official app offers it |
| 06-direct-print | Official-app capture analyzed and owner confirmed one successful physical print (5 to 4 sheets), then one successful physical Next print. See [Direct Printing](DIRECT_PRINT.md) for evidence and scope. One print only; never retry uncertain commit |
| 07-printed-photo | Transfer one known previously printed synthetic photo via official app; include enumeration, selection/receive/termination, exported file dimensions/hash |
| 08-sound | Record harmless test phrase on one synthetic photo; capture audio retrieval/download and photo association; export original container and hash, do not exhaust download attempts |
| 09-Linux | Local BlueZ SDP and one Next status read, `sudo btmon -w 08-linux.btsnoop` on the adapter actually communicating |

On Nobara use Wireshark or export payloads (keep only camera traffic, inspect addresses in Wireshark before exporting):

```bash
tshark -r BTSNOOP.log -Y 'btspp.data' -T fields \
  -E header=y -E separator=/t \
  -e frame.number -e frame.time_relative -e btspp.data -e _ws.col.info > TEST-spp.tsv
```

For BLE also inspect `btatt` and the service/characteristic UUIDs; for pairing inspect `btsdp` and RFCOMM negotiation. The export must include both directions and complete chunks. Review privately; remove the serial response, keys and unrelated data, and use only synthetic photos/audio if packet payloads contain media. The filtered excerpt and a short action manifest are usually sufficient. Retain original captures privately for re-extraction. Disable HCI snoop afterward and revoke USB debug authorization as desired.

Only after separately confirming each operation can its app integration advance beyond the current evidence gates.
