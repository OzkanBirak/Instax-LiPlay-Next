#!/usr/bin/env python3
"""Inspect owner-exported, camera-only SPP TSV. Offline, no network or device writes.
Default output excludes raw media, URLs, and serials. Explicit --extract retains
validated media in a private folder; this is not a general camera database parser.
"""
import argparse, hashlib, html, json, re, struct
from pathlib import Path
from urllib.parse import urlsplit

MAX_BYTES = 32 * 1024 * 1024
SOUND_URL = re.compile(rb"https://sound\.instax\.(?:com|cn)/[A-Za-z0-9._~!$&'()*+,;=:@%/?#-]+")
NAMES = {0x8100:'record info',0x8101:'image start',0x8102:'image data',0x8103:'image end',
         0x8104:'audio start',0x8105:'audio data',0x8106:'audio end',0x8107:'URL address',
         0x8108:'completion flags',0x8110:'URL address end',0x8300:'frame start',
         0x8301:'frame data',0x8302:'frame end',0x8303:'frame name',0x8304:'read frame name'}
def digest(b): return hashlib.sha256(b).hexdigest()
def packets(path):
    pending=bytearray(); first=None
    if path.stat().st_size>128*1024*1024: raise ValueError('TSV exceeds 128 MiB; isolate one short session.')
    with path.open(encoding='utf-8') as f:
        for line in f:
            fields=line.rstrip('\r\n').split('\t')
            if not fields or not fields[0].isdigit(): continue
            if len(fields)!=2: raise ValueError('Expected frame.number and btspp.data only.')
            frame=int(fields[0])
            if not fields[1]: continue
            chunk=bytes.fromhex(fields[1].replace(':',''))
            if not pending: first=frame
            pending.extend(chunk)
            while len(pending)>=4:
                if pending[:2] not in (b'\x41\x62',b'\x61\x42'): raise ValueError(f'Framing mismatch at {frame}; isolate the camera connection and start at a packet boundary.')
                n=int.from_bytes(pending[2:4],'big')
                if n<7: raise ValueError(f'Invalid length at {frame}')
                if len(pending)<n: break
                pkt=bytes(pending[:n]);del pending[:n]
                if sum(pkt)&255!=255: raise ValueError(f'Invalid checksum at {frame}')
                yield first,frame,pkt[:2]==b'\x41\x62',int.from_bytes(pkt[4:6],'big'),pkt[6:-1]
                first=frame
    if pending: raise ValueError('Incomplete final packet; export a slightly longer capture.')
def is_wave(data):
    if len(data)<12 or data[:4]!=b'RIFF' or data[8:12]!=b'WAVE' or int.from_bytes(data[4:8],'little')+8!=len(data): return False
    pos=12;fmt=False;audio=False
    while pos<len(data):
        if pos+8>len(data): return False
        tag=data[pos:pos+4];n=int.from_bytes(data[pos+4:pos+8],'little');pos+=8+n+(n%2)
        if pos>len(data): return False
        fmt|=tag==b'fmt ' and n>=16;audio|=tag==b'data' and n>0
    return fmt and audio
def is_jpeg(data):
    return len(data)>=4 and data.startswith(b'\xff\xd8\xff') and data.endswith(b'\xff\xd9')
