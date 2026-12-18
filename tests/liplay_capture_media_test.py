"""Synthetic owner-free SPP capture fixtures for the offline research tool."""
import contextlib
import importlib.util
import io
import struct
import tempfile
import unittest
import wave
from pathlib import Path

spec = importlib.util.spec_from_file_location("capture", Path(__file__).resolve().parents[1] / "tools/liplay_capture_media.py")
capture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)

def packet(request, op, payload=b''):
    body = (b'\x41\x62' if request else b'\x61\x42') + struct.pack('>HH', 7 + len(payload), op) + payload
    return body + bytes([(255-sum(body)) % 256])

def media(start, data, index=0):
    seq = [packet(True, start, struct.pack('>I', index)), packet(False, start, b'\0\x02' + struct.pack('>II', len(data), 17))]
    for i, pos in enumerate(range(0, len(data), 17)):
        n = struct.pack('>I', i)
        seq += [packet(True, start+1, n), packet(False, start+1, b'\0' + n + data[pos:pos+17])]
    return seq + [packet(True, start+2), packet(False, start+2, b'\0')]

class CaptureTest(unittest.TestCase):
    def test_media_pair_and_hashes(self):
        buf = io.BytesIO()
        with wave.open(buf, 'wb') as wav:
            wav.setparams((1, 2, 8000, 0, 'NONE', 'not compressed'))
            wav.writeframes(b'\0' * 80)
        snd = buf.getvalue()
        # Synthetic marker-shaped fixture checks byte preservation, not JPEG decoding.
        jpg = b'\xff\xd8\xff' + b'x' * 40 + b'\xff\xd9'
        with tempfile.TemporaryDirectory() as d:
            p = Path(d); tsv = p/'input.tsv'; out = p/'out'
            url = p/'url.txt';url.write_text('https://sound.instax.com/test-only-url\n')
            fragments = [frag for frame in media(0x8101,jpg)+media(0x8104,snd) for frag in (frame[:5],frame[5:])]
            tsv.write_text(''.join(f'{i+1}\t{frag.hex()}\n' for i,frag in enumerate(fragments)))
            log=io.StringIO()
            with contextlib.redirect_stdout(log):
                capture.summarize(tsv, out, url)
            record = out/'record-0'
            self.assertEqual((record/'photo.jpg').read_bytes(),jpg)
            self.assertEqual((record/'sound.wav').read_bytes(),snd)
            self.assertIn('test-only-url',(record/'original-instax-link.txt').read_text())
            self.assertIn('controls',(record/'index.html').read_text())
            self.assertNotIn('test-only-url',log.getvalue())

    def test_bad_checksum_and_incomplete_packet_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'bad.tsv'
            frame=packet(True,0x8101,b'\0'*4)
            p.write_text('1\t'+(frame[:-1]+bytes([frame[-1]^1])).hex()+'\n')
            with self.assertRaisesRegex(ValueError,'checksum'):
                list(capture.packets(p))
            p.write_text('1\t'+frame[:-1].hex()+'\n')
            with self.assertRaisesRegex(ValueError,'Incomplete'):
                list(capture.packets(p))

if __name__=='__main__':
    unittest.main()
