package dev.instax.keyboard

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Movie
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Rect
import android.net.Uri
import java.io.ByteArrayOutputStream
import java.io.File
import kotlin.math.max
import kotlin.math.min

/** Bounded offline conversion. No proprietary sticker assets are embedded. */
internal object StickerFrames {
  private const val MAX_ANIM_SIDE = 1024
  private const val MAX_FRAMES = 120
  private const val MAX_SAMPLES = 8
  private const val MAX_DURATION = 15000
  private const val SIDE = 512

  private fun u8(b: ByteArray, p: Int) = b[p].toInt() and 255
  private fun u24(b: ByteArray, p: Int) = u8(b,p) or (u8(b,p+1) shl 8) or (u8(b,p+2) shl 16)
  private fun u32(b: ByteArray, p: Int): Long = u24(b,p).toLong() or (u8(b,p+3).toLong() shl 24)
  private fun tag(b: ByteArray,p: Int) = String(b,p,4,Charsets.US_ASCII)
  private fun checkSize(w: Int,h: Int,limit: Int) {
    require(w in 1..limit && h in 1..limit && w.toLong()*h <= 16_000_000L) { "Sticker image dimensions exceed the limit." }
  }
  private fun entry(file: File,name: String,time: Int): Map<String,Any> {
    require(file.length() in 1..(8L*1024*1024)) { "Prepared frame exceeds the image limit." }
    return mapOf("uri" to Uri.fromFile(file).toString(),"name" to name,"size" to file.length().toInt(),"timeMs" to time)
  }
  private fun writeFrame(bitmap: Bitmap,dir: File,index: Int,time: Int): Map<String,Any> {
    val out = Bitmap.createBitmap(SIDE,SIDE,Bitmap.Config.ARGB_8888)
    try {
      val ratio = SIDE.toFloat()/max(bitmap.width,bitmap.height)
      val w = max(1,(bitmap.width*ratio).toInt())
      val h = max(1,(bitmap.height*ratio).toInt())
      val x=(SIDE-w)/2; val y=(SIDE-h)/2
      Canvas(out).drawBitmap(bitmap,null,Rect(x,y,x+w,y+h),Paint(Paint.FILTER_BITMAP_FLAG))
      val file=File(dir,"frame-"+index+".png")
      file.outputStream().use { require(out.compress(Bitmap.CompressFormat.PNG,100,it)) { "Could not encode sticker frame." } }
      return entry(file,"Keyboard frame "+(index+1)+".png",time)
    } finally { out.recycle() }
  }

  fun prepare(input: File,dir: File): List<Map<String,Any>> {
    val bytes=input.readBytes()
    require(bytes.size>=12) { "Keyboard image is too short." }
    if (tag(bytes,0)=="RIFF" && tag(bytes,8)=="WEBP") {
      val parsed=parseWebp(bytes)
      if (parsed.frames.isNotEmpty()) return webpFrames(bytes,parsed,dir)
      return still(input,bytes,"webp")
    }
    if (String(bytes,0,6,Charsets.US_ASCII) in listOf("GIF87a","GIF89a")) return gifFrames(bytes,dir)
    if (u8(bytes,0)==0x89 && tag(bytes,1).startsWith("PNG")) return still(input,bytes,"png")
    if (u8(bytes,0)==255 && u8(bytes,1)==216) return still(input,bytes,"jpeg")
    throw IllegalArgumentException("Unsupported keyboard image. Use PNG, JPEG, GIF or WebP.")
  }

  private fun still(input: File,bytes: ByteArray,format: String): List<Map<String,Any>> {
    val options=BitmapFactory.Options().apply { inJustDecodeBounds=true }
    BitmapFactory.decodeByteArray(bytes,0,bytes.size,options)
    checkSize(options.outWidth,options.outHeight,4096)
    // Leave still-file bytes intact for existing signature checking, alpha-preserving normalization and hashing.
    return listOf(entry(input,"Keyboard sticker."+format,0))
  }

