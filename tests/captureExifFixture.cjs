// Synthetic EXIF fixture. It is not a real LiPlay camera capture.
module.exports=function withCaptureExif(jpeg){
  const t=Buffer.alloc(83);
  t.write('II',0,'ascii');t.writeUInt16LE(42,2);t.writeUInt32LE(8,4);
  t.writeUInt16LE(1,8);t.writeUInt16LE(0x8769,10);t.writeUInt16LE(4,12);t.writeUInt32LE(1,14);t.writeUInt32LE(26,18);
  t.writeUInt16LE(2,26);
  t.writeUInt16LE(0x9003,28);t.writeUInt16LE(2,30);t.writeUInt32LE(20,32);t.writeUInt32LE(56,36);
  t.writeUInt16LE(0x9011,40);t.writeUInt16LE(2,42);t.writeUInt32LE(7,44);t.writeUInt32LE(76,48);
  t.write('2024:03:04 05:06:07\0',56,'ascii');t.write('+03:00\0',76,'ascii');
  const payload=Buffer.concat([Buffer.from('Exif\0\0','ascii'),t]);
  const head=Buffer.from([255,225,0,0]);head.writeUInt16BE(payload.length+2,2);
  return Buffer.concat([jpeg.subarray(0,2),head,payload,jpeg.subarray(2)]);
};
