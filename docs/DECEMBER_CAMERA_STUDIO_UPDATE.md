# Camera connection, Gallery and Frame Studio
## Android test checklist (HM1 3.09)
- Settings → Preferences → Auto-connect: On. Pair normally, connect once, leave
  the app foregrounded, power the camera off/on. The app attempts reconnect at
  bounded intervals. A manual Disconnect clears the reconnection target. Never
  replay printing, shutter, or receive actions after an uncertain disconnect.
- Devices → Rename: an optional local nickname, not a Bluetooth device rename.
- Read camera status. Compare the raw battery pair to the camera LCD symbol
  while unplugged, then choose the displayed level. Repeat later at lower
  charge and while charging. Report the pair, LCD indication, charging state and
  firmware; no exact percentage is inferred. Unknown pairs remain uncalibrated.
- Settings → Transfer geotag: Off by default. Enable with foreground permission.
  Transfer a printed photo from the camera or take a remote digital photo, then
  save. Gallery Details labels the phone position at transfer time; the device
  JPEG copy receives EXIF GPS if there is no existing GPS directory. Original
  camera bytes remain untouched. Existing camera GPS has precedence. If location
  is unavailable, save without location. Disable the setting to stop future tags.
- Open an image directly from its thumbnail, before touching controls. Try
  pinch, pan, release one finger, zoom out, then swipe to the next image.
- Frame Studio → Choose device photo or Choose Instax Gallery photo. Import a
  photo separately from sticker assets. Add multiple single-line text labels,
  position/resize/recolor, use handwriting/eraser/undo, and save a preset.
  Save the finished composition separately from the reusable preset.
  Use the shared print editor for filters or physical print review.
- Filter rendering coalesces changes and caches normalized source pixels; full
  resolution output still uses CPU and can take time on older phones.

## Sound and physical shortcuts
Assign and preview all three local shortcut presets in Frame Studio. The
physical camera button write remains blocked until we capture an actual official
app transfer. Prepare one synthetic/high-contrast, owner-made transparent PNG,
assign it to a single physical shortcut in the official app, and verify the
camera button shows it without printing. Capture HCI traffic for this isolated
action; send only operation counts, short control packets, and payload lengths,
not the raw Android bugreport, Bluetooth serials or image content.

Sound Archive creates a local ZIP plus a QR for a user-verified HTTPS playback
or sharing link. Options: Google Drive, Dropbox, OneDrive, Nextcloud, a static
self-hosted audio page, or object storage with a stable public landing URL.
Prefer stable HTTPS landing links; expiring signed URLs make poor permanent
printed QR codes. Users control access and retention. Never put login credentials
in the URL; test the link from an intended recipient's browser. The app does not
upload to custom providers or change existing Fujifilm QR codes. For native
camera sound or camera-generated QR support, capture official app sound transfer
and QR generation separately with synthetic audio; record whether the camera
receives a URL or identifier, without sharing private URLs or credentials.
No firmware modifications or guessed commands are needed.

## Desktop
The responsive web browser matrix runs on Linux and Windows with a single
cross-platform static test server. Linux Electron has the existing read-only
status bridge; Windows does not expose RFCOMM Bluetooth. The web tests validate
UI/fallbacks, not physical Bluetooth or the Electron wrapper. Use the Windows
and Linux workflow results plus a real device test before calling desktop
Bluetooth supported.
