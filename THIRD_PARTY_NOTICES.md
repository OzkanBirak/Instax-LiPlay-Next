# Third-party notices

## InstaxBLE

Protocol reference and TypeScript adaptation of framing and status decoding from [javl/InstaxBLE](https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303).

MIT License

Copyright (c) 2023 Jasper van Loenen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## instax-print research acknowledgement

Thanks to splch (https://github.com/splch/instax-print), revision b0d8fa9d645b70160d6d55860d0f71259792aae8, and hermanneduard (https://github.com/javl/InstaxBLE/issues/2#issuecomment-1358929135). No application license was identified at that revision. Only protocol facts and design concepts were referenced; no application source or vendored MozJPEG assets were imported. jSquash is separately Apache-2.0 licensed and is not a dependency here.

## Fujifilm firmware 3.09 research

Official Fujifilm firmware (https://www.instax.com/mini_liplay/en/support/firmware/) was analyzed read-only in the supplied Deep Research report. Documentation records observed identifiers, offsets and independently authored diagnostic helpers; no proprietary binary, extracted resource, decompiled source, pairing material or user media is distributed. Existing community acknowledgements remain applicable.


## Google Sans Flex

Google Sans Flex is supplied by the Expo Google Fonts package
`@expo-google-fonts/google-sans-flex` (0.4.6). The font is distributed
under the SIL Open Font License 1.1; the package is MIT-licensed.
The original license files are included in [docs/licenses](docs/licenses/).
Upstream: https://github.com/googlefonts/googlesans-flex and
https://github.com/expo/google-fonts.

## Photo metadata and location

ExifReader 4.58.0 ([MPL-2.0 license and source](https://github.com/mattiasw/ExifReader)) reads metadata locally. Expo Location 19.0.8 ([MIT license and source](https://github.com/expo/expo/tree/main/packages/expo-location)) requests foreground location only after explicit user action. @noble/hashes 2.5.0 ([MIT license and source](https://github.com/paulmillr/noble-hashes)) uses public SHA-2 and hex entrypoints.
