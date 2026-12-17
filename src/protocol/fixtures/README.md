# Protocol fixtures

Most byte arrays in tests/instaxPacket.test.cjs are synthetic examples based on the pinned InstaxBLE source or APK research. The two specifically named HM1 fixtures contain narrowly selected capture-backed evidence only; synthetic data is explicitly labeled.

Add only redacted, authorized request/response captures with model, hardware revision, firmware, official app version, direction, and operation metadata. Do not include MAC addresses, personal photos or pairing secrets. Keep each transport/session separate.


**HM1 status fixture:** `hm1-status.json` contains only selected exact nonserial read-only packet pairs from the supplied SPP export. The unknown 8010 exchange, personal serial, MACs, timestamps, and full log are intentionally excluded. Pair order is the diagnostic allowlist rather than a claim of complete original session order. See `docs/SPP_CAPTURE.md`.

**HM1 preview fixture:** `hm1-preview.json` contains exact 8200/8201 busy/8202 control pairs and aggregate metadata from an owner-authorized official-app capture. Its 160 × 120 JPEG is a generated checkerboard, not camera imagery. No original preview pixels, serials, device addresses or full packet logs are committed. See `docs/REMOTE_SHOOTING.md`.

**HM1 shutter fixture:** `hm1-shutter.json` contains exact control request/reply pairs from the owner-authorized official-app shutter/post-view trace, data-response lengths and aggregate metadata. The 800 × 600 JPEG is an independently generated abstract geometric test pattern, not the owner's photograph. No original image data or raw trace is committed.

**HM1 flash fixture:** `hm1-flash.json` contains the three distinct captured 8000 requests and success ACKs; timer and reserved bytes are all zero. Flash mode labels follow the prior APK mapping, and physical flash behavior requires a Next hardware test. No nonzero timer, raw trace, identifying values, or personal media are included.

**HM1 Direct Printing fixture:** `hm1-print.json` contains exact redacted control request/reply pairs, six indexed chunk acknowledgements, and aggregate image and timing metadata from the owner's successful official-app Classic SPP print. No captured JPEG bytes, packet payloads containing pixels, serials, raw logs or device identifiers are included. Protocol tests construct separate synthetic structural JPEG bytes; Android decodes its own prepared images before upload. See `docs/DIRECT_PRINT.md`.
