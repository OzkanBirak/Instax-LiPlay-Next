# Sound Archive: Google Drive and new QR prints

## December follow-up

See [HM1 shortcut and sound capture guide](HM1_SHORTCUT_SOUND_CAPTURE_GUIDE.md) for the APK-derived audio command family, offline capture parser and user-owned HTTPS playback-page workflow. Native sound reception and official cloud upload remain unverified.

## Status

Experimental implementation for original photo and audio files imported by the owner. It never changes the camera firmware, accesses Fujifilm accounts, sends camera sound opcodes, or rewrites an existing printed Fujifilm QR. The original Sound Print service has a two-year availability period according to Fujifilm. A new QR points directly to a user-owned Drive folder. Google account, quota, permissions, retention and backup policies still apply.

The prior static APK research (LiPlay 5.9.0 VC 70, supplied APK) found SoundChekiDownloadHandler, soundChekiTask, audioDelete, audioRecieving, batchUIDListToUpload, uploadurl, IInstaxUrlUploadCallback, AudioType, ReceivedMediaType, UrlUploadAvailable, AfterSoundRecordTimes and SynchronousSoundRecordTimes. These are string-level clues, not a decoded transport trace or a confirmed audio encoding. The camera's exact media UID, audio container, camera timestamp and URL upload commands remain unknown. USB-C is charging-only for the recent LiPlay variants; SwiftMTP's proposed profile does not establish USB transfer support.

## Current workflow

1. In Settings > Sound Archive, select your own original photo and recorded audio via Files. Confirm they belong to the same capture. Combined size limit: 32 MB. JPEG DateTimeOriginal and OffsetTimeOriginal are read when present; otherwise enter the actual capture time. An unknown offset stays null.
2. Save a local ZIP first. Original bytes, filename provenance, timestamp source, SHA-256 for both media and a manifest are included. Folder format: YYYY-MM-DD_HH-mm-ss_<first 8 hex chars of capture hash>. Android saves in application documents; export it to a second location. A browser requests a ZIP download; verify the saved download. The capture hash includes both file hashes, local capture time and offset.
3. Manual path on all platforms: extract the ZIP, create the timestamp folder in My Drive, upload the three files and copy its folder link. Confirm that they are present and intended viewers can open it.
4. Browser-only experimental direct path: configure a Web OAuth client (see below), authorize the drive.file scope, then upload. The app creates Instax LiPlay Next/YYYY/YYYY-MM/timestamp_hash, locates prior app-created entries using appProperties, rejects duplicate entries or hash conflicts, and uploads originals and manifest using resumable 1 MiB chunks. Existing matching files are not overwritten. Session recovery and bounded retry are in-memory only; after an app restart, select Restore saved Sound Archive ZIP to verify hashes and resume with the exact original manifest. This is manual recovery, not a persistent background transfer. Concurrent uploads from multiple devices are not transactionally synchronized. Private is the default; existing unexpected access is rejected. Anyone-reader link sharing requires explicit opt-in. The Drive API supplies webViewLink; resource keys are retained.
5. Add the QR to the print editor only after verified API upload or explicit manual confirmation. A new QR is generated on-device with Q error correction, four white quiet-zone modules, integer modules at least 3 pixels across, black and white, bottom-right inside the 600 x 800 canvas. It is decoded locally to verify the payload. Android PNG export repaints the QR at integer output coordinates; web export draws it after stickers and filters. Physical film scan testing is still required. Export PNG and use the official app's normal print workflow; hardware printing is disabled.

The manifest intentionally contains no access token or credentials. Drive link sharing makes photo and audio accessible to anyone holding the physical QR; do not enable it for private media. Do not claim permanent availability. No URL shortener is used. A manual confirmation is not an automated upload check. The ZIP is a restorable local backup, not a persistent background queue, and no account or upload is automatically executed.

## Google Cloud setup (browser only)

1. Create a Google Cloud project, enable Google Drive API, configure Google Auth Platform branding and audience. If external and in testing, add your own test account.
2. Create a Web application OAuth client and register the exact authorized JavaScript origins, e.g. http://localhost:19006 for local browser development and the deployed HTTPS origin. Use the client ID only; no client secret is entered or committed.
3. Run npm run web and use a regular browser, not Electron's embedded webview. Prepare Google sign-in, then authorize. The official Google Identity Services token model issues a short-lived access token kept in component memory. No refresh token or local-storage credential is retained. Forget session clears the local token; revoke access in Google Account settings if desired. Reauthorize after expiry. Drive access is limited to drive.file.
4. Native Android authorization requires a registered Android client and Google Identity Services native authorization module, with platform secure storage if refresh credentials are used. Desktop native sign-in requires its own installed-app client, system browser, loopback callback with state and PKCE, and OS credential store. These are not implemented. Google does not support arbitrary custom-scheme OAuth redirects for Android installed apps. Until implemented, use the manual path or the regular browser.

