# Handwriting and date stamps

## Input and controls

Open Print Studio > Handwriting & Date Stamp. Enable handwriting and draw on the actual preview. Select a color, brush width (2-24 output pixels), undo the last stroke or clear handwriting. Input coordinates are converted to the canonical 600 x 800 print. Pressure changes stroke thickness; non-pen devices use a constant baseline pressure. Web/Electron receives Pointer Events with pointer capture and coalesced events when available. Windows Ink, Wacom drivers and iPad browser pen input depend on OS/browser support. Android native builds receive MotionEvent tool type, pressure and historical samples via a local Expo module. Pen-only mode ignores non-pen input on these paths. Native iOS and older Android builds use single-touch React Native responder fallback, with force when exposed; pen-only mode is not supported by the fallback. No Wintab, PencilKit, tilt, hardware eraser, or full palm-rejection integration is claimed. Limits: 120 strokes, 1200 points per stroke, 12000 points total. A new photo clears handwriting; pane swap and resize keep committed strokes. Unfinished strokes are cancelled on layout changes.

## Date and time

Enable Date & time stamp. JPEG EXIF DateTimeOriginal is read from the original photo when accessible (existing bounded EXIF reader, 32 MiB limit). Unknown dates are not guessed from modification time. Choose Photo capture time, Current time (frozen on selection), or Manual. The input accepts YYYY-MM-DD HH:mm:ss. Date-only, date + time, and time-only formats use local capture fields and 24-hour time, without implicit timezone conversion. Four date orders/separators and four styles: Retro amber, Classic white, Dark label, Transparent. Transparent defaults to 50 percent opacity, adjustable from 0 to 100 percent. Size choices 14, 21, 28 output pixels high. The custom numerical glyphs use integer print-space cells rather than screen font metrics. Corner coordinates are inside the visible image area after border inset. Full bleed keeps an extra 12-pixel safe inset (24 pixels total including the stamp's existing margin) and avoids an intentional bottom caption overlay. Digital frame retains the earlier image-area placement. If a stamp collides with the sound QR, it moves to another available corner.

## Export

The annotation preview is rendered as SVG over the base composition. On web the final canvas receives a shared RGBA raster pass at exactly 600 x 800. Android/iOS native view-shot captures only the base composition, then PNG decoding and the same raster pass add handwriting and timestamps at output resolution (not scaled from screen pixels). QR is painted last and decoded for verification. Output dimensions do not depend on original photo resolution, device pixel ratio, pane size or posture. Base photo quality still depends on the existing rendering pipeline. No original image file is overwritten. Experimental HM1 3.09 Android direct printing uses this same composition before bounded JPEG encoding and review.

## Tests

Unit tests cover coordinate conversion, pressure, bounds, date parsing/formatting, opacity, QR avoidance and exact output pixels. Android CI compiles the native input module. Chromium smoke test covers mouse handwriting, timestamp activation, changing opacity with the keyboard, pane swap, PNG size and pixel checks for both ink and the 50 percent date overlay. Device testing is still required on S Pen, Windows Ink, Wacom and iPad. Rebuild Android to load the new native module. Native iOS is not a validated release target.

## Sources

- [MDN Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
- [Android MotionEvent](https://developer.android.com/reference/android/view/MotionEvent)
- [Apple Pencil input](https://developer.apple.com/documentation/uikit/handling-input-from-apple-pencil)
- [Expo SVG](https://docs.expo.dev/versions/v54.0.0/sdk/svg/)
- [Expo Slider](https://docs.expo.dev/versions/v54.0.0/sdk/slider/)

## Automatic date source and saving

Photo timing is associated with the selected original rather than the rendered filter output. Explicit LiPlay import reads original JPEG EXIF DateTimeOriginal and requires manual or current-time selection if missing. Device gallery uses picker EXIF and original JPEG EXIF where available; Files and web gallery can supply a file modification date, which is explicitly identified as not verified capture time. Some file providers substitute the current date when modification time is unknown. If no metadata exists, device import time is labeled accordingly. The device camera picker uses EXIF or the local clock when the capture result returns. Sound Archive passes the confirmed capture time and offset from its manifest. Remote Shooting demo records the device clock when the timer completes and enables the date stamp; it is not an actual LiPlay capture. EXIF local clock fields are preserved without timezone conversion. The automatic source label is visible; manual and current-time overrides are never silently replaced by asynchronous EXIF reads. Save Photo uses the existing fully composed 600 x 800 PNG renderer and writes to browser downloads or the native photo library. Share PNG remains available on native platforms if saving is denied. Experimental Android HM1 3.09 direct printing and real remote shooting are available only through their scoped trials. Native save and device camera permissions require a rebuilt app and hardware validation.

When original EXIF is missing, the app can also read the selected gallery asset's creation date using already-granted photo-library access, without asking for broader access. This is labeled as a library date, not verified EXIF. Automatic-stamp exports are blocked while metadata resolution is pending; manual and current-time selection can override the wait. A generation guard prevents old asynchronous reads from modifying a newer photo's timestamp.

The adaptive quality update adds a whole-stroke eraser, recognizes hardware eraser input when exposed by Android MotionEvent or browser Pointer Events, and maps stylus tilt to broader, lighter strokes. The same segment model drives SVG preview and final RGBA rendering. Physical latency, palm rejection and actual pen hardware still require testing. No motion prediction is implemented.

Full bleed is the default 600 × 800 composition with no automatically added white margins. Digital frame is an explicit option that preserves the decorative card/footer; full-bleed captions overlay the photo rather than reserve a blank region. Existing imported white borders are preserved, and a different source aspect ratio can be cropped to fill the printable area. Browser regression tests check full-bleed PNG/JPEG corner colors and the optional white digital frame.
