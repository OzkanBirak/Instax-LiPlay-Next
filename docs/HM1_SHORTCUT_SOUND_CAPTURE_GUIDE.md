# HM1 3.09: physical shortcuts and Sound Print capture guide

This guide uses only your own paired camera, official app and media. The app's local shortcuts and square previews do not yet program the three physical buttons. Do not flash modified firmware or replay the commands below: static analysis establishes packet layouts, not a verified live state machine.

## What the supplied APK and firmware reveal

Static analysis of the supplied Android APK (SHA-256 e4d4922a8db4be041d623e0697bd1c30f38e9a1a82622ceec02b17bdba1ec245) identified these command families from the command enum and corresponding request/response serializers. Firmware 3.09 (SHA-256 8301ef6d4039f78da1195ad2ae31f64e3a798a432fad3f6905b313bdcb7a8ca2) contains custom frame JPEG and DAT paths, large/small frame mask and picture names, DSCF-numbered WAV sidecars and Sound Print HTTPS domains. Neither file nor any official artwork is redistributed.

| Command | APK-derived meaning | Evidence still needed |
|---|---|---|
| 8300 | Start frame download to camera: picture type, slot, frame type, total frames (one byte each), size (BE32) | actual values and dimensions for image and mask |
| 8301 | Frame chunk: BE32 sequence + data | length, format, padding, ACK |
| 8302 | End frame download | behavior on cancellation |
| 8303 / 8304 | Set / read frame name | character encoding, length, slot numbering |
| 8100 | URL upload information / record descriptor | flags, DBIndex, filename, multiple queued records |
| 8101 / 8102 / 8103 | Image start / receive chunks / end | printed-image path already captured; sound image must be checked independently |
| 8104 / 8105 / 8106 | Audio start / receive chunks / end | actual type, byte format, lengths, metadata |
| 8107 / 8110 | URL address exchange / end | direction, parts, whether a server result is required |
| 8108 | Record completion: BE32 DBIndex + flags (image=1, audio=2, address=4, printed image=8) | only printed-image flag 8 on DBIndex 0 has a real captured acknowledgement |

Do not send combined completion flags. Doing so may tell the camera media or a URL was saved when it was not. The printed-photo receiver now uses only the exact captured flag 8 after durably staging the JPEG. Sound remains a separate trial.

## 1. Preparation on Nobara Linux

Connect the phone over USB, enable USB debugging and full Bluetooth HCI snoop logging in Android developer options. If required, toggle Bluetooth off and on to activate the logging. Keep the camera charged. Turn off automatic connection in Next, disconnect and stop Next so that only the official app uses the camera.

Open Terminal and run:

```bash
cd "/run/media/nyxus/2C80B3B980B3883A/instax-research"
adb devices -l
tshark --version
python3 --version
```

Keep the original logs locally: bugreports and snoop files may include unrelated devices, identifiers, private photographs, voices and links. Do not upload them to GitHub. Capture a short session around one deliberate operation.

## 2. Shortcut button captures (no film needed)

1. In the official LiPlay app, connect to the camera and open Shortcut.
2. Start with one of the existing assignments. Note the starting state of buttons 1, 2 and 3. Choose a different frame for physical button 1 using the app's shortcut workflow. Wait until the official app confirms the transfer.
3. On the camera, press the actual first shortcut button. Check that the expected frame appears in live view, then leave the frame without printing. Record whether the thumbnail/name and frame are correct.
4. Immediately capture the report:
   
```bash
adb bugreport 08-shortcuts.zip
```

5. Repeat in a separate report for button 2 with a different design, and then button 3 (use 08-shortcuts-2.zip and 08-shortcuts-3.zip). If the official app accepts an owner-created frame, use it for a separate trial; do not copy bundled copyrighted artwork into Next. Note which assignment you changed and whether the camera itself retained the assignment after reconnecting.

The desired Next workflow is a distinct three-tile assignment view using the current theme: numbered square previews, original or owner-imported frame artwork, assign/replace controls, transfer progress, and a read-back or on-camera confirmation after success. The existing tiles are local only. Device programming must wait for trace-backed layouts and confirmation of all three slots; no guessed writes.

## 3. Sound recording capture

1. Use an existing sound photograph that you own and have not transferred, or create a new sound photograph with a brief test recording (a clap or your voice saying a unique test phrase). Avoid private conversations. If the camera requires a print to create a Sound Print, only use a sheet if you choose to spend it.
2. In the official app use Sound / the normal Sound Print transfer workflow. Follow the camera-side selection instructions, wait for official upload and completion, and note the sequence of screen actions. Do not delete the audio or revoke QR access.
3. If the official app can export the media, save it on the phone. Scan your own printed QR using an ordinary scanner and copy the exact official link into a **local** file named original-instax-link.txt (one line, no credentials; use nano to paste). Do not post the link publicly.
4. Immediately capture:
   
```bash
adb bugreport 09-sound.zip
```

Record whether the app displayed a playable photo/audio pair, whether the original QR opened successfully and whether any sheet was consumed. Keep the official upload in the official app for now; no public, supported Fujifilm upload API has been established. We will not reuse app credentials or bypass HTTPS.

## 4. Extract and scope SPP traffic

Use the following block for a report at a time; set the name to e.g. 08-shortcuts or 09-sound. It extracts the current and rotated HCI log if present and lists the frame numbers of relevant command headers, not media bytes.

