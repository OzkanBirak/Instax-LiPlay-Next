# Community repository review — 2026-12-16

Scope: the user's twelve GitHub links, compared to current project docs, original supplied FPUPDATE(1).DAT, and the original supplied official Android APK. This is a research and documentation update, not a hardware implementation. No firmware/APK binaries, resources, decompiled code, exploits, private data, or upstream source are added. No hardware commands are enabled.

## Source triage

| # | Source | Assessment and decision |
|---|---|---|
| 1 | [filmplace, pinned SQL](https://github.com/kkuzmicc/filmplace/blob/1ea3009e6e1d3a92da301fa165287e676f84a090/postgresql/init.sql) | Product catalog seed and schema: camera/film separation, brand, format, camera type and compatible film. It classifies LiPlay as hybrid using Instax Mini film. Optional inspiration for catalog expansion; no camera protocol or verified specs. |
| 2 | [rensa, pinned model list](https://github.com/SyafaHadyan/rensa/blob/553ecec044b9fd406351b6a669db7a83f45b92ad/apps/web/src/frontend/features/upload/configs/cameraModelDatas.tsx#L132) | Fujifilm model name list includes LiPlay, Mini Evo and Wide Evo. Potential metadata normalization example; no EXIF sample or connection implementation. |
| 3 | [Nira6, pinned listing](https://github.com/nagasivanathan-hue/Nira6/blob/bc49d342488d648e1ba4fa3f4931f6f44dca5282/src/lib/amazonData.ts#L3492) | Affiliate entries with product names, images, prices, ratings and URLs; linked vicinity includes Mini Evo. No camera internals. Do not import retailer artwork, affiliate URLs or stale prices. |
| 4 | [vergleich-omp, pinned SQL](https://github.com/Saschax99/vergleich-omp/blob/ecdfdfd8dc54fcda7442aea68dc3972c3ce894a4/python/sql/sofortbildkamera.sql#L5) | Historical retailer LiPlay description mentions sound QR, film compatibility, charging and microSD. Official specifications remain the authority; no command-level information. |
| 5 | [spca-fun issue #2](https://github.com/mheistermann/spca-fun/issues/2) | Important firmware research. Issue lists LiPlay and official FPUPDATE.DAT, not a specific confirmed LiPlay SoC. Underlying SUNP file parser provides new structural corroboration (below). |
| 6 | [InstaxBLE issue #2](https://github.com/javl/InstaxBLE/issues/2) | Important community print evidence, already integrated as offline reference. Do not change transport constants based on unrelated Link models or assume 2022–23 behavior applies to 3.09. |
| 7 | [TapTrap, pinned manifest analysis](https://github.com/beerphilipp/taptrap/blob/72f259eb5b096633eeb98bad9486eaafb6d3a907/vulnerable_app_detection/results/2025-05-20/output/com.fujifilm.instaxminiLiPlay.json) | Useful corroboration of declared Android link and share entry points; not camera/QR protocol evidence. Defensive review only; no exploitation or impersonation. |
| 8 | [Insta Rental Platform](https://github.com/Chinaduanyun/Insta_Rental_Platform) | Repository description and top-level files indicate frontend rental/customer/vendor prototype with local persistence. Out of scope for camera control. No code imported. |
| 9 | [INF554-projet](https://github.com/jyyang5/INF554-projet) | README describes web link prediction (French web graph dataset), not camera connectivity. Out of scope. |
| 10 | [AfterFrame](https://github.com/YIWANG3/AfterFrame) | MIT photo workspace; strong design/architecture reference for local media catalog, editing, reusable templates and LUTs, not a LiPlay protocol implementation. No code/assets imported. |
| 11 | [SwiftMTP proposed LiPlay profile, pinned](https://github.com/EffortlessMetrics/SwiftMTP-dev/blob/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05/Docs/SwiftMTP.docc/Devices/fujifilm-instax-mini-liplay-0359.md) | Already documented proposed device ID 04cb:0359 and still-image interface. No hardware trace/provenance provided. |
| 12 | [SwiftMTP-dev](https://github.com/EffortlessMetrics/SwiftMTP-dev) | Swift native MTP stack for Apple platforms, AGPL-3.0; useful test/quirk/index/recovery architecture, not a direct Nobara/Android dependency. No code imported. |

## 1. SUNP firmware container — new direct evidence

Source methodology: [spca-fun SUNP parser](https://github.com/mheistermann/spca-fun/blob/c1f2727499ad661d9b0d8879f37fe5e4b1561b4d/firmware-analysis/tools/sunp.py), [binary template](https://github.com/mheistermann/spca-fun/blob/c1f2727499ad661d9b0d8879f37fe5e4b1561b4d/firmware-analysis/tools/sunp.bt), [ELF conversion reference](https://github.com/mheistermann/spca-fun/blob/c1f2727499ad661d9b0d8879f37fe5e4b1561b4d/firmware-analysis/tools/sunp_to_elf.py). Upstream targets EKEN H9/SPCA6350, not confirmed LiPlay hardware. Repository license file is AGPL-3.0 (the Python parser header separately says GPL3); no source copied, only file-format hypotheses checked independently using Python struct and bounds checks.

Actual supplied FPUPDATE(1).DAT, 58,412,324 bytes, SHA-256 8301ef6d4039f78da1195ad2ae31f64e3a798a432fad3f6905b313bdcb7a8ca2, matches prior recorded identity. The initial 16 bytes consist of SUNP BURN FILE followed by two NUL bytes.

| LE32 file offset | Verified value | Interpretation |
|---|---|---|
| 0x10 | 0x037B4820 (58,411,040) | Declared extent; 1,284 trailing bytes remain uninterpreted |
| 0x14 | 0x000B1A00 | Pointer to matching HDR 1 signature |
| 0x18 | 0x000B2A00 | Pointer to matching HDR 2 signature |
| 0x1C | 0x032B2B20 | Candidate code start per community layout |
| 0x20 | 0 | Zero field; purpose unknown |
| 0x24 | 0x037B1D20 | Pointer to matching HDR 3 signature |
| 0x28 | 0 | Additional zero word; purpose unknown |

HDR 1 contains the expected nine 16-byte records; several nonzero words are present, but meanings remain unknown. HDR 2 declares two 128-byte records. The reference parser proposes an XOR transform for its older samples; in the supplied firmware raw records are mostly printable and the transformed records are mostly not. Do not assume that transform applies. HDR 3 declares 98 records at offset +16. Starting 32 bytes after HDR 3 and stepping 112 bytes per record yields 98 distinct nonempty NUL-terminated names; exactly 32 + 98*112 bytes (11,008) brings the table to the declared extent. File suffixes include BIN, DAT, JPG, LST and RGB. This is a firmware filename table (upstream interprets it as backup file names), not the user's DCIM or camera media database. Only aggregate details are published.

Candidate code span: [0x032B2B20, 0x037B1D20) = 5,239,296 bytes. Its beginning is consistent with a possible little-endian MIPS instruction stream; no actual disassembly or architecture/load-address verification was done. The upstream ELF script assumes a MIPS little-endian load and entry at 0x80000000 for another camera. Do NOT treat that address as a LiPlay fact. No checksum/signature validation, complete section map, decoding of the trailing 1,284 bytes, or handler cross-references established.

Next: independently extend the offline inspector with bounded header/table validation, tests for malformed fields, and candidate section boundaries; only then use local disassembly to test mapping hypotheses. Never flash/modify the camera or publish extracted firmware. This directly improves groundwork for interpreting known firmware handler strings, not proof of their opcode mapping.

## 2. Printing — already known and additional caveats

[Reported LiPlay success](https://github.com/javl/InstaxBLE/issues/2#issuecomment-1358929135) with iOS GATT, complete JPEG at 600 x 800, 1,808 bytes of image payload per 1,819-byte packet, split into writes up to 182 bytes. The reporter waits for an acknowledgement before sending the next whole protocol packet; see [corruption/timing discussion](https://github.com/javl/InstaxBLE/issues/2#issuecomment-1478157962) and [maintainer success](https://github.com/javl/InstaxBLE/issues/2#issuecomment-1482625920). Separate link/printer models, BLE transport fragments and protocol chunks. A 900-byte Mini Link reference packet is not a LiPlay default, nor is 182 a universal ATT capacity. No reliable universal JPEG cap, final padding rule, current-pairing handshake, failure codes or cancel semantics established by this issue. See PROTOCOL.md, HARDWARE_VALIDATION.md and FIRMWARE_3_09_RESEARCH.md. These are community reports (2022–23), not our 3.09 test.

## 3. Android intents and Sound Archive — new corroboration

TapTrap's dataset reports target SDK 34, package com.fujifilm.instaxminiLiPlay, two explicitly exported activity entries in its activity list. Independently read the binary AndroidManifest.xml of the user's supplied official 5.9.0 (70) APK, with no activity execution: minSdk 21, targetSdk 33, compile SDK 33. This is not established to be the same APK as TapTrap. Both declare:
- SplashActivity with HTTPS VIEW/BROWSABLE handling for instaxminiliplay.page.link, instaxminiliplaychina.page.link and instax.com.
- MainActivity with ACTION_SEND for image/*.

These are declared supported entry points, not URL path schemas, server API endpoints, app-link verification status or proof of arbitrary QR acceptance. The snapshot is static analysis; no vulnerability exploitation or test against the official app is performed. The separate firmware question about URL/token/upload-complete remains unresolved.

For our app: keep existing explicit image-share review flow; consider a user-initiated QR scan/import into our archive's exact-URL lookup and new QR URLs on an owner-controlled HTTPS domain (not a Fujifilm hostname). Limit external entry points, validate untrusted input, avoid automatic printing/uploads, and require affirmative consent. No DNS poisoning, certificate interception, domain impersonation or old printed QR redirection. No deep-link routing changes made here.

## 4. AfterFrame — useful product architecture

Reviewed [README](https://github.com/YIWANG3/AfterFrame/blob/05179755a8dab79905983e02ddd7f3a55591844a/README.md) and candidate modules:
- [Audio metadata](https://github.com/YIWANG3/AfterFrame/blob/05179755a8dab79905983e02ddd7f3a55591844a/services/sidecar/src/media_workspace/audio.py), [camera name normalization](https://github.com/YIWANG3/AfterFrame/blob/05179755a8dab79905983e02ddd7f3a55591844a/services/sidecar/src/media_workspace/camera_names.py).
- [User frame layer templates](https://github.com/YIWANG3/AfterFrame/blob/05179755a8dab79905983e02ddd7f3a55591844a/apps/desktop/src/components/editor/frameUserTemplates.js); [frame render tests](https://github.com/YIWANG3/AfterFrame/blob/05179755a8dab79905983e02ddd7f3a55591844a/apps/desktop/src/components/editor/render/frameRender.test.js).
- [LUT kernel](https://github.com/YIWANG3/AfterFrame/blob/05179755a8dab79905983e02ddd7f3a55591844a/apps/desktop/features/lut/renderer/lut/lutKernel.js) and neighboring worker/test modules: tetrahedral interpolation and strength mixing.

Recommended independently designed features: local folder/SD-card import, original-file hashes, manual confirmation of tentative JPG/WAV associations, EXIF time and original-file relinking, thumbnail/waveform views and playback, collection filters and favorites, user-loaded .cube LUTs with strength controls, reusable resolution-independent frame templates and batch export of selected 600 x 800 photos. Do not substitute filename similarity for a proven DBIndex relation. Keep QR overlays protected from LUT changes and preserve original files. Existing local Sound Archive, Looks, frames, EXIF and editor already cover part of the workflow. Avoid copying AfterFrame's UI, logos, example assets, whole backend, or assuming Mac-only features work on Android/Nobara. MIT repository metadata is not a blanket license for third-party bundled assets; assess files before integrating. No code adopted.

## 5. USB — proposed profile, not a device measurement

SwiftMTP's pinned record describes VID 0x04cb, PID 0x0359, class/subclass/protocol 06/01/01, proposed chunk 4.2 MB (exact byte count unspecified), handshake 8 s, I/O 30 s, stabilization 200 ms, no 64-bit partial retrieval or partial sending, no preference for object property list and disabled write resume. The record labels status Proposed, author/date/original commit unknown, and lists no evidence artifacts. [Pinned project README](https://github.com/EffortlessMetrics/SwiftMTP-dev/blob/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05/README.md) explicitly distinguishes research-based quirks from real-device tests and identifies only one unrelated device as having real file transfers; not a LiPlay success report.

[Official Fujifilm specifications](https://www.instax.com/mini_liplay/en/spec/) identify both Micro-B and Type-C as charging-only. [Official manual](https://www.instax.com/mini_liplay/assets/pdf/manual_naen_202406.pdf) explicitly excludes data transfer by USB. Search did not locate independent corroboration of the proposed product ID. Retain unknown/not supported in app. Nobara owner test: compare lsusb and lsusb -t before/after a known data cable with camera normally powered; only if naturally enumerated with relevant ID inspect descriptors (lsusb -v -d 04cb:0359). Preserve outputs privately after reviewing identifiers. No forced modes, writes, invasive probing, or cable/firmware modification. If no enumeration, use SD card reader.

## Engineering priority

1. Extend read-only firmware header inspector using directly observed offsets and fixture tests; continue offline handler mapping.
2. Capture official pairing/reconnect and read-only status on own firmware 3.09; record revision and actual transport.
3. Complete print/cancel capture and validate flow control before enabling any camera writes.
4. Determine if USB normally enumerates on Nobara; SD-card import remains primary offline route.
5. Add local archive quality improvements from AfterFrame ideas and explicit scanned legacy URL lookup when desired.
6. Continue remote, sound/DBIndex, native QR and custom-frame captures; none are newly live verified by this review.

No changes to executable code, capability flags, camera commands, dependencies, or UI in this documentation commit. No physical camera access. Sources #1–4, 8 and 9 were triaged at linked files/README/repository metadata level; not exhaustive audits of every file. Third-party source licensing is respected by documenting research independently.