  @Suppress("DEPRECATION")
  private fun gifFrames(bytes: ByteArray,dir: File): List<Map<String,Any>> {
    // Validate logical canvas before native decoding, cap duration and sampled outputs.
    val w=u8(bytes,6) or (u8(bytes,7) shl 8)
    val h=u8(bytes,8) or (u8(bytes,9) shl 8)
    checkSize(w,h,MAX_ANIM_SIDE)
    // Bound frame count and verify image descriptors before invoking the native GIF decoder.
    var pos=13
    if (u8(bytes,10) and 128 != 0) pos+=3*(1 shl ((u8(bytes,10) and 7)+1))
    var count=0
    fun blocks(start: Int): Int {
      var p=start
      while(p<bytes.size){val n=u8(bytes,p++);if(n==0)return p;require(n<=bytes.size-p){"Truncated GIF block."};p+=n}
      throw IllegalArgumentException("Truncated GIF.")
    }
    var ended=false
    while(pos<bytes.size){
      when(u8(bytes,pos++)){
        0x3b->{ended=true;break}
        0x21->{require(pos<bytes.size);pos=blocks(pos+1)}
        0x2c->{
          require(pos+9<=bytes.size && ++count<=MAX_FRAMES){"GIF exceeds the frame limit."}
          fun word(p:Int)=u8(bytes,p) or (u8(bytes,p+1) shl 8)
          val x=word(pos);val y=word(pos+2);val fw=word(pos+4);val fh=word(pos+6)
          require(fw>0&&fh>0&&x+fw<=w&&y+fh<=h){"Invalid GIF frame dimensions."}
          val flags=u8(bytes,pos+8);pos+=9
          if(flags and 128 != 0)pos+=3*(1 shl ((flags and 7)+1))
          require(pos<bytes.size);pos=blocks(pos+1)
        }
        else->throw IllegalArgumentException("Invalid GIF block.")
      }
    }
    require(ended&&count>0){"Incomplete GIF."}
    val movie=Movie.decodeByteArray(bytes,0,bytes.size) ?: throw IllegalArgumentException("GIF decoding is unavailable on this device.")
    checkSize(movie.width(),movie.height(),MAX_ANIM_SIDE)
    val duration=movie.duration()
    require(duration in 0..MAX_DURATION){"Animation exceeds 15 seconds."}
    val n=if(duration<=1||count==1)1 else min(MAX_SAMPLES,count)
    val bitmap=Bitmap.createBitmap(movie.width(),movie.height(),Bitmap.Config.ARGB_8888)
    try {
      return (0 until n).map { i ->
        val time=if(n==1)0 else i*(duration-1)/(n-1)
        movie.setTime(time);bitmap.eraseColor(Color.TRANSPARENT);movie.draw(Canvas(bitmap),0f,0f)
        writeFrame(bitmap,dir,i,time)
      }
    } finally { bitmap.recycle() }
  }

  private data class Frame(val x:Int,val y:Int,val w:Int,val h:Int,val duration:Int,val flags:Int,val start:Int,val end:Int)
  private data class Webp(val width:Int,val height:Int,val background:Int,val frames:List<Frame>)
  private fun parseWebp(bytes:ByteArray):Webp {
    require(u32(bytes,4)+8==bytes.size.toLong()){"Invalid WebP size."}
    var w=0;var h=0;var animated=false;var background=Color.TRANSPARENT;var animHeader=false
    val frames=mutableListOf<Frame>()
    var p=12
    while(p+8<=bytes.size){
      val n=u32(bytes,p+4);val d=p+8
      require(n<=bytes.size-d){"Truncated WebP chunk."}
      val end=d+n.toInt()
      when(tag(bytes,p)){
        "VP8X"->{require(n==10L);animated=u8(bytes,d) and 2 !=0;w=1+u24(bytes,d+4);h=1+u24(bytes,d+7)}
        "ANIM"->{require(n==6L);animHeader=true;background=Color.argb(u8(bytes,d+3),u8(bytes,d+2),u8(bytes,d+1),u8(bytes,d))}
        "ANMF"->{
          require(animated&&animHeader&&n>=24&&frames.size<MAX_FRAMES){"Invalid or oversized animated WebP."}
          checkSize(w,h,MAX_ANIM_SIDE)
          val frame=Frame(2*u24(bytes,d),2*u24(bytes,d+3),1+u24(bytes,d+6),1+u24(bytes,d+9),max(1,u24(bytes,d+12)),u8(bytes,d+15),d+16,end)
          require(frame.flags and 0xfc==0 && frame.x+frame.w<=w && frame.y+frame.h<=h){"Invalid WebP frame bounds."}
          // Validate nested padded chunks. Only image bitstreams and alpha are permitted.
          var sub=frame.start;var imageCount=0;var alphaCount=0
          while(sub+8<=end){
            val length=u32(bytes,sub+4);val type=tag(bytes,sub)
            require(length<=end-sub-8 && type in listOf("VP8 ","VP8L","ALPH")){"Invalid WebP frame data."}
            if(type=="ALPH")alphaCount++ else imageCount++
            sub+=8+length.toInt()+(length.toInt() and 1)
          }
          require(sub==end&&imageCount==1&&alphaCount<=1){"Invalid WebP frame payload."}
          frames.add(frame)
        }
      }
      p=end+(n.toInt() and 1)
    }
    require(p==bytes.size&&(!animated||frames.isNotEmpty())){"Incomplete animated WebP."}
    require(frames.sumOf{it.duration.toLong()}<=MAX_DURATION){"Animation exceeds 15 seconds."}
    return Webp(w,h,background,frames)
  }

