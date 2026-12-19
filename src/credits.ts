/** Shared acknowledgement catalogue. README entries are checked against this file. */
export type Credit = { name: string; detail: string; url?: string };
export type CreditGroup = { title: string; entries: Credit[] };
export const CREDIT_GROUPS: CreditGroup[] = [
  {
    "title": "Open-source code and protocol research",
    "entries": [
      {
        "name": "instax-print - splch",
        "url": "https://github.com/splch/instax-print",
        "detail": "Thank you to splch for demonstrating browser-based LiPlay BLE printing and adaptive JPEG preparation. Protocol research reference only; no application code copied."
      },
      {
        "name": "instax-print pinned research revision",
        "url": "https://github.com/splch/instax-print/tree/b0d8fa9d645b70160d6d55860d0f71259792aae8",
        "detail": "b0d8fa9d645b70160d6d55860d0f71259792aae8 - GATT endpoint, transfer sequence, retries and encoder research; no root license identified."
      },
      {
        "name": "hermanneduard - LiPlay GATT captures",
        "url": "https://github.com/javl/InstaxBLE/issues/2#issuecomment-1358929135",
        "detail": "Independent community report of working 1808-byte LiPlay image chunks and 182-byte BLE writes."
      },
      {
        "name": "jSquash JPEG",
        "url": "https://github.com/jamsinclair/jSquash",
        "detail": "Apache-2.0 MozJPEG encoder reference bundled by instax-print; not bundled or used in this app."
      },
      {
        "name": "MDN Web Bluetooth",
        "url": "https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API",
        "detail": "Secure-context GATT service discovery and explicit browser device selection."
      },
      {
        "name": "Android Bluetooth debugging",
        "url": "https://source.android.com/docs/core/connect/bluetooth/verifying_debugging",
        "detail": "HCI snoop capture and bugreport extraction guidance."
      },
      {
        "name": "Android bug reports",
        "url": "https://developer.android.com/studio/debug/bug-report",
        "detail": "ADB bugreport capture for user-owned test devices."
      },
      {
        "name": "Fujifilm LiPlay how to use",
        "url": "https://www.instax.com/mini_liplay/en/support/howtouse/",
        "detail": "Official Sound Print recording and download workflow."
      },
      {
        "name": "SwiftMTP - EffortlessMetrics",
        "detail": "Swift-native MTP implementation for macOS; research reference only, not included as source code or a USB dependency. Repository is AGPL-3.0 licensed.",
        "url": "https://github.com/EffortlessMetrics/SwiftMTP-dev"
      },
      {
        "name": "SwiftMTP pinned revision",
        "detail": "eb4480c901d9bd463b1f5d62bb4284cdc2c88e05 - pinned upstream revision used to inspect the proposed device record.",
        "url": "https://github.com/EffortlessMetrics/SwiftMTP-dev/tree/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05"
      },
      {
        "name": "SwiftMTP LiPlay 0359 device profile",
        "detail": "Proposed VID 04CB / PID 0359 and USB/MTP configuration. No LiPlay hardware verification established.",
        "url": "https://github.com/EffortlessMetrics/SwiftMTP-dev/blob/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05/Docs/SwiftMTP.docc/Devices/fujifilm-instax-mini-liplay-0359.md"
      },
      {
        "name": "SwiftMTP AGPL-3.0 license",
        "detail": "Upstream licensing reference. No SwiftMTP code copied or linked into this project.",
        "url": "https://github.com/EffortlessMetrics/SwiftMTP-dev/blob/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05/LICENSE"
      },
      {
        "name": "InstaxBLE - Jasper van Loenen (javl)",
        "detail": "MIT-licensed upstream protocol reference; framing and status decoding adapted into TypeScript. Not a verified LiPlay hardware implementation.",
        "url": "https://github.com/javl/InstaxBLE"
      },
      {
        "name": "Pinned InstaxBLE revision",
        "detail": "804dca8cfaba5db48bc5f961aab106006e600303",
        "url": "https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303"
      },
      {
        "name": "InstaxBLE MIT license",
        "detail": "Copyright (c) 2023 Jasper van Loenen. Full original notice retained in this project's THIRD_PARTY_NOTICES.md.",
        "url": "https://github.com/javl/InstaxBLE/blob/804dca8cfaba5db48bc5f961aab106006e600303/LICENSE.md"
      },
      {
        "name": "InstaxBLE source: InstaxBLE.py",
        "detail": "Packet framing, checksums, GATT and status parsing reference.",
        "url": "https://github.com/javl/InstaxBLE/blob/804dca8cfaba5db48bc5f961aab106006e600303/InstaxBLE.py"
      },
      {
        "name": "InstaxBLE source: Types.py",
        "detail": "Reference opcodes and model settings; not confirmed LiPlay command support.",
        "url": "https://github.com/javl/InstaxBLE/blob/804dca8cfaba5db48bc5f961aab106006e600303/Types.py"
      },
      {
        "name": "InstaxBLE documentation",
        "detail": "Upstream compatibility, implementation notes and acknowledgements.",
        "url": "https://github.com/javl/InstaxBLE/blob/804dca8cfaba5db48bc5f961aab106006e600303/readme.md"
      },
      {
        "name": "InstaxBLE issue #4",
        "detail": "Bluetooth capture discussion linked by upstream.",
        "url": "https://github.com/javl/InstaxBLE/issues/4"
      },
      {
        "name": "InstaxBLE issue #18",
        "detail": "Community model-compatibility discussion referenced in protocol notes.",
        "url": "https://github.com/javl/InstaxBLE/issues/18"
      },
      {
        "name": "InstaxBLE issue #21",
        "detail": "Community model-compatibility discussion referenced in protocol notes.",
        "url": "https://github.com/javl/InstaxBLE/issues/21"
      },
      {
        "name": "instax_api - jpwsutton",
        "detail": "Earlier Instax research credited by InstaxBLE; indirect reference, not bundled.",
        "url": "https://github.com/jpwsutton/instax_api"
      },
      {
        "name": "instax_api issue #21",
        "detail": "Community protocol research cited by InstaxBLE, including contributions from hermanneduard and others.",
        "url": "https://github.com/jpwsutton/instax_api/issues/21"
      },
      {
        "name": "simplepyble",
        "detail": "Python BLE dependency used by InstaxBLE; credited indirectly, not installed by this app.",
        "url": "https://pypi.org/project/simplepyble/"
      }
    ]
  },
  {
    "title": "Official Fujifilm resources",
    "entries": [
      {
        "name": "Fujifilm LiPlay Remote Shooting guide",
        "detail": "Official feature reference for remote shooting, flash and self-timer. Protocol research independently derived from the user-supplied Android APK 5.9.0 (70).",
        "url": "https://www.instax.com/mini_liplay/en/support/howtouse/"
      },
      {
        "name": "Official instax mini LiPlay user manuals",
        "detail": "Manufacturer operation and photography reference for the English startup tips.",
        "url": "https://www.instax.com/mini_liplay/en/support/manuals/"
      },
      {
        "name": "Fujifilm US instax mini film catalogue",
        "detail": "User-supplied HTML snapshot dated 12 December 2026 and PDF dated 13 December 2026, pages 1-3. All 23 Mini entries and product-specific packaging crops verified. Live image URLs and detail pages are referenced; optional user-installed artwork is not redistributed by the repository.",
        "url": "https://www.fujifilm.com/us/en/consumer/instax/film"
      },
      {
        "name": "instax mini LiPlay - product website",
        "detail": "Manufacturer product reference.",
        "url": "https://instax.com/mini_liplay/en/"
      },
      {
        "name": "Product specifications",
        "detail": "Official hardware and print specification source, also supplied as a PDF.",
        "url": "https://www.instax.com/mini_liplay/en/spec/"
      },
      {
        "name": "Official support FAQ",
        "detail": "Pairing limits, frame features and support reference.",
        "url": "https://www.instax.com/mini_liplay/en/support/faq/"
      },
      {
        "name": "FPUPDATE.DAT",
        "detail": "Manufacturer firmware file linked by spca-fun; reference only, not downloaded or flashed by the app.",
        "url": "https://instax.com/mini_liplay/en/data/FPUPDATE.DAT"
      }
    ]
  },
  {
    "title": "Community hardware research",
    "entries": [
      {
        "name": "spca-fun - mheistermann",
        "detail": "Independent Sunplus SPCA research; reference only.",
        "url": "https://github.com/mheistermann/spca-fun"
      },
      {
        "name": "spca-fun issue #2",
        "detail": "Community-reported LiPlay association with Sunplus SPCA; exact SoC remains unknown.",
        "url": "https://github.com/mheistermann/spca-fun/issues/2"
      },
      {
        "name": "iCatch-V50-Playground - Linouth",
        "detail": "Related research linked in spca-fun issue #2; indirect reference only.",
        "url": "https://github.com/Linouth/iCatch-V50-Playground"
      },
      {
        "name": "GoPrawn - iCatch firmware discussion",
        "detail": "Related community research linked in spca-fun issue #2; not integrated.",
        "url": "https://www.goprawn.com/forum/sunplus-cams/10333-icatch-sunplus-firmware-hacks"
      },
      {
        "name": "GoPrawn - Sunplus forum",
        "detail": "Additional community reference linked in spca-fun issue #2.",
        "url": "https://www.goprawn.com/forum/sunplus-cams"
      }
    ]
  },
  {
    "title": "Image processing references",
    "entries": [
      {
        "name": "Google Snapseed - Tune Image",
        "detail": "Editing concepts used as reference; no proprietary implementation copied.",
        "url": "https://support.google.com/snapseed/answer/6157802"
      },
      {
        "name": "Google Snapseed - Details / Structure",
        "detail": "Detail and structure terminology reference.",
        "url": "https://support.google.com/snapseed/answer/6157856?hl=en"
      },
      {
        "name": "Google Snapseed - Automatic",
        "detail": "Automatic enhancement reference.",
        "url": "https://support.google.com/snapseed/answer/3110878?hl=en"
      },
      {
        "name": "Photogpedia - Snapseed Looks overview",
        "detail": "Reference for classic Look names and appearance; our filters are independent estimates.",
        "url": "https://photogpedia.com/how-to-use-snapseed-editing-photos-made-easy/"
      }
    ]
  },
  {
    "title": "User-supplied research and design materials",
    "entries": [
      {
        "name": "Travel APP - Al Razi Siam",
        "detail": "User-selected onboarding inspiration; original community template identified, editable source and preview not retrieved. No template artwork copied.",
        "url": "https://share.google/azkURwuQViOGIe5Ik"
      },
      {
        "name": "Official instax mini LiPlay Android APK 5.9.0 (70)",
        "detail": "User-provided binary inspected for Bluetooth-related strings; not redistributed."
      },
      {
        "name": "Snapseed Android APK 2.22.0.633363672",
        "detail": "User-provided reference for preset inventory; proprietary binaries and LUTs are not redistributed."
      },
      {
        "name": "Snapseed 4.2.5.1041434154 APKM (APKMirror)",
        "detail": "User-provided archive used for preliminary native library inspection; the base APK could not be fully read. Exact original download URL was not recorded."
      },
      {
        "name": "FUJIFILM product specifications PDF",
        "detail": "User-provided copy of official product specifications, dated 12 December 2026.",
        "url": "https://www.instax.com/mini_liplay/en/spec/"
      },
      {
        "name": "Original UI design references",
        "detail": "User-provided reference images; original creator and source URL were not supplied. Lufga was requested as a design reference, but the font is not bundled."
      },
      {
        "name": "Misty White camera photograph",
        "detail": "User-provided visual reference. Background integration was prepared separately but this image is not currently bundled in the repository. Original photographer and license not supplied."
      }
    ]
  },
  {
    "title": "Project resources",
    "entries": [
      {
        "name": "Instax LiPlay Next repository",
        "detail": "Project source code and development history.",
        "url": "https://github.com/OzkanBirak/instax-LiPlay-next"
      },
      {
        "name": "Feedback & bug reports",
        "detail": "Public issue tracker; reports are submitted by users.",
        "url": "https://github.com/OzkanBirak/instax-LiPlay-next/issues"
      },
      {
        "name": "Bluetooth protocol research",
        "detail": "Evidence, known limitations and validation plan.",
        "url": "https://github.com/OzkanBirak/instax-LiPlay-next/blob/main/docs/PROTOCOL.md"
      },
      {
        "name": "Snapseed research",
        "detail": "Preset provenance and independent image-engine implementation.",
        "url": "https://github.com/OzkanBirak/instax-LiPlay-next/blob/main/docs/SNAPSEED_RESEARCH.md"
      },
      {
        "name": "Third-party notices",
        "detail": "Retained upstream copyright and MIT license.",
        "url": "https://github.com/OzkanBirak/instax-LiPlay-next/blob/main/THIRD_PARTY_NOTICES.md"
      }
    ]
  },
  {
    "title": "Runtime dependencies",
    "entries": [
      {
        "name": "@expo-google-fonts/google-sans-flex",
        "detail": "0.4.9 - MIT package; Google Sans Flex font under SIL Open Font License 1.1. Bundled offline typography.",
        "url": "https://www.npmjs.com/package/@expo-google-fonts/google-sans-flex"
      },
      {
        "name": "@expo/metro-runtime",
        "url": "https://www.npmjs.com/package/@expo/metro-runtime",
        "detail": "58.0.19 - See upstream package metadata and license."
      },
      {
        "name": "@expo/vector-icons",
        "detail": "15.1.1 - See upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/@expo/vector-icons"
      },
      {
        "name": "@noble/hashes",
        "detail": "2.5.1 - npm package; upstream license and package metadata.",
        "url": "https://www.npmjs.com/package/@noble/hashes"
      },
      {
        "name": "@react-native-async-storage/async-storage",
        "detail": "2.2.0 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/@react-native-async-storage/async-storage"
      },
      {
        "name": "@react-native-community/slider",
        "url": "https://www.npmjs.com/package/@react-native-community/slider",
        "detail": "5.2.1 - See upstream package metadata and license."
      },
      {
        "name": "exifreader",
        "detail": "4.58.0 - MPL-2.0; reads original photo metadata locally.",
        "url": "https://www.npmjs.com/package/exifreader"
      },
      {
        "name": "expo",
        "detail": "58.1.4 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo"
      },
      {
        "name": "expo-asset",
        "detail": "58.0.21 - MIT - Native asset loading.",
        "url": "https://www.npmjs.com/package/expo-asset"
      },
      {
        "name": "expo-audio",
        "detail": "58.0.12 - MIT - Gallery audio playback.",
        "url": "https://www.npmjs.com/package/expo-audio"
      },
      {
        "name": "expo-constants",
        "url": "https://www.npmjs.com/package/expo-constants",
        "detail": "58.0.16 - npm package; upstream license and package metadata."
      },
      {
        "name": "expo-document-picker",
        "detail": "58.0.5 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo-document-picker"
      },
      {
        "name": "expo-file-system",
        "detail": "58.0.18 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo-file-system"
      },
      {
        "name": "expo-font",
        "detail": "58.0.12 - See upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo-font"
      },
      {
        "name": "expo-haptics",
        "detail": "58.0.8 - MIT - Gallery selection feedback.",
        "url": "https://www.npmjs.com/package/expo-haptics"
      },
      {
        "name": "expo-image",
        "detail": "58.0.19 - MIT - Gallery thumbnail loading and caching.",
        "url": "https://www.npmjs.com/package/expo-image"
      },
      {
        "name": "expo-image-manipulator",
        "detail": "58.0.16 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo-image-manipulator"
      },
      {
        "name": "expo-image-picker",
        "detail": "58.0.10 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo-image-picker"
      },
      {
        "name": "expo-keep-awake",
        "detail": "58.0.4 - MIT - keeps the screen awake during the printed-photo receive trial.",
        "url": "https://www.npmjs.com/package/expo-keep-awake"
      },
      {
        "name": "expo-linking",
        "url": "https://www.npmjs.com/package/expo-linking",
        "detail": "58.0.17 - npm package; upstream license and package metadata."
      },
      {
        "name": "expo-location",
        "detail": "58.0.24 - MIT; foreground photo geotag permission.",
        "url": "https://www.npmjs.com/package/expo-location"
      },
      {
        "name": "expo-media-library",
        "detail": "58.0.15 - See upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo-media-library"
      },
      {
        "name": "expo-share-intent",
        "url": "https://www.npmjs.com/package/expo-share-intent",
        "detail": "9.0.0 - npm package; upstream license and package metadata."
      },
      {
        "name": "expo-sharing",
        "detail": "58.0.24 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo-sharing"
      },
      {
        "name": "expo-system-ui",
        "detail": "58.0.7 - See upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/expo-system-ui"
      },
      {
        "name": "fflate",
        "detail": "0.8.4 - npm package; upstream license and package metadata.",
        "url": "https://www.npmjs.com/package/fflate"
      },
      {
        "name": "jsqr",
        "detail": "1.4.0 - npm package; upstream license and package metadata.",
        "url": "https://www.npmjs.com/package/jsqr"
      },
      {
        "name": "qrcode",
        "detail": "1.5.4 - npm package; upstream license and package metadata.",
        "url": "https://www.npmjs.com/package/qrcode"
      },
      {
        "name": "react",
        "detail": "19.3.0 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/react"
      },
      {
        "name": "react-dom",
        "detail": "19.3.0 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/react-dom"
      },
      {
        "name": "react-native",
        "detail": "0.88.2 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/react-native"
      },
      {
        "name": "react-native-safe-area-context",
        "url": "https://www.npmjs.com/package/react-native-safe-area-context",
        "detail": "5.11.1 - See upstream package metadata and license."
      },
      {
        "name": "react-native-svg",
        "url": "https://www.npmjs.com/package/react-native-svg",
        "detail": "15.16.0 - See upstream package metadata and license."
      },
      {
        "name": "react-native-view-shot",
        "detail": "6.1.1 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/react-native-view-shot"
      },
      {
        "name": "react-native-web",
        "detail": "0.21.4 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/react-native-web"
      },
      {
        "name": "upng-js",
        "detail": "2.1.0 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/upng-js"
      }
    ]
  },
  {
    "title": "Development and testing dependencies",
    "entries": [
      {
        "name": "@eslint/js",
        "url": "https://www.npmjs.com/package/@eslint/js",
        "detail": "10.0.1 - See upstream package metadata and license."
      },
      {
        "name": "@types/qrcode",
        "detail": "1.5.6 - npm type declarations.",
        "url": "https://www.npmjs.com/package/@types/qrcode"
      },
      {
        "name": "@types/react",
        "detail": "19.3.4 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/@types/react"
      },
      {
        "name": "@types/upng-js",
        "detail": "2.1.5 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/@types/upng-js"
      },
      {
        "name": "concurrently",
        "detail": "10.1.0 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/concurrently"
      },
      {
        "name": "electron",
        "detail": "45.8.2 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/electron"
      },
      {
        "name": "eslint",
        "url": "https://www.npmjs.com/package/eslint",
        "detail": "10.17.0 - See upstream package metadata and license."
      },
      {
        "name": "eslint-plugin-react-hooks",
        "url": "https://www.npmjs.com/package/eslint-plugin-react-hooks",
        "detail": "7.1.1 - See upstream package metadata and license."
      },
      {
        "name": "playwright",
        "url": "https://playwright.dev/",
        "detail": "1.66.1 - browser-based responsive layout and PNG export smoke tests."
      },
      {
        "name": "prettier",
        "url": "https://www.npmjs.com/package/prettier",
        "detail": "3.10.3 - See upstream package metadata and license."
      },
      {
        "name": "typescript",
        "detail": "6.0.3 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/typescript"
      },
      {
        "name": "typescript-eslint",
        "url": "https://www.npmjs.com/package/typescript-eslint",
        "detail": "8.76.0 - See upstream package metadata and license."
      },
      {
        "name": "wait-on",
        "detail": "9.5.1 - npm package; see upstream package metadata and license.",
        "url": "https://www.npmjs.com/package/wait-on"
      }
    ]
  },
  {
    "title": "Build infrastructure",
    "entries": [
      {
        "name": "Node.js",
        "detail": "Runtime used by the development and CI tools.",
        "url": "https://nodejs.org/"
      },
      {
        "name": "GitHub Actions - setup-node",
        "detail": "CI action used to configure Node.js.",
        "url": "https://github.com/actions/setup-node"
      }
    ]
  },
  {
    "title": "Sound Archive and Drive research",
    "entries": [
      {
        "name": "Fujifilm Sound Print service notice",
        "url": "https://www.instax.com/news/en/mini_liplay_20230718/",
        "detail": "Manufacturer service notice about captured images and audio data."
      },
      {
        "name": "Fujifilm LiPlay how to use",
        "url": "https://www.instax.com/mini_liplay/en/support/howtouse/",
        "detail": "Official Audio Print download and camera usage guidance."
      },
      {
        "name": "Google Drive API scopes",
        "url": "https://developers.google.com/workspace/drive/api/guides/api-specific-auth",
        "detail": "Minimal drive.file authorization."
      },
      {
        "name": "Google Drive file resource",
        "url": "https://developers.google.com/workspace/drive/api/reference/rest/v3/files",
        "detail": "File metadata, checksums and webViewLink."
      },
      {
        "name": "Google Drive resumable uploads",
        "url": "https://developers.google.com/workspace/drive/api/guides/manage-uploads",
        "detail": "Drive v3 resumable media transfers."
      },
      {
        "name": "Google Drive sharing",
        "url": "https://developers.google.com/workspace/drive/api/guides/manage-sharing",
        "detail": "Permission management; private by default."
      },
      {
        "name": "Google Drive resource keys",
        "url": "https://developers.google.com/workspace/drive/api/guides/resource-keys",
        "detail": "Preserve links returned by Drive."
      },
      {
        "name": "Google Drive quotas",
        "url": "https://developers.google.com/workspace/drive/api/guides/quotas",
        "detail": "Quota and service limits."
      },
      {
        "name": "Google Identity Services token model",
        "url": "https://developers.google.com/identity/oauth2/web/guides/use-token-model",
        "detail": "Browser-only authorization using session-memory tokens."
      },
      {
        "name": "Google OAuth native apps",
        "url": "https://developers.google.com/identity/protocols/oauth2/native-app",
        "detail": "Reference for future native PKCE/system-browser authorization."
      },
      {
        "name": "Google OAuth best practices",
        "url": "https://developers.google.com/identity/protocols/oauth2/resources/best-practices",
        "detail": "Credential and token protection guidance."
      },
      {
        "name": "InstantLink reverse engineering",
        "url": "https://wu-hongjun.github.io/InstantLink/development/reverse-engineering/",
        "detail": "Community Bluetooth capture methodology; no code reused."
      },
      {
        "name": "InstantLink repository",
        "url": "https://github.com/wu-hongjun/InstantLink",
        "detail": "Community protocol research reference only."
      }
    ]
  },
  {
    "title": "Sticker integration research",
    "entries": [
      {
        "name": "Telegram sticker formats",
        "url": "https://core.telegram.org/stickers",
        "detail": "Static, vector and video formats."
      },
      {
        "name": "Telegram sticker API",
        "url": "https://core.telegram.org/api/stickers",
        "detail": "Official protocol and format reference; no account access integrated."
      },
      {
        "name": "Telegram Desktop sticker saving discussion",
        "url": "https://github.com/telegramdesktop/tdesktop/issues/6276",
        "detail": "Community evidence of static sticker Save File As support."
      },
      {
        "name": "WhatsApp sticker developer repository",
        "url": "https://github.com/WhatsApp/stickers",
        "detail": "Official third-party pack publishing specification, not a private sticker reader."
      },
      {
        "name": "WhatsApp Android sticker documentation",
        "url": "https://github.com/WhatsApp/stickers/blob/main/Android/README.md",
        "detail": "WebP formats and ContentProvider direction."
      },
      {
        "name": "WhatsApp media directory guide",
        "url": "https://www.popsci.com/story/diy/export-whatsapp-stickers-to-telegram/",
        "detail": "Community file export workflow; paths vary."
      },
      {
        "name": "Samsung custom stickers",
        "url": "https://www.samsung.com/us/support/answer/ANS10003677/",
        "detail": "Official Gallery and keyboard sticker guidance."
      },
      {
        "name": "Samsung Image Clipper",
        "url": "https://r2.community.samsung.com/t5/CamCyclopedia/Image-Clipper/ba-p/13831421",
        "detail": "Samsung community reference for saving or sharing cutouts."
      },
      {
        "name": "Android receive shared data",
        "url": "https://developer.android.com/training/sharing/receive",
        "detail": "ACTION_SEND and granted URI permissions."
      },
      {
        "name": "Expo Share Intent - achorein",
        "url": "https://github.com/achorein/expo-share-intent",
        "detail": "MIT-licensed native image share integration."
      },
      {
        "name": "Expo Share Intent 5.0.0 reference",
        "url": "https://github.com/achorein/expo-share-intent/tree/v5.0.0",
        "detail": "SDK 54 compatibility and hook source reference."
      },
      {
        "name": "Expo DocumentPicker",
        "url": "https://docs.expo.dev/versions/latest/sdk/document-picker/",
        "detail": "User-selected files."
      },
      {
        "name": "Expo ImageManipulator",
        "url": "https://docs.expo.dev/versions/latest/sdk/imagemanipulator/",
        "detail": "Local static image normalization."
      }
    ]
  },
  {
    "title": "Keyboard sticker research",
    "entries": [
      {
        "name": "Samsung Sticker Center",
        "url": "https://galaxystore.samsung.com/detail/com.samsung.android.stickercenter",
        "detail": "Galaxy Store sticker package manager; no private provider enumeration is used."
      },
      {
        "name": "Android image keyboard support",
        "url": "https://developer.android.com/develop/ui/views/touch-and-input/image-keyboard",
        "detail": "Commit Content API, MIME negotiation and temporary URI grants."
      },
      {
        "name": "AndroidX InputConnectionCompat",
        "url": "https://developer.android.com/reference/androidx/core/view/inputmethod/InputConnectionCompat",
        "detail": "Compatibility wrapper for keyboard image delivery."
      },
      {
        "name": "Android Receive Rich Content",
        "url": "https://developer.android.com/develop/ui/views/receive-rich-content",
        "detail": "Modern Android rich content background and interoperability reference."
      },
      {
        "name": "Expo local native modules",
        "url": "https://docs.expo.dev/workflow/customizing/",
        "detail": "Local Android Expo module autolinking and custom development builds."
      },
      {
        "name": "Expo Modules API",
        "url": "https://docs.expo.dev/modules/module-api/",
        "detail": "Native view event and property declarations."
      },
      {
        "name": "Android Movie API",
        "url": "https://developer.android.com/reference/android/graphics/Movie",
        "detail": "Deprecated but available GIF time sampling; device support must be tested."
      },
      {
        "name": "WebP RIFF container specification",
        "url": "https://developers.google.com/speed/webp/docs/riff_container",
        "detail": "ANMF frame bounds, alpha blending and disposal semantics."
      }
    ]
  },
  {
    "title": "Adaptive and foldable layouts",
    "entries": [
      {
        "name": "Android adaptive window size classes",
        "url": "https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes",
        "detail": "Logical window width and adaptive pane layouts."
      },
      {
        "name": "Android fold-aware layouts",
        "url": "https://developer.android.com/develop/adaptive-apps/guides/foldables/make-your-app-fold-aware",
        "detail": "WindowInfoTracker, FoldingFeature, hinge bounds and tabletop/book postures."
      },
      {
        "name": "AndroidX WindowManager",
        "url": "https://developer.android.com/jetpack/androidx/releases/window",
        "detail": "Native window-java 1.4.0 dependency for fold posture callbacks."
      }
    ]
  },
  {
    "title": "Handwriting and print timestamp research",
    "entries": [
      {
        "name": "MDN Pointer Events",
        "url": "https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events",
        "detail": "Browser pen pressure, pointer capture and touch-action."
      },
      {
        "name": "Android MotionEvent",
        "url": "https://developer.android.com/reference/android/view/MotionEvent",
        "detail": "Native stylus tool type, historical samples and pressure."
      },
      {
        "name": "Apple Pencil input",
        "url": "https://developer.apple.com/documentation/uikit/handling-input-from-apple-pencil",
        "detail": "Apple Pencil force and input reference; native iPad hardware validation pending."
      },
      {
        "name": "Expo SVG",
        "url": "https://docs.expo.dev/versions/v54.0.0/sdk/svg/",
        "detail": "Shared vector preview renderer."
      },
      {
        "name": "Expo Slider",
        "url": "https://docs.expo.dev/versions/v54.0.0/sdk/slider/",
        "detail": "Date stamp opacity and brush width controls."
      }
    ]
  },
  {
    "title": "Photo timestamp and save references",
    "entries": [
      {
        "name": "Expo SDK 54 MediaLibrary",
        "url": "https://docs.expo.dev/versions/v54.0.0/sdk/media-library/",
        "detail": "Save finished images to the device photo library."
      },
      {
        "name": "Expo SDK 54 ImagePicker",
        "url": "https://docs.expo.dev/versions/v54.0.0/sdk/imagepicker/",
        "detail": "Original EXIF tags and device camera capture."
      },
      {
        "name": "Expo SDK 54 DocumentPicker",
        "url": "https://docs.expo.dev/versions/v54.0.0/sdk/document-picker/",
        "detail": "Picker-supplied file modification timestamps, not guaranteed capture timestamps."
      }
    ]
  },
  {
    "title": "Adaptive quality and Android design standards",
    "entries": [
      {
        "name": "Google Play adaptive quality standards",
        "url": "https://developer.android.com/blog/posts/google-play-adaptive-quality-standards",
        "detail": "November 2026 policy milestones and foldable screenshots."
      },
      {
        "name": "Android Device Streaming",
        "url": "https://developer.android.com/studio/run/android-device-streaming",
        "detail": "Remote physical Android testing; not executed in this audit."
      },
      {
        "name": "Google Android adaptive skill",
        "url": "https://github.com/android/skills/blob/main/jetpack-compose/adaptive/SKILL.md",
        "detail": "Compose and Navigation 3 workflow consulted for equivalent React Native design outcomes; no Compose migration."
      },
      {
        "name": "Android adaptive quality guidelines",
        "url": "https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality",
        "detail": "Tier framework and acceptance criteria."
      },
      {
        "name": "Android adaptive design overview",
        "url": "https://developer.android.com/develop/adaptive-apps#get-started-with-android-adaptive-design",
        "detail": "Canonical adaptive design reference."
      },
      {
        "name": "Android Tier 1 adaptive differentiated",
        "url": "https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-1",
        "detail": "Relevant experience categories and validation gates."
      },
      {
        "name": "Android foldables quality",
        "url": "https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/foldables",
        "detail": "Posture, camera continuity and multitasking requirements."
      },
      {
        "name": "Android UI Kit (Figma)",
        "url": "https://www.figma.com/community/file/1478523627015571873/android-ui-kit",
        "detail": "User-supplied reference; file contents inaccessible during audit, no assets copied."
      },
      {
        "name": "Android postures and orientation",
        "url": "https://developer.android.com/design/ui/mobile/guides/layout-and-content/postures-and-orientation",
        "detail": "Posture-aware panes and rotation."
      },
      {
        "name": "Android adapt layouts",
        "url": "https://developer.android.com/design/ui/mobile/guides/layout-and-content/adapt-layout",
        "detail": "Reflow, reveal, window classes and constrained content."
      },
      {
        "name": "Android Tier 3 adaptive ready",
        "url": "https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-3",
        "detail": "Baseline continuity and input compatibility."
      },
      {
        "name": "Android Tier 2 adaptive optimized",
        "url": "https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/tier-2",
        "detail": "Responsive navigation, targets and external input."
      },
      {
        "name": "Android desktop quality",
        "url": "https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/desktop",
        "detail": "Keyboard, drag/drop, multi-instance and file workflows."
      },
      {
        "name": "Android camera and audio quality",
        "url": "https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/camera-audio",
        "detail": "Camera and audio route selection and background playback."
      },
      {
        "name": "Android stylus quality",
        "url": "https://developer.android.com/develop/adaptive-apps/quality-guidelines/adaptive-app-quality/experiences/stylus",
        "detail": "Drawing, erasing, drag/drop, tilt, pressure and latency."
      }
    ]
  },
  {
    "title": "Firmware 3.09 and secure Sound Print research",
    "entries": [
      {
        "name": "Fujifilm official LiPlay firmware",
        "url": "https://www.instax.com/mini_liplay/en/support/firmware/",
        "detail": "Official firmware 3.09 and pairing-security release notes; read-only owner-supplied binary research."
      },
      {
        "name": "Fujifilm Sound Print download instructions",
        "url": "https://www.instax.com/mini_liplay/en/support/howtouse/",
        "detail": "Owner-authorized export and archival workflow."
      },
      {
        "name": "Fujifilm Sound Print service notice",
        "url": "https://www.instax.com/news/en/mini_liplay_20230718/",
        "detail": "Historical firmware 3.05 Sound Print compatibility notice."
      },
      {
        "name": "MDN TLS security",
        "url": "https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security",
        "detail": "HTTPS authenticates the server hostname; no DNS poisoning or certificate bypass."
      },
      {
        "name": "jpwsutton/instax_api",
        "url": "https://github.com/jpwsutton/instax_api",
        "detail": "Historical SP-2/SP-3 Wi-Fi protocol reference, not LiPlay transport evidence."
      }
    ]
  }
];
