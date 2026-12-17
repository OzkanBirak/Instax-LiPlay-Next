# Device and Gallery reliability update

## Build
Use Node.js 22 LTS (at least 22.13), JDK 17 and the existing Android SDK. This update uses the public @noble/hashes 2.5.0 entry points and adds Expo Location and ExifReader. The new native module requires rebuilding the Android development client. 
```sh
git pull --ff-only origin main
npm install
npm run typecheck
npm run test:protocol
npm run test:gallery
npx expo prebuild --platform android
npx expo run:android --device
```
Do not delete the Android directory or uninstall the app just to refresh its JavaScript.

The default remains the hardware-tested legacy React Native architecture. To trial the New Architecture and remove its warning, stop Metro, then run:
```sh
INSTAX_NEW_ARCH=1 npx expo prebuild --platform android
grep '^newArchEnabled=' android/gradle.properties
INSTAX_NEW_ARCH=1 npx expo run:android --device
```
Check the property is true before building. Repeat connection, live preview, shutter, flash/timer, transfer, system photo save, geotag, shared image and keyboard sticker tests. Do not spend film solely to validate the architecture until other functions work. If native modules fail, run prebuild and build again without INSTAX_NEW_ARCH. This architecture switch is a trial, not yet hardware-validated.

## Connection and film
The Android RFCOMM socket is retained after acknowledged operations; it closes on errors, uncertain transfers, unexpected idle packets, explicit disconnect, or native disconnect. No automatic reconnect or replay of mutating commands. Status refreshes on connection and approximately every 45 seconds in the foreground when idle. The HM1 3.09 ready-family film status is displayed as 0–10 sheets; unknown readings are not treated as zero. Confirm the camera display when flags differ. Physical cameras can sleep or close RFCOMM themselves, so indefinite connections are not guaranteed.

## Gallery
Android/iOS saves first commit the exact app original, then try a copy to the public device photo library. A known existing device asset is not duplicated. Re-saving the same content avoids another copy; failed or older saves can be exported from Details. Browser and Electron keep local app storage and explicit download/export. For a rotated camera JPEG, the device copy changes only the EXIF orientation (compressed pixels and existing EXIF data are retained); the app original remains byte-identical. Gallery rotation changes the app view, not previously exported copies.

Open Details to see metadata from embedded EXIF or distinctly labeled source-photo data retained for rendered edits; missing values are never invented. Remote captures are known to be from the LiPlay; printed transfers are not necessarily camera captures. A geotag is an optional local record, not original GPS or modified EXIF. Use current location only with foreground permission or enter coordinates manually; confirm before applying. No location collection in the background. Use swipe on the full photo when not zoomed, and arrow keys on web. 