```bash
NAME=08-shortcuts
for suffix in "" ".last"; do
  entry="FS/data/log/bt/btsnoop_hci.log$suffix"
  if unzip -Z1 "$NAME.zip" | grep -Fxq "$entry"; then
    file="$NAME$suffix.btsnoop"
    unzip -p "$NAME.zip" "$entry" > "$file"
    echo "===== $file ====="
    tshark -r "$file" -Y 'btspp.data' -T fields -E separator=/t \
      -e frame.number -e frame.time_relative -e btspp.data |
    awk -F '\t' '{
      d=tolower($3); gsub(/:/,"",d); h=substr(d,1,4); op=substr(d,9,4)
      if ((h=="4162" || h=="6142") && (op ~ /^83/ || op ~ /^81/))
        print $1,$2,(h=="4162"?"request":"response"),op
    }'
  fi
done
```

Choose the log containing the action and the first/last relevant frame numbers (start at a complete request, end at the final acknowledgement). If several camera connections or unrelated RFCOMM streams overlap, isolate the camera's connection using Wireshark's connection/DLCI fields. If the action is split across logs or lacks the final ACK, capture a shorter action rather than guessing or concatenating unrelated streams.

Use this block after replacing FIRST and LAST with actual frame numbers and FILE with the appropriate log name. Keep all SPP fragments in the selected interval, including those that do not contain an opcode header.

```bash
FILE=08-shortcuts.last.btsnoop
FIRST=1234  # replace
LAST=5678   # replace
tshark -r "$FILE" \
  -Y "btspp.data && frame.number >= $FIRST && frame.number <= $LAST" \
  -T fields -E separator=/t -E occurrence=f \
  -e frame.number -e btspp.data > "$NAME-spp.tsv"
python3 "$HOME/Instax-LiPlay-Next-linux/tools/liplay_capture_media.py" "$NAME-spp.tsv"
```

The tool validates framing, checksums, matching replies, and sequence/length for the known media-start/chunk shape. Its default output is control lengths, indices, signatures and hashes (no raw media or URLs). Send that summary and the exact button/action performed. If the parser refuses an unknown layout, send the error and command summary; don't force it to decode. This is an experimental offline parser and does not send Bluetooth packets.

## 5. Archive your own sound/photo pair

For a single complete sound-record capture, repeat the scoped export with NAME=09-sound and run:

```bash
python3 "$HOME/Instax-LiPlay-Next-linux/tools/liplay_capture_media.py" \
  09-sound-spp.tsv --extract 09-archive --url-file original-instax-link.txt
```

Omit --url-file if you have not scanned the QR. Use a new output directory; no overwriting. The tool retains exact bytes in per-record folders, includes SHA-256 and captured index in manifest.json, stores the original URL in original-instax-link.txt when supplied or unambiguously captured, and creates an index.html playback page when both JPEG and RIFF/WAVE signatures are recognized. Unknown media stays as .bin; don't relabel it or guess the codec. A signature alone does not guarantee that the decoder supports a file. Verify the image and listen to the audio, and confirm they refer to the same capture before sharing. A session DBIndex does not establish a durable camera UID. Generated playback pages use a tap-to-play audio control because browsers can block autoplay.

Keep a local backup of every original and manifest. If audio or the URL were exchanged only over HTTPS, a Bluetooth trace cannot recover that content; use the official export or ask Fujifilm for supported access to your material.

### Cloud and QR options

- **Official Fujifilm:** Use the normal official upload so the original camera-produced QR works. Save the scanned original link in the local archive. The existing camera-produced QR is a URL under Fujifilm's domain; the owner of that domain controls it. Next cannot redirect existing camera QR codes to another service, nor is arbitrary URLs on the camera confirmed.
- **Dedicated HTTPS website:** Copy a reviewed record folder (including index.html, photo, audio, manifest and, if desired, the original-link text file) to a provider you control. A static site, your own server, or an object store with an HTTPS website frontend is enough; use a stable, hard-to-guess record URL, test it from another device and keep a backup. Public URLs are accessible to people who obtain them. Do not publish private or third-party media or a private original link without permission.
- **Google Drive:** Next's Sound Archive already supports manual Drive backup and optional browser authorization for user-owned archives. Drive shares files/folders; it is not a custom autoplay site. For a one-page memory experience, prefer a dedicated HTTPS page.
- **New QR prints:** Use your dedicated page URL as a new QR in Next's print editor, and verify the printed QR with a second phone. Keep a quiet zone, high contrast and sufficient physical size. You may also share the dedicated link separately from existing original-camera QR prints. Both links can coexist in the archive, but the original QR won't magically point to the dedicated page.

Future native upload integration requires a documented or explicitly authorized server interface. We can build a separate configurable upload provider (S3-compatible, user server, or Drive), keep credentials in platform secure storage, and make upload/sharing opt-in. Do not publish real credentials or private URLs in capture summaries, repository or public logs.

References: [Fujifilm LiPlay how to use](https://instax.com/mini_liplay/en/support/howtouse/), [official manual](https://instax.com/mini_liplay/en/support/manual/), [existing Sound Archive design](SOUND_ARCHIVE.md), [firmware research](FIRMWARE_3_09_RESEARCH.md).
