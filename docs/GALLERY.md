# Gallery integration and validation

## User workflow

- Open Gallery from Home or the adaptive rail. Swipe horizontally between Instax and Device, or use the segmented tabs. Instax has independent filters for Printed, Sound, Transferred and Edited, and displays the applicable icons together on each thumbnail.
- **Experimental HM1 remote post-view:** after one explicit successful digital shutter and complete acknowledged post-view, use Save post-view to Gallery. The exact received 800 × 600 JPEG is stored as Transferred with remote-postview provenance, not Printed. The review rotation is display-only; original JPEG bytes and raw landscape orientation are preserved. This does not enable camera archive enumeration or full-resolution original transfer.
- **Printed camera transfers:** complete the camera's official Transfer Printed Images to Phone workflow. Import the saved originals with Import > Printed camera transfers. Android shares may also be reviewed in the existing incoming-share panel: choose Save as printed camera transfers, or Save originals to Gallery. The Printed and Transferred indicators reflect this user-selected provenance, not a verified hardware receipt or a command issued by this app.
- **Device:** grant photo-only access when requested; selected-photo/limited access is respected. Browse accessible photos in pages of 60, open one, choose Import edited for an already edited photo, or Edit to begin a new composition. Browser/Electron cannot enumerate OS galleries and instead offer the local file picker.
- **Sound:** restore a verified Sound Archive ZIP, or open an Instax photo, select Add sound, and explicitly confirm the recording is from that capture. Save/restore in the existing Sound Archive also adds the pair to Gallery. Playback is local, with play/pause and seeking. Export the original sound or photo bytes from the full-screen viewer. Media formats supported by the platform's decoder are playable; unavailable formats remain preserved unchanged.
- Studio Save Photo adds the resulting PNG to Gallery and continues saving to the device photo library (browser download on web).

## Storage and integration

`src/gallery/model.ts` defines independent statuses, source provenance and SHA-256 identity. `store.ts` serializes index writes, merges repeated imports, rejects conflicting sound associations, and commits the index only after all referenced original bytes are stored. No image or audio transcoding occurs on import. Private native document files are content-addressed; web uses IndexedDB blobs. A corrupt/missing media record is reported without silently erasing the index. EXIF bytes remain intact; JPEG capture time, known device photo date/dimensions, original filenames, file format, size, hashes and the verified archive manifest/capture time are recorded separately. Device dates are not asserted to be verified EXIF capture times. Individual imports are bounded at 64 MB; verified Sound Archive ZIPs retain their existing 32 MB combined media limit. Local Gallery is not a cloud backup; retain separate original copies. The original file is never overwritten by Print Studio.

The camera integration point is `receiveCompletedCameraMedia`: it accepts complete, associated bytes only after transport, framing, media database, image receive, and (when present) audio-read capabilities are verified. The existing fail-closed checks are preserved; a distinct image-receive capability starts as unknown, and device transport is unchanged. No guessed media UID, opcode, chunk order, network endpoint, camera command, or simulated progress is introduced. The current build cannot directly receive LiPlay camera media or issue audio-download commands; this requires owner-approved packet captures and actual firmware/device validation. Existing user-owned original files and Sound Archive pairs are importable now.

## Android quality

Gallery uses Android 12+ system tonal colors when available and branded contrast-conscious fallbacks, system light/dark appearance, a measured adaptive grid, bounded virtualized lists, cached downscaled thumbnails, a full-screen viewer with swipe and pinch, explicit zoom/navigation controls, accessible state and action labels, reduced-motion handling, and selection haptics. It does not request broad photo access on startup or contact external services. A new native Expo build is required for expo-image, expo-audio and expo-haptics.

## Validation checklist

- Unit tests: `npm run test:gallery` (provenance merging, byte fidelity, conflict handling, missing data and write failure, blocked direct receiver).
- `npm run typecheck`, `npm run build:web`, existing responsive and protocol tests, and `npm run test:gallery:browser` (including selected page geometry at compact/tablet/desktop widths and compact full-screen viewer) on a locally served web export (or the responsive web CI job).
- On real Android 12 through 16 (including compact and expanded layouts), verify denied, limited, settings-revoked and full photo access, return from Settings, photo additions/removals, scrolling through several pages, a shared filename with different content, unmount/background playback stopping, repeat play/seek, pinch/drag/swipe, ROTATION and TalkBack/large font.
- Import known JPG/WAV originals exported by the camera's official workflow, compare saved file checksums and EXIF to originals, play the recording, restart, then verify the status filters and unchanged original files. Test low storage and unsupported codecs.
- Rebuild before device testing. No live camera test is performed by unit or browser tests; direct transfer remains explicitly blocked.

Design reference: [Material 3](https://developer.android.com/develop/ui/compose/designsystems/material3), [Android dynamic color](https://developer.android.com/design/ui/mobile/guides/styles/color), [adaptive layout guidance](https://developer.android.com/codelabs/adaptive-material-guidance).