## Next camera research and acceptance gates

Capture HCI snoop using the official app on the owner's device: pair/reconnect; photograph with microphone button; repeat with a different audio; select the recorded capture; download Audio Print data; generate QR; print; export the user's own data if available. Take separate traces for each operation and record firmware, app build and timestamps. Compare btspp / btatt traffic for transfer direction, UID, length, checksum, audio magic bytes, timing, acknowledgements and original image metadata. Redact unrelated Bluetooth data and account credentials before sharing. Do not replay destructive commands, guessed opcodes or server tokens. Audio extraction, automatic pairing by camera UID, direct print and native shortcut writes remain disabled pending verified captures and physical tests.

For old Sound Prints, use the official app's audio-print download feature and enable its download permission when required, or contact Fujifilm support. A downloaded object may be a composite rather than separate audio/photo; only import accessible originals you own. Existing physical Fujifilm QR codes cannot be repointed by this application.

Test cases: invalid and unknown EXIF time, same-second capture IDs, original-byte hashes, corrupt media, archive retries, permission denial, quota errors, duplicate items, token expiry, lost network, long Drive links, QR decoding after filters and sticker placement, print scans under varying lighting. Current tests are offline and mocked; no physical camera or live Google account was tested.

## Sources

- [Fujifilm LiPlay](https://www.instax.com/mini_liplay/en/)
- [Fujifilm specifications](https://www.instax.com/mini_liplay/en/spec/)
- [Fujifilm how to use](https://www.instax.com/mini_liplay/en/support/howtouse/)
- [Fujifilm FAQ](https://www.instax.com/mini_liplay/en/support/faq/)
- [Sound Print service notice](https://www.instax.com/news/en/mini_liplay_20230718/)
- [Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Drive file resource](https://developers.google.com/workspace/drive/api/reference/rest/v3/files)
- [Drive uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
- [Drive sharing](https://developers.google.com/workspace/drive/api/guides/manage-sharing)
- [Drive resource keys](https://developers.google.com/workspace/drive/api/guides/resource-keys)
- [Drive quota](https://developers.google.com/workspace/drive/api/guides/quotas)
- [Google Identity Services token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [Google OAuth native apps](https://developers.google.com/identity/protocols/oauth2/native-app)
- [OAuth best practices](https://developers.google.com/identity/protocols/oauth2/resources/best-practices)
- [InstantLink reverse engineering](https://wu-hongjun.github.io/InstantLink/development/reverse-engineering/)
- Existing InstaxBLE, instax_api, SwiftMTP and spca-fun research in PROTOCOL.md.

## Firmware-assisted import and legacy Sound Print lookup

The 3.09 report identifies DSCF-numbered WAV sidecar paths, audio start/data/end diagnostics and a repeated DBIndex request field. These are hypotheses for future camera import; same filename stems can repeat and do not prove a matching capture. The import panel inspects RIFF/WAVE metadata without transcoding and displays a filename hint for DSCFnnnn.JPG and DSCFnnnn.WAV. PCM duration is calculated only for consistent format-tag 1 headers. Other audio formats remain manual imports. A malformed or unsupported WAV produces a warning, not proof that it is unplayable; no original bytes are changed.

For an existing owner-owned Sound Print, use the official export feature while available, save the originals, create and confirm a Drive archive, paste the exact legacy HTTPS URL from a QR scanner, confirm it is the same capture and save the local association. The lookup hashes the exact trimmed original URL, stores the capture hash and validated Drive folder URL in AsyncStorage, and opens the Drive folder only after an explicit action. Different archives cannot silently overwrite a mapping. Remove the local mapping to replace it. There is no automatic scan, DNS override, traffic interception, public resolver, or sync. Stored links are not encrypted; private links and association records must not be committed to GitHub. Clear app data or remove the mapping to delete it; clearing app data loses the index. Drive permissions remain effective. Existing printed QR URLs still work exactly as before in ordinary scanners. An expired recording cannot be recovered from the QR alone. Retain independent backups and reprint using the new QR if needed.

A future optional stable link on a user-owned HTTPS domain could allow storage migration by updating an authorized mapping. Do not register lookalike Fujifilm domains or change trust settings. A stable link service needs authentication, access control, revocation, backup, uptime, ownership and privacy design before deployment. Direct Drive links remain the default. See FIRMWARE_3_09_RESEARCH.md.
