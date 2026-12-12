# Instax LiPlay Next

An independent React Native + Expo app for Android, with React Native Web and Electron desktop interfaces for Windows and Linux.

> **Prototype status:** Android includes Bluetooth pairing and RFCOMM connection scaffolding, but the LiPlay printing and physical-shortcut protocols have not been verified. Hardware printing is intentionally disabled.

## Installation and development

Use Node.js 22 and npm. Android development requires an Android toolchain and a custom development build containing the native Bluetooth Classic module; **Expo Go does not provide that third-party module.**

```bash
npm install
npm run android
npm run web
npm run desktop
```

The desktop command starts the Expo web server and opens an Electron window. A native Windows/Linux RFCOMM bridge is not implemented.

## Smart Print Engine

An **independent experimental** filter engine uses the names of eleven classic Snapseed 2.22 Looks as references.

- **Portrait:** brightness-based recommendation to help balance excessively bright skies and backgrounds.
- **Instax Rich Mode:** an Accentuate-inspired experimental look intended to produce more vivid, natural-looking colors in balanced photos.
- **Other Filters:** Smooth, Pop, Faded Glow, Morning, Bright, Fine Art, Push, Structure, and Silhouette.
- **Editing:** 0–100% intensity, original-image comparison, undo/reset, adaptive recommendations, and a warning when Portrait and Rich are combined.
- **Rendering:** shared TypeScript processing engine, Canvas on web/Electron, and Expo ImageManipulator, FileSystem, and UPNG on Android.

**Important:** The original Snapseed preset UUIDs and numeric fields have not been reliably mapped to particular Look names. Our algorithms are independently estimated, **not verified reproductions of proprietary Snapseed code**. The Android image pipeline still needs physical-device testing, including performance, EXIF orientation, codec compatibility, and sharing. Actual Instax film color calibration is also pending.

See [Snapseed research](docs/SNAPSEED_RESEARCH.md) for evidence and open questions.

## Current features

- Rounded light/dark interface with neon-yellow accents.
- 600 × 800 pixel print-composition canvas.
- Photo selection from the gallery or system Files picker, including compatible PNG/WebP stickers.
- Frame editing with captions, borders, colors, and sticker placement/size.
- Multiple locally saved camera profiles; Android paired-device discovery and user-initiated RFCOMM connections.
- Three locally saved frame/filter shortcut assignments.
- Web PNG export and Android PNG system sharing.
- **No unverified print or shortcut-upload commands are sent to the camera.**

## Bluetooth protocol research

Static inspection of the original `com.fujifilm.instaxminiLiPlay` 5.9.0 (70) APK revealed `com/fujifilm/bluetooth/BtcConnectionService`, `BluetoothSocket`, `createRfcommSocketToServiceRecord`, `createInsecureRfcommSocketToServiceRecord`, and standard SPP UUID `00001101-0000-1000-8000-00805F9B34FB`. Three DEX files also referenced `InstaxBo19Service` and three custom-frame usage counters. These findings suggest RFCOMM use; **they do not establish the camera command format**.

The [official Fujifilm Mini LiPlay FAQ](https://www.instax.com/mini_liplay/en/support/faq/) states that only **one phone** can connect to a camera at a time. Saving multiple camera profiles does not allow simultaneous multi-phone connections.

600 × 800 is the editing canvas size, **not a verified Bluetooth print payload**. See [Protocol research](docs/PROTOCOL.md).

## Stickers and privacy

The app imports user-selected, shared, or exported PNG/JPG/WebP files. It does **not** access private Samsung, WhatsApp, or Telegram sticker databases. Direct Android `ACTION_SEND` support requires an additional native intent integration. Do not publish HCI logs containing private photographs or pairing information.

## Quality checks

```bash
npm run typecheck
npm run test:engine
```

Passing these tests does not establish real-camera compatibility or physical-film accuracy.

## Disclaimer

This project is not affiliated with or endorsed by Fujifilm, Snapseed, or Google.

## Feedback and bug reports

Open **Settings → Feedback & Bug Reports** to prepare a report, then review and submit it on [GitHub Issues](https://github.com/OzkanBirak/instax-LiPlay-next/issues). A GitHub account is required; reports are public. Optional app/platform details are included only when selected. No automatic diagnostic uploads occur.

## Community protocol research

An offline TypeScript packet codec, stream parser, opcode catalogue and status decoder reference [InstaxBLE](https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303) (MIT; see [third-party notices](THIRD_PARTY_NOTICES.md)). LiPlay hardware writes remain blocked. Run `npm run test:protocol` for synthetic protocol tests. **Settings → About → Camera Specifications** includes separately labelled community Sunplus SPCA hardware research and protocol references; exact SoC and physical-device protocol remain unverified.
