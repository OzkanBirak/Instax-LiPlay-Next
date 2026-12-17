# Adaptive workspace and foldable devices

Compact windows (below 600 logical units of editor width) use a scrolling editor. Medium and expanded windows at least 600 wide and 260 high use a persistent 3:4 print preview and independently scrolling tools. A neon center swap button reverses panes. A navigation rail appears for windows at least 1100 wide and 420 high, except when a fold is reported. Home uses two columns where space permits.

Tabletop (Galaxy Z Flip Flex mode): a horizontal HALF_OPENED or separating FoldingFeature places the preview above the fold and the editing tools below. Book (Galaxy Z Fold): a vertical folding feature, including a reported flat inner crease, places the preview on the left and tools on the right by default. The swap button sits beside the center fold, not on an occluding hinge. If no fold feature is reported, the unfolded inner display uses width-based splitting.

Outside the editor, separating folds use the larger unobstructed pane. Flat screens use wider content. System safe areas and rotation are handled at the root. Fold bounds are converted from window pixels into measured root logical units. Stale measurements are rejected after resizing. No model-name or private Samsung API is used. Native listeners are removed on detach. On web, desktop and native builds without the module, only window-size adaptation is possible.

Photo, filter, caption, stickers, frame presets and QR state are shared across layouts. Frame and sticker tools are available inline. Swapping does not change composition state; the export remains 600 x 800. Full bleed and optional Digital frame use shared print-space geometry across preview and export; the default image region fills the entire canvas. The browser regression checks both edge pixels and preview bounds. The native path still resamples the visible preview, so pixel-for-pixel equivalence across device densities is not asserted.

## Validation

Automated tests cover breakpoints, stale bounds, horizontal and vertical hinge geometry, swap order, preview fit and registration. Android CI compiles the native observer alongside the existing keyboard receiver. The Responsive Web Smoke Test exports the production web bundle and uses Chromium to check desktop/tablet pane positions, swapping, 390/320-wide compact layouts, retained caption and 600 x 800 download dimensions. This does not emulate a physical fold or validate native drawing. Rebuild Android for native posture events. Physical tests remain required: Z Flip7 flat/half-open/rotated; Z Fold7 cover, unfolded and book posture; swap repeatedly with filters and stickers active; rotation and IME changes; tablet portrait/landscape; desktop resizing; accessibility and 600 x 800 PNG/QR output. System pickers and modal dialogs are platform-managed and not yet verified for hinge placement.

## Sources

- [Android adaptive window size classes](https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes)
- [Android fold-aware layouts](https://developer.android.com/develop/adaptive-apps/guides/foldables/make-your-app-fold-aware)
- [AndroidX WindowManager](https://developer.android.com/jetpack/androidx/releases/window)

The Tier 1 audit extends medium navigation and remote demo posture behavior, adds scroll restoration per destination/pane within the mounted workspace, and increases core touch targets. See ANDROID_ADAPTIVE_QUALITY.md for remaining device gates; no claim of full compliance is made.