  private fun put32(out:ByteArrayOutputStream,n:Int){repeat(4){out.write(n ushr (it*8) and 255)}}
  private fun put24(out:ByteArrayOutputStream,n:Int){repeat(3){out.write(n ushr (it*8) and 255)}}
  private fun frameBytes(bytes:ByteArray,f:Frame):ByteArray {
    // Wrap the frame's ALPH/VP8/VP8L chunks as a standalone extended WebP.
    val payload=ByteArrayOutputStream()
    payload.write("WEBPVP8X".toByteArray(Charsets.US_ASCII))
    put32(payload,10)
    var alpha=false;var p=f.start
    while(p<f.end){if(tag(bytes,p)=="ALPH"||tag(bytes,p)=="VP8L")alpha=true;val n=u32(bytes,p+4).toInt();p+=8+n+(n and 1)}
    payload.write(if(alpha)16 else 0);repeat(3){payload.write(0)}
    put24(payload,f.w-1);put24(payload,f.h-1)
    payload.write(bytes,f.start,f.end-f.start)
    val body=payload.toByteArray()
    return ByteArrayOutputStream().apply{write("RIFF".toByteArray(Charsets.US_ASCII));put32(this,body.size);write(body)}.toByteArray()
  }
  private fun webpFrames(bytes:ByteArray,webp:Webp,dir:File):List<Map<String,Any>> {
    val bitmap=Bitmap.createBitmap(webp.width,webp.height,Bitmap.Config.ARGB_8888)
    val canvas=Canvas(bitmap)
    val replace=Paint().apply{xfermode=PorterDuffXfermode(PorterDuff.Mode.SRC)}
    val over=Paint()
    val n=min(MAX_SAMPLES,webp.frames.size)
    val indices=(0 until n).map{if(n==1)0 else it*(webp.frames.size-1)/(n-1)}.toSet()
    val result=mutableListOf<Map<String,Any>>()
    var time=0
    try{
      bitmap.eraseColor(webp.background)
      for((index,f) in webp.frames.withIndex()){
        val encoded=frameBytes(bytes,f)
        val bounds=BitmapFactory.Options().apply { inJustDecodeBounds=true }
        BitmapFactory.decodeByteArray(encoded,0,encoded.size,bounds)
        require(bounds.outWidth==f.w&&bounds.outHeight==f.h){"WebP bitstream dimensions do not match frame bounds."}
        val decoded=BitmapFactory.decodeByteArray(encoded,0,encoded.size) ?: throw IllegalArgumentException("WebP frame decoder rejected this sticker.")
        val rect=Rect(f.x,f.y,f.x+f.w,f.y+f.h)
        try{
          require(decoded.width==f.w&&decoded.height==f.h){"Unexpected WebP frame dimensions."}
          canvas.drawBitmap(decoded,null,rect,if(f.flags and 2 !=0)replace else over)
        }finally{decoded.recycle()}
        if(index in indices)result.add(writeFrame(bitmap,dir,result.size,time))
        if(f.flags and 1 !=0){val paint=Paint().apply{color=webp.background;xfermode=PorterDuffXfermode(PorterDuff.Mode.SRC)};canvas.drawRect(rect,paint)}
        time+=f.duration
      }
      return result
    }finally{bitmap.recycle()}
  }
}
