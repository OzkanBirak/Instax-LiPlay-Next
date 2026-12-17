#!/usr/bin/env python3
"""LiPlay HM1 read-only RFCOMM diagnostic for Linux/BlueZ. No camera mutations."""
import argparse
import os
import json
import re
import socket
import struct
import subprocess
import sys
import time
from pathlib import Path

QUERIES = [(0, None), (1, 0), (1, 1), (1, 3), (1, 4), (1, 5),
           (2, 0), (2, 2), (2, 3), (2, 1), (2, 4)]
SPP_UUID = "00001101-0000-1000-8000-00805f9b34fb"

def packet(op, selector):
    data = b"" if selector is None else bytes([selector])
    body = b"Ab" + struct.pack(">HH", 7 + len(data), op) + data
    return body + bytes([(255 - sum(body)) & 255])

def parse_response(frame, op, selector):
    if (len(frame) < 8 or frame[:2] != b"aB"
            or int.from_bytes(frame[2:4], "big") != len(frame)
            or int.from_bytes(frame[4:6], "big") != op
            or sum(frame) % 256 != 255):
        raise ValueError("Unexpected response framing, opcode or checksum.")
    v = frame[6:-1]
    if v[0] != 0 or (selector is not None and (len(v) < 2 or v[1] != selector)):
        raise ValueError("Unexpected response status or selector.")
    expected = 9 if op == 0 else (12 if selector == 0 else 6 if selector == 1 else 10)
    if op == 1:
        if len(v) < 4 or v[2] != len(v) - 3 or v[2] > 32 or any(not 32 <= b <= 126 for b in v[3:]):
            raise ValueError("Invalid device information text.")
    elif len(v) != expected:
        raise ValueError("Unexpected response length.")
    return v

def run_session(exchange):
    results = {}
    for op, selector in QUERIES:
        v = parse_response(exchange(packet(op, selector)), op, selector)
        if op == 1 and selector == 0 and v[3:] != b"FUJIFILM":
            raise ValueError("Unrecognized camera manufacturer.")
        if op == 1 and selector == 1 and v[3:] != b"HM1":
            raise ValueError("Camera differs from captured HM1 model.")
        results[op, selector] = v
    image, battery, printer = [results[2, i] for i in (0, 1, 2)]
    width, height = struct.unpack(">HH", image[2:6])
    limit = int.from_bytes(image[8:12], "big")
    if not width or not height or not limit or (printer[2] & 15) > 10:
        raise ValueError("Unexpected camera status values.")
    return dict(manufacturer=results[1, 0][3:].decode("ascii"),
                model=results[1, 1][3:].decode("ascii"),
                firmware=results[1, 5][3:].decode("ascii"),
                imageWidth=width, imageHeight=height, reportedImageLimit=limit,
                batteryStateCode=battery[2], batteryLevelCode=battery[3],
                printerFlags=printer[2], filmRemainingCandidate=printer[2] & 15)

def read_exact(sock, count, deadline):
    result = bytearray()
    while len(result) < count:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("Camera status response timed out.")
        sock.settimeout(remaining)
        chunk = sock.recv(count - len(result))
        if not chunk:
            raise ConnectionError("Camera closed RFCOMM socket.")
        result.extend(chunk)
    return bytes(result)

def require_paired_spp(address, channel):
    result = subprocess.run(["bluetoothctl", "info", address], capture_output=True,
                            text=True, timeout=5, check=False, env={**os.environ, "LC_ALL": "C"})
    info = result.stdout
    if result.returncode or not re.search(r"^\s*Paired:\s+yes\s*$", info, re.M):
        raise ValueError("Pair the camera normally using BlueZ first.")
    if SPP_UUID not in info.lower():
        raise ValueError("BlueZ has not reported the standard SPP service; verify SDP before proceeding.")
    if not re.search(r"^\s*(Name|Alias):.*(?:INSTAX|LIPLAY)", info, re.I | re.M):
        raise ValueError("Selected paired device is not named Instax/LiPlay.")
    # Verify that the selected server channel belongs to an SPP service record.
    sdp = subprocess.run(["sdptool", "browse", address], capture_output=True,
                         text=True, timeout=8, check=False, env={**os.environ, "LC_ALL": "C"})
    records = re.split(r"\n\s*\n", sdp.stdout)
    matches = [record for record in records
               if re.search(r'\(0x1101\)', record, re.I)
               and re.search(r'"RFCOMM"\s*\(0x0003\)\s*\n\s*Channel:\s*' + str(channel) + r'\s*(?:\n|$)', record, re.I)]
    if sdp.returncode or not matches:
        raise ValueError("Could not verify the selected SPP server channel through SDP.")

def live(address, channel):
    require_paired_spp(address, channel)
    # Linux Bluetooth security medium: require an encrypted RFCOMM link.
    # Use the ordinary paired connection; never request insecure sockets.
    with socket.socket(socket.AF_BLUETOOTH, socket.SOCK_STREAM, socket.BTPROTO_RFCOMM) as sock:
        sock.setsockopt(getattr(socket, "SOL_BLUETOOTH", 274), getattr(socket, "BT_SECURITY", 4),
                        struct.pack("BB", 2, 0))
        sock.settimeout(6)
        sock.connect((address, channel))
        def exchange(request):
            sock.settimeout(4)
            sock.sendall(request)
            deadline = time.monotonic() + 4
            header = read_exact(sock, 4, deadline)
            size = int.from_bytes(header[2:4], "big")
            if header[:2] != b"aB" or not 8 <= size <= 64:
                raise ValueError("Unexpected response header/size.")
            return header + read_exact(sock, size - 4, deadline)
        return run_session(exchange)

def self_test():
    path = Path(__file__).resolve().parents[1] / "src/protocol/fixtures/hm1-status.json"
    pairs = iter(json.loads(path.read_text())["pairs"])
    def exchange(request):
        pair = next(pairs)
        if request.hex() != pair["request"]:
            raise ValueError("Fixture request mismatch.")
        return bytes.fromhex(pair["response"])
    s = run_session(exchange)
    if s != dict(manufacturer="FUJIFILM", model="HM1", firmware="3.09",
                 imageWidth=600, imageHeight=800, reportedImageLimit=153600,
                 batteryStateCode=2, batteryLevelCode=8, printerFlags=37, filmRemainingCandidate=5):
        raise ValueError("Fixture decoded incorrectly.")
    return s

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--address", help="Locally paired camera address")
    parser.add_argument("--channel", type=int, help="SPP server channel confirmed by SDP (1–30)")
    parser.add_argument("--self-test", action="store_true", help="Decode fixture offline; no Bluetooth.")
    args = parser.parse_args()
    if args.self_test:
        if args.address or args.channel is not None:
            parser.error("Self-test does not take an address or channel.")
        result = self_test()
    else:
        if not args.address or not re.fullmatch(r"(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}", args.address):
            parser.error("Specify a valid paired Bluetooth address.")
        if not args.channel or not 1 <= args.channel <= 30:
            parser.error("Specify the SDP-confirmed RFCOMM server channel (1–30).")
        result = live(args.address, args.channel)
    print(json.dumps(result))

if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        print("Status read failed: " + str(exc), file=sys.stderr)
        sys.exit(1)
