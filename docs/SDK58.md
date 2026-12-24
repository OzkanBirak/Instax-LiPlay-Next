# SDK 58 migration and validation

Updated 24 December 2026. Base main 297bbb6. The committed sources use Expo Continuous Native Generation. The original repository had no checked-in native application projects, CocoaPods lock, npm lock or signing settings. The npm lock now records the resolved tree. Keep existing signing files and local native customizations in the original checkout.

## Platform baseline

| Component | Before | Migration |
| --- | --- | --- |
| Expo / React Native / React | 54.0.38 / 0.81.5 / 19.1.0 | 58.1.5 / 0.88.2 / 19.3.0 |
| Architecture | legacy default with opt-in switch | unconditional New Architecture, Hermes |
| Node / npm | CI Node 22, npm unpinned | Node 24.24.0 tested, npm 11.21.3 |
| TypeScript | 5.9.3 | 6.0.3 |
| Expo CLI / modules core | 54.0.28 / 3.0.30 | 58.1.27 / 58.2.4 |
| Metro / Babel core / Expo preset | 0.83.3 / 7.29.20 / 54.0.12 | 0.88.2 / 7.29.21 / 58.0.32 |
| Gradle / Android Gradle Plugin | 8.14.3 / 8.11.0 | 9.4.1 / 9.2.1 |
| Kotlin build / JDK in CI | 2.1.20 / 17 | 2.2.10 / 21 |
| Android min / compile / target / tools | 24 / 36 / 36 / 36.0.0 | 24 / 37 / 36 / 37.0.0 |
| AndroidX core-ktx / window-java | 1.15.0 / 1.4.0 | 1.20.0 / 1.5.1 |
| iOS template minimum | 15.1 | 16.4 |
| Xcode and CocoaPods | no version pins | macOS workflow prints actual installed versions and runs pod install and simulator build |

Native versions are template and catalog values, subject to confirmation in a successful native build. SDK 58 supplies the build plugins, Hermes, Fabric and native module support. Removed both legacy opt-outs. No LogBox filters or architecture warning suppression. The Android package and deep link scheme remain dev.instax.liplaynext and instaxliplaynext. iOS had no identifier in source. Set INSTAX_IOS_BUNDLE_ID to your registered identifier before prebuild if different from the Android identifier. No distribution signing credentials were added. Release signing, shrinker rules and store distribution need a separate release check.

## Dependency inventory

Installed versions are from the starting workspace. Registry latest is the npm latest tag observed at migration time, with unchanged entries from npm outdated. Expo-managed packages track Expo's bundledNativeModules matrix, including React, React DOM, Web, Slider, SVG, View Shot and AsyncStorage. Keeping AsyncStorage 2 also retains existing on-device storage behavior. Independent newer releases require separate compatibility validation. TypeScript 7 exceeds the typescript-eslint peer range and the test harness relies on transpileModule. ESLint 10 uses the JS, TypeScript and React Hooks packages directly because the Expo lint preset brought in plugins requiring ESLint 9. Prettier is available without bulk reformatting. Existing navigation, state and animation code stays in place.

| Package | Installed | Registry latest | Selected |
| --- | --- | --- | --- |
| @eslint/js | — | 10.0.1 | 10.0.1 |
| @expo-google-fonts/google-sans-flex | 0.4.6 | 0.4.9 | 0.4.9 |
| @expo/metro-runtime | 6.1.2 | 58.0.19 | 58.0.19 |
| @expo/vector-icons | 15.1.1 | 15.1.1 | 15.1.1 |
| @noble/hashes | 2.5.0 | 2.5.1 | 2.5.1 |
| @react-native-async-storage/async-storage | 2.2.0 | 3.2.1 | 2.2.0 |
| @react-native-community/slider | 5.0.1 | 5.2.2 | 5.2.1 |
| @types/qrcode | 1.5.6 | 1.5.6 | 1.5.6 |
| @types/react | 19.1.17 | 19.3.4 | 19.3.4 |
| @types/upng-js | 2.1.5 | 2.1.5 | 2.1.5 |
| concurrently | 9.2.5 | 10.1.0 | 10.1.0 |
| electron | 36.9.5 | 45.8.2 | 45.8.2 |
| eslint | — | 10.17.0 | 10.17.0 |
| eslint-plugin-react-hooks | — | 7.1.1 | 7.1.1 |
| exifreader | 4.58.0 | 4.58.0 | 4.58.0 |
| expo | 54.0.38 | 58.1.5 | 58.1.5 |
| expo-asset | 12.0.14 | 58.0.21 | 58.0.21 (direct native peer of expo-audio) |
| expo-audio | 1.1.1 | 58.0.12 | 58.0.12 |
| expo-constants | 18.0.14 | 58.0.16 | 58.0.16 |
| expo-document-picker | 14.0.8 | 58.0.5 | 58.0.5 |
| expo-file-system | 19.0.24 | 58.0.18 | 58.0.18 |
| expo-font | 14.0.12 | 58.0.12 | 58.0.12 |
| expo-haptics | 15.0.8 | 58.0.8 | 58.0.8 |
| expo-image | 3.0.11 | 58.0.19 | 58.0.19 |
| expo-image-manipulator | 14.0.8 | 58.0.16 | 58.0.16 |
| expo-image-picker | 17.0.11 | 58.0.10 | 58.0.10 |
| expo-keep-awake | 15.0.8 | 58.0.4 | 58.0.4 |
| expo-linking | 8.0.12 | 58.0.18 | 58.0.18 |
| expo-location | 19.0.8 | 58.0.24 | 58.0.24 |
| expo-media-library | 18.2.1 | 58.0.15 | 58.0.15 |
| expo-share-intent | 5.1.1 | 9.0.0 | 9.0.0 |
| expo-sharing | 14.0.8 | 58.0.25 | 58.0.25 |
| expo-status-bar | 3.0.9 | 58.0.6 | removed, unused |
| expo-system-ui | 6.0.9 | 58.0.7 | 58.0.7 |
| fflate | 0.8.4 | 0.8.4 | 0.8.4 |
| jsqr | 1.4.0 | 1.4.0 | 1.4.0 |
| playwright | 1.56.1 | 1.66.1 | 1.66.1 |
| prettier | — | 3.10.3 | 3.10.3 |
| qrcode | 1.5.4 | 1.5.4 | 1.5.4 |
| react | 19.1.0 | 19.3.1 | 19.3.0 |
| react-dom | 19.1.0 | 19.3.1 | 19.3.0 |
| react-native | 0.81.5 | 0.89.1 | 0.88.2 |
| react-native-bluetooth-classic | 1.73.0-rc.17 | 1.73.0-rc.17 (prerelease) | local Expo Kotlin module |
| react-native-safe-area-context | 5.6.2 | 5.11.1 | 5.11.1 |
| react-native-svg | 15.12.1 | 15.16.2 | 15.16.0 |
| react-native-view-shot | 4.0.3 | 6.4.1 | 6.1.1 |
| react-native-web | 0.21.4 | 0.22.0 | 0.21.4 |
| typescript | 5.9.3 | 7.1.2 | 6.0.3 |
| typescript-eslint | — | 8.76.0 | 8.76.0 |
| upng-js | 2.1.0 | 2.1.0 | 2.1.0 |
| wait-on | 8.0.5 | 9.5.1 | 9.5.1 |

