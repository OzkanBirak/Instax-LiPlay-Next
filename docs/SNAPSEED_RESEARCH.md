# Snapseed 2.22 research → Instax LiPlay Next

> **Provenance rule:** `VERIFIED_FROM_APK` and `ESTIMATED_CLEAN_ROOM` are separate evidence categories. No Google/Nik source code, binary presets, or PNG LUT assets have been copied into the repository.

## Reference APK

- **Package:** `com.niksoftware.snapseed`
- **Version:** `2.22.0.633363672`
- **SHA-256 previously reported during local analysis:** `1957f2b4ff164f740f65793f45bc9cd83592f2027c8a27238fa7f7d42d87e256`
- Earlier static inspection reported `classes.dex`, `classes2.dex`, `lib/arm64-v8a/libsnapseed_native.so`, `assets/presets/`, and fourteen 256 × 16 Noir LUT PNG assets.
- Eleven `.preset` files were located. Their contents appeared to include protobuf wire-format fields and embedded float32 values. **Their parameter meanings and UUID-to-Look mappings have not been verified.**
- No numeric coefficient is presented as an original Snapseed setting.

### Preset inventory (binary asset metadata; **Look names not mapped**)

| UUID | Bytes |
| --- | ---: |
| `62d11316-5023-11e7-b114-b2f933d5fe66` | 116 |
| `fd465578-769d-11e7-b5a5-be2e44b06b34` | 54 |
| `657dae50-5021-11e7-b114-b2f933d5fe66` | 140 |
| `657db0e4-5021-11e7-b114-b2f933d5fe66` | 144 |
| `657db224-5021-11e7-b114-b2f933d5fe66` | 152 |
| `657db31e-5021-11e7-b114-b2f933d5fe66` | 140 |
| `657db40e-5021-11e7-b114-b2f933d5fe66` | 159 |
| `657db828-5021-11e7-b114-b2f933d5fe66` | 197 |
| `657db94a-5021-11e7-b114-b2f933d5fe66` | 119 |
| `657dba3a-5021-11e7-b114-b2f933d5fe66` | 1265 |
| `fd465190-769d-11e7-b5a5-be2e44b06b34` | 96 |

The eleven classic Look names were identified independently, without mapping them to preset UUIDs: **Portrait, Smooth, Pop, Accentuate, Faded Glow, Morning, Bright, Fine Art, Push, Structure, and Silhouette.**

## Implemented independent filter engine

Source: `src/imageEngine.ts`. All recipes are `ESTIMATED_CLEAN_ROOM` implementations. Their coefficients and processing operations are declared in source code. **No recipe is claimed to be an original Snapseed preset extracted from the APK.**

| UI section | Look ID | Independent implementation |
| --- | --- | --- |
| Smart Print | portrait | Adaptive highlight reduction with softer local contrast on skin-like colors |
| Smart Print | rich | Output with Taken Vibrancy: original experimental vibrance and local contrast inspired by Accentuate |
| Smart Print | adaptiveRich | Instax Rich Mode: independent scene-adaptive tonal and color enhancement |
| Other Filters | smooth | Reduced local contrast and soft tones |
| Other Filters | pop | Increased vibrance and local contrast |
| Other Filters | fadedGlow | Lifted black level and compressed tonal range |
| Other Filters | morning | Subtle warm color grading |
| Other Filters | bright | Brighter exposure with highlight protection |
| Other Filters | fineArt | Gentle black-and-white conversion |
| Other Filters | push | High-contrast black-and-white conversion |
| Other Filters | structure | Black-and-white rendering with increased local detail |
| Other Filters | silhouette | Darkened shadows and midtones in black and white |

The twelve Looks include eleven reference-inspired recipes and a separate adaptive Instax Rich Mode. The existing `rich` ID and numeric recipe are unchanged; only its public label changes to Output with Taken Vibrancy. Filter intensity between 0% and 100% uses **linear-light blending** between original and processed colors. Undo stores an editing-state history and re-renders from the original image rather than storing full image buffers. RGB values are clamped to [0, 255]; alpha is preserved.

The automatic recommendation engine uses a luminance histogram, highlight clipping, RMS contrast, saturation, tonal range and brightness in the upper image region. It recommends Portrait for very bright scenes, Output with Taken Vibrancy for balanced scenes, and Instax Rich Mode for eligible dark, low-contrast or muted scenes. Recommendations require user selection. Adaptive Rich analyzes the current incoming pixels at its position in the edit stack, derives bounded tonal parameters, tapers brightness and contrast near black and white, protects highlights, reduces chroma enhancement for already saturated and skin-like colors, and limits chroma expansion to the available RGB gamut. Intensity and undo continue to use the shared non-destructive renderer. It is not a semantic scene classifier or original Fujifilm algorithm. **Bright pixels at the top of an image are not equivalent to semantic sky detection.** Face segmentation, depth analysis, selective masking, and device/film LUT calibration are not implemented.

### Platform status

- **Web / Electron:** HTML Canvas applies the filter chain for preview and PNG export.
- **Android React Native:** `src/imageRender.android.ts` uses Expo ImageManipulator to center-crop to 600 × 800, and Expo FileSystem with `upng-js` to decode PNG pixels, process them using the shared TypeScript engine, and re-encode the result. Android preview and sharing are intended to use this image. **This pipeline has not yet been tested on a physical Android device.** Full-frame JavaScript RGBA processing may be memory- and CPU-intensive. Skia/JSI acceleration may be considered in a later release.
- **LiPlay printing:** 600 × 800 is the editing canvas, not a confirmed Bluetooth print-payload format. Unverified camera commands are disabled.
- **Physical film color:** No ColorChecker/ΔE tests on fully developed Instax prints have been performed. More vivid or accurate film prints are not guaranteed.

### Verification

`npm run typecheck` and `npm run test:engine` are configured in GitHub Actions. Unit tests cover all twelve Look definitions and scene-adaptive parameter and output comparisons, alpha preservation, filter intensity endpoints, deterministic processing, undo-compatible edit state, luminance analysis, and black-and-white conversion.

These tests **do not prove pixel-level equivalence with Snapseed**. Such a comparison would require applying each Look to identical source images in Snapseed 2.22, aligning the outputs, and measuring color distance and SSIM.

## Sources

- Google Snapseed Tune Image: https://support.google.com/snapseed/answer/6157802
- Google Snapseed Details / Structure: https://support.google.com/snapseed/answer/6157856?hl=en
- Google Snapseed Automatic: https://support.google.com/snapseed/answer/3110878?hl=en
- Snapseed Looks overview: https://photogpedia.com/how-to-use-snapseed-editing-photos-made-easy/
- Repository: https://github.com/OzkanBirak/instax-LiPlay-next

## Next verification steps

1. Trace preset UUIDs passed to `nativeActivatePreset` and map them to the eleven Look names through DEX/native bridge analysis.
2. Match protobuf extension IDs to processing parameters using static and dynamic observations before claiming original numeric settings.
3. Validate Android bitmap processing, EXIF orientation, permissions, PNG codec behavior, performance, and sharing on a real device.
4. Compare web and Android golden-image output for color and gamut differences.
5. Calibrate the film color profile using physical LiPlay prints.