def summarize(path, out=None, url_file=None):
    pending=None; active=None; records={}; urls={}; counts={}
    for first,last,req,op,p in packets(path):
        if op not in NAMES: continue
        direction='request' if req else 'response'
        key=f'{op:04x} {direction}';counts[key]=counts.get(key,0)+1
        # Never print audio, image or frame chunks; control payload for start is
        # useful for learning layout, not permission to transmit.
        if req:
            if pending: raise ValueError(f'Unmatched prior request before frame {first}')
            pending=(op,p)
            if op==0x8300 and len(p)==8: print(f'{first}: frame start pictureType={p[0]} slot={p[1]} maskType={p[2]} totalFrames={p[3]} byteSize={int.from_bytes(p[4:],"big")}')
            elif op==0x8301 and len(p)>=4: print(f'{first}: frame chunk index={int.from_bytes(p[:4],"big")} bytes={len(p)-4}')
            elif op in (0x8303,0x8304): print(f'{first}: frame name command payloadBytes={len(p)} (name redacted)')
            elif op==0x8108 and len(p)==5: print(f'{first}: completion index={int.from_bytes(p[:4],"big")} flags=0x{p[4]:02x}')
            continue
        if not pending or pending[0]!=op: raise ValueError(f'Unmatched response at {first}')
        _,rq=pending;pending=None
        if not p or p[0]!=0: raise ValueError(f'Non-success camera response {op:04x} at {first}')
        if op in (0x8101,0x8104):
            if active or len(rq)!=4 or len(p)!=10: raise ValueError('Unexpected media start layout.')
            index=int.from_bytes(rq,'big');kind='photo' if op==0x8101 else 'audio'
            typ=p[1];size,chunk=struct.unpack('>II',p[2:10])
            if not (0<size<=MAX_BYTES and 0<chunk<=65523): raise ValueError('Media bounds invalid.')
            active={'index':index,'kind':kind,'type':typ,'size':size,'chunk':chunk,'next':0,'data':bytearray()}
            print(f'{first}: {kind} start index={index} type={typ} bytes={size} chunk={chunk}')
        elif op in (0x8102,0x8105):
            if not active or active['kind']!=('photo' if op==0x8102 else 'audio') or len(rq)!=4 or len(p)<5: raise ValueError('Unexpected media chunk.')
            idx=int.from_bytes(rq,'big')
            if idx!=active['next'] or p[1:5]!=rq: raise ValueError('Missing/out-of-order media chunk.')
            left=active['size']-len(active['data']);need=min(active['chunk'],left)
            if need<=0 or len(p)-5!=need: raise ValueError('Media chunk does not match negotiated length.')
            active['data'].extend(p[5:]);active['next']+=1
        elif op in (0x8103,0x8106):
            if not active or active['kind']!=('photo' if op==0x8103 else 'audio') or len(active['data'])!=active['size']: raise ValueError('Incomplete media at end.')
            media=bytes(active['data']);key=active['index'];kind=active['kind'];rec=records.setdefault(key,{})
            if kind in rec and rec[kind]!=media: raise ValueError('Multiple distinct media for the same session index; isolate one record.')
            rec[kind]=media;print(f'{first}: {kind} complete index={key} sha256={digest(media)} signature={"JPEG" if is_jpeg(media) else "RIFF/WAVE" if is_wave(media) else "unknown"}')
            active=None
        elif op==0x8107:
            # APK response contains URL part number, total, length and bytes.
            # Only an exact single complete URL is exported; multipart requires capture evidence.
            if len(rq)==4 and len(p)>=4 and p[2]==1 and len(p)==4+p[3] and SOUND_URL.fullmatch(p[4:]):
                index=int.from_bytes(rq,'big');url=p[4:].decode('ascii')
                if index in urls and urls[index]!=url: raise ValueError('Conflicting URL for same session index.')
                urls[index]=url; print(f'{first}: original Sound Print URL observed (redacted, SHA-256 {digest(p[4:])})')
            else: print(f'{first}: URL response length {len(p)}; no full URL exported')
        elif op==0x8300: print(f'{first}: frame start success; reply bytes={len(p)}')
        elif op in (0x8302,0x8303,0x8304,0x8110): print(f'{first}: {NAMES[op]} success; reply bytes={len(p)}')
    if pending or active: raise ValueError('Incomplete scoped transaction; no media exported.')
    print(json.dumps(counts,indent=2,sort_keys=True))
    if not out: return
    # Optional scanned original link supplied by the owner, never guessed.
    scanned=None
    if url_file:
        raw=url_file.read_bytes().strip()
        if not SOUND_URL.fullmatch(raw): raise ValueError('Expected an original sound.instax.com/cn HTTPS URL in the file.')
        if len(records)!=1: raise ValueError('Use one record when supplying a scanned link.')
        scanned=raw.decode('ascii')
    out.mkdir(parents=True,exist_ok=False,mode=0o700)
    for index,rec in records.items():
        folder=out/f'record-{index}';folder.mkdir(mode=0o700)
        image=rec.get('photo');sound=rec.get('audio')
        meta={'sessionIndex':index,'pairing':'same captured DBIndex in this isolated session','media':{}}
        if image:
            name='photo.jpg' if is_jpeg(image) else 'photo.bin';(folder/name).write_bytes(image);meta['media']['photo']={'file':name,'sha256':digest(image)}
        if sound:
            name='sound.wav' if is_wave(sound) else 'sound.bin';(folder/name).write_bytes(sound);meta['media']['audio']={'file':name,'sha256':digest(sound)}
        url=scanned or urls.get(index)
        if url:
            (folder/'original-instax-link.txt').write_text(url+'\n',encoding='utf-8');meta['originalLink']='original-instax-link.txt'
        (folder/'manifest.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
        if image and sound and is_jpeg(image) and is_wave(sound):
            link='<p><a href="original-instax-link.txt">Original Instax link (text file)</a></p>' if url else ''
            (folder/'index.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sound memory</title><style>body{background:#201b22;color:#fff;font:16px system-ui;margin:24px auto;padding:12px;max-width:540px;text-align:center}img{max-width:100%;border:12px solid white;border-bottom-width:32px;box-sizing:border-box;border-radius:12px}audio{width:100%;margin-top:18px}a{color:#f8b8ca}</style><h1>A sound memory</h1><img src="photo.jpg" alt="Shared photograph"><audio controls preload="metadata" src="sound.wav"></audio><p>Tap play to hear the memory.</p>'+link+'</html>',encoding='utf-8')
    print('Local export only. Review consent and privacy before publishing; no media uploaded.')
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('tsv',type=Path);p.add_argument('--extract',type=Path,help='new private output directory');p.add_argument('--url-file',type=Path,help='owner-scanned original URL; only one record')
    a=p.parse_args()
    if a.url_file and not a.extract: p.error('--url-file requires --extract')
    try:summarize(a.tsv,a.extract,a.url_file)
    except (ValueError,OSError) as exc:p.exit(1,f'Error: {exc}\n')
if __name__=='__main__':main()
