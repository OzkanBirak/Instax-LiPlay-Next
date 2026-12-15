#!/usr/bin/env python3
"""Read-only reproduction of selected firmware report observations; no extraction."""
import argparse
import hashlib
import json
import struct
from pathlib import Path

EXPECTED = "8301ef6d4039f78da1195ad2ae31f64e3a798a432fad3f6905b313bdcb7a8ca2"
PATTERNS = {
    "sunplus_magic": b"SUNP BURN FILE",
    "threadx_mips": b"ThreadX MIPS32_4Kx/GNU Version G4.0c.4.0",
    "service_uuid_reversed": bytes.fromhex("709547822d83473d9e5f81e1d02d5273")[::-1],
    "print_start": b"BTInterface_PrintImageDownloadStartFromAPP",
    "print_end": b"BTInterface_PrintImageDownloadEndFromAPP",
    "print_cancel": b"BTInterface_PrintImageDownloadCancelFromAPP",
    "print_commit": b"BTInterface_PrintImageDownloadPrintFromAPP",
    "audio_start": b"BTInterface_UploadAudioStartFromAPP",
    "audio_data": b"BTInterface_UploadAudioDataFromAPP",
    "audio_end": b"BTInterface_UploadAudioEndFromAPP",
    "live_view": b"BTInterface_LiveViewStartFromAPP",
    "url_address": b"BTInterface_SendUrlUploadAddressToAPP",
    "sound_com": b"https://sound.instax.com/",
    "sound_cn": b"https://sound.instax.cn/",
}
def inspect(path):
    with path.open("rb") as stream:
        data = stream.read(128 * 1024 * 1024 + 1)
    if len(data) > 128 * 1024 * 1024:
        raise ValueError("Input exceeds 128 MiB")
    digest = hashlib.sha256(data).hexdigest()
    offsets = {}
    for name, pattern in PATTERNS.items():
        at, hits = 0, []
        while len(hits) < 128:
            found = data.find(pattern, at)
            if found == -1:
                break
            hits.append(hex(found))
            at = found + len(pattern)
        offsets[name] = hits
    return {
        "bytes": len(data), "sha256": digest,
        "matches_report": len(data) == 58412324 and digest == EXPECTED,
        "sunplus_magic_at_zero": data.startswith(PATTERNS["sunplus_magic"]),
        "header_words_le": {hex(p): hex(struct.unpack_from("<I", data, p)[0])
                            for p in (0x10, 0x18, 0x1c, 0x20, 0x28) if p + 4 <= len(data)},
        "literal_file_offsets_first_128": offsets,
    }
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("firmware", type=Path)
    parser.add_argument("compare", type=Path, nargs="?")
    args = parser.parse_args()
    first = inspect(args.firmware)
    result = {"first": first}
    if args.compare:
        second = inspect(args.compare)
        result.update(second=second, matching_size_and_sha256=(first["bytes"], first["sha256"]) == (second["bytes"], second["sha256"]))
    print(json.dumps(result, indent=2))
if __name__ == "__main__":
    main()
