# Mini film catalogue artwork

Source: user-provided Fujifilm US catalogue PDF saved 13 December 2026, https://www.fujifilm.com/us/en/consumer/instax/film . Pages 1-3 contain 23 Mini entries: 8 on page 1, 12 on page 2 and 3 before the SQUARE section on page 3. This matches the previous HTML snapshot. All Mini product names, count, order and detail URLs are preserved. SQUARE and WIDE are excluded. Film size 54 x 86 mm, image size 46 x 62 mm, 10 exposures per cartridge.

The embedded original packaging artwork is 600 x 400. Each product now has its own package crop and example-artwork crop, with bounds in source-image pixels. Examples are part of the package illustration, not independent test photographs. Original Fujifilm image links remain the default.

For offline use, install the separately supplied personal artwork ZIP into the repository root. It contains 23 JPEGs in assets/mini-films/ and a replacement src/miniFilmLocalArtwork.ts manifest with static requires. Rebuild the app. Local assets take precedence over official URLs; if local loading fails, the official URL is tried, and failed loads expose Retry image. The default tracked manifest is empty. Do not commit user-installed artwork or a populated manifest referencing absent assets. The image directory is ignored by Git. Copyright in the packaging and examples remains with Fujifilm and other respective rights holders; no open-source image license is asserted. Obtain permission before redistribution.

The unit test checks 23 Mini entries, page counts and crop bounds. Real external CDN availability and visual device rendering are separate from those tests.