## Integration and remaining risks

- The previous Bluetooth package used getCurrentActivity on a legacy React module and included a Gradle 3.4.3 plugin. LiPlaySocketModule uses Android's secure paired RFCOMM SPP socket and the Expo Modules API. The JS adapter keeps existing packet encoders, deadlines, single-session ownership and no automatic print/shutter retries. A generation token filters stale events. Socket closure handles Bluetooth loss. Verify radio-off behavior on a real phone.
- Keyboard sticker input, pen and fold observers remain Expo views. Android autolinking found all four classes. Native iOS Bluetooth and the iOS share extension were previously unavailable and remain so.
- Migrated view refs, absolute fill styles, dynamic theme color types, animation style typing, error causes and media saving. The legacy MediaLibrary subpath deliberately preserves cursor pagination, device-photo IDs and millisecond EXIF lookups. Root imports of the old functions throw in SDK 58. The legacy FileSystem copy fallback remains for content URIs.
- The December 24 audit reports two high and six moderate entries from the SVG selector and Expo fingerprint dependencies. No untrusted CSS or external SVG documents should be passed to the selector parser. npm proposes incompatible downgrades. Recheck upstream before release.
- Android uses platform commitContent on API 25+ and the AndroidX receiver on API 24. Verify keyboard import and dismissal while decoding. The bounded GIF sampler retains Movie for timestamp seeking on older Android devices.
- Exercise repeated connect taps and radio loss. The JS adapter reserves one connection generation and the Android socket performs blocking calls on the IO dispatcher. No automatic retries of print or shutter commands.

## Validation and retest

Clean npm ci --strict-peer-deps, npm ls --all, TypeScript, ESLint, Expo Doctor (20/20 after declaring expo-asset directly), Android/iOS/web production exports, two Python tests, the Linux diagnostic self-test, Expo template prebuild for Android and iOS, Expo autolinking, 133 Node tests and four Chromium browser suites passed. The Expo dependency check initially passed online and passed against the bundled local matrix after a network interruption. The browser tests cover responsive layout, export pixels, Gallery gestures, playback, permissions fallback, themes and connectivity navigation. The local Gradle 9.4.1 Android assembleDebug attempt stopped resolving the Foojay resolver plugin 1.0.0. Linux cannot run Xcode. Check both native CI jobs before merging. A successful JavaScript export does not establish native startup or camera compatibility.

Use a separate worktree so the SDK 54 generated projects, keystore and settings are untouched.

```bash
git fetch origin
git worktree add --detach ../Instax-LiPlay-Next-sdk58 origin/upgrade/sdk58-new-architecture
cd ../Instax-LiPlay-Next-sdk58
npm ci --strict-peer-deps
npm run typecheck
npm run lint
npm test
npx expo install --check
npx expo prebuild --platform android --no-install
grep newArchEnabled android/gradle.properties
(cd android && ./gradlew :app:assembleDebug)
```

Use JDK 21 and Android SDK 37 with build tools 37.0.0. Confirm the debug signing certificate matches the installed build before installing over it. Back up the Gallery and sound archives. A signature mismatch requires the original signing key to update in place. Do not uninstall to resolve a mismatch without a verified backup. Stop any SDK 54 Metro server, then run npx expo run:android --device. Check startup logs for native errors, verify the existing Gallery and settings, then test both swipe directions, pinch, photo import, keyboard stickers and media export. Pair the A55 and verify camera status, preview, stop, reconnect, digital capture and transfer completion. Confirm the film count remains unchanged. Printing requires a separate intentional test and uses film.

On a Mac, run npx expo prebuild --platform ios --no-install then pod install in ios and build the workspace using the simulator workflow. Verify app startup, permissions, share/export and deep links. Exercise the Electron shell independently on Linux and Windows. No production readiness claim until these checks pass.

References: [Expo SDK 58](https://expo.dev/changelog/sdk-58), [Expo upgrade guide](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/), [New Architecture](https://docs.expo.dev/guides/new-architecture/), [Media Library](https://docs.expo.dev/versions/latest/sdk/media-library/).
