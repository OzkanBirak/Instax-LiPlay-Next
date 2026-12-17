# Appearance

Open Settings → Appearance. Preferences are saved locally, independently of photos, stickers, camera pairing, and print presets.

- **Auto Dynamic** (default): uses the device's local calendar; October is Halloween orange, December holiday red, March–May spring green, June–August summer teal, September and November autumn amber, and January–February signature lime. The palette refreshes when the app is foregrounded or the calendar changes.
- **Material You 3: Expressive**: uses Android 12+ system accent and neutral tones as exposed by React Native PlatformColor. Select the wallpaper/color palette in Android or One UI settings; reopening the app refreshes the UI. On older Android, web, Electron, or iOS a coordinated fallback is provided because those platforms do not expose Android wallpaper colors.
- **Custom color**: select from eight hues and two intensities (Vivid or Pastel). Choose System, Light, or Dark in any mode.

Google Sans Flex text uses bundled static weight instances (400–900) via Expo Font rather than downloading fonts at runtime. Font loading failures fall back to the system font. No Flutter runtime is required. Photo captions and ink/date-stamp artwork retain existing rendering behavior independently of UI typography.

Buttons use short spring responses, and screen and onboarding content transitions use spring entrance effects when reduced motion is off. System-native dialogs and OS-managed windows may retain system styling. Existing camera protocol gates, print payloads, gallery metadata and transferred JPEG originals are unchanged.

Development:
```sh
npm install
npm run typecheck
npm run test:theme
npm run test:layout
npm run test:protocol
npm run build:web
# Start a server pointing at dist on port 4173, then:
npm run test:theme:browser
```

Android hardware and wallpaper/system tint should be confirmed on a real Android 12+ phone.
