# Protocol fixtures

No real LiPlay HCI capture has been supplied for these modules. The byte arrays in tests/instaxPacket.test.cjs are synthetic examples based on the pinned InstaxBLE source and must not be described as captured traffic.

Add only redacted, authorized request/response captures with model, hardware revision, firmware, official app version, direction, and operation metadata. Do not include MAC addresses, personal photos or pairing secrets. Keep each transport/session separate.


**HM1 status fixture:** `hm1-status.json` contains only selected exact nonserial read-only packet pairs from the supplied SPP export. The unknown 8010 exchange, personal serial, MACs, timestamps, and full log are intentionally excluded. Pair order is the diagnostic allowlist rather than a claim of complete original session order. See `docs/SPP_CAPTURE.md`.
