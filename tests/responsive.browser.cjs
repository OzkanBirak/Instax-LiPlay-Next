const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');

async function main(){
  const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:850},acceptDownloads:true});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>localStorage.setItem('liplay-next-onboarding-v1','complete'));
    await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
    const nav=page.getByText('Print Studio',{exact:true});
    await nav.waitFor({timeout:45000});await nav.click();
    const preview=page.getByTestId('print-preview-pane');
    const tools=page.getByTestId('editing-tools-pane');
    const swap=page.getByTestId('swap-panes');
    const caption=page.getByPlaceholder('Print caption...');
    const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Horizontal document overflow');
    async function sideBySide(swapped){
      await swap.waitFor({state:'visible'});
      await page.waitForFunction(({swapped})=>{
        const a=document.querySelector('[data-testid="print-preview-pane"]')?.getBoundingClientRect();
        const b=document.querySelector('[data-testid="editing-tools-pane"]')?.getBoundingClientRect();
        return a&&b&&a.width>0&&b.width>0&&(swapped?b.right<=a.left+1:a.right<=b.left+1)&&Math.abs(a.top-b.top)<3;
      },{swapped});
      await noOverflow();
    }
    await sideBySide(false);
    await page.screenshot({path:'adaptive-desktop.png'});
    await page.getByLabel('Handwriting mode',{exact:true}).click();
    const surface=page.getByTestId('ink-surface');await surface.waitFor({state:'visible'});
    const box=await surface.boundingBox();await page.mouse.move(box.x+box.width*0.2,box.y+box.height*0.2);await page.mouse.down();await page.mouse.move(box.x+box.width*0.7,box.y+box.height*0.25,{steps:12});await page.mouse.up();
    await page.getByLabel('Handwriting mode',{exact:true}).click();
    await page.getByLabel('Date and time stamp',{exact:true}).click();
    await page.getByLabel('Stamp date and time',{exact:true}).fill('2026-12-13 09:07:00');
    await page.getByText('Opacity: 50% (50% transparent)',{exact:true}).waitFor();
    const opacity=page.getByRole('slider',{name:'Date stamp opacity'});await opacity.focus();await opacity.press('ArrowRight');await page.getByText('Opacity: 51% (49% transparent)',{exact:true}).waitFor();await opacity.press('ArrowLeft');
    await page.getByText('top left',{exact:true}).click();
    await caption.fill('Responsive print test');
    await swap.click();await sideBySide(true);
    assert.equal(await caption.inputValue(),'Responsive print test');
    await page.setViewportSize({width:800,height:1000});await sideBySide(true);
    await page.screenshot({path:'adaptive-tablet.png'});
    assert.equal(await caption.inputValue(),'Responsive print test');
    await page.setViewportSize({width:390,height:820});
    await page.getByTestId('stacked-editor').waitFor({state:'visible'});
    await page.screenshot({path:'adaptive-phone.png'});
    assert.equal(await swap.count(),0);
    assert.equal(await caption.inputValue(),'Responsive print test');
    await noOverflow();
    await page.setViewportSize({width:320,height:480});
    await caption.scrollIntoViewIfNeeded();await noOverflow();
    const downloadPromise=page.waitForEvent('download');
    await page.getByText('Save Photo',{exact:true}).click();
    const download=await downloadPromise;
    assert.match(download.suggestedFilename(),/^instax-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-[a-zA-Z0-9]+\.png$/);
    const png=await fs.readFile(await download.path());
    assert.equal(png.readUInt32BE(16),600);assert.equal(png.readUInt32BE(20),800);
    const UPNG=require('upng-js');const rgba=new Uint8Array(UPNG.toRGBA8(UPNG.decode(Uint8Array.from(png).buffer))[0]);
    // Ink crossed the middle of the print in canonical coordinates; its dark pixels must survive resize and swap.
    let dark=0;for(let y=170;y<190;y++)for(let x=255;x<285;x++)if(rgba[(y*600+x)*4]<50)dark++;assert.ok(dark>10,'Handwriting missing from exported PNG');
    // First glyph of 2026 at top-left has a half-opacity white cell over the gray placeholder.
    const sample=rgba[(24*600+27)*4];assert.ok(sample>=243&&sample<=248,'Unexpected date opacity: '+sample);
    await page.setViewportSize({width:1280,height:850});await sideBySide(true);
    assert.equal(await caption.inputValue(),'Responsive print test');
    // Import a real, browser-generated JPEG with synthetic original capture metadata.
    const base64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=120;c.height=180;const ctx=c.getContext('2d');ctx.fillStyle='#125F91';ctx.fillRect(0,0,c.width,c.height);return c.toDataURL('image/jpeg',1).split(',')[1];});
    const original=require('./captureExifFixture.cjs')(Buffer.from(base64,'base64'));
    const chooserPromise=page.waitForEvent('filechooser');
    await page.getByText('Import original LiPlay photo',{exact:true}).click();
    const chooser=await chooserPromise;await chooser.setFiles({name:'synthetic-liplay.jpg',mimeType:'image/jpeg',buffer:original});
    await page.getByText('Source: Original LiPlay photo EXIF capture time · UTC+03:00',{exact:true}).waitFor({timeout:15000});
    const dateInput=page.getByLabel('Stamp date and time',{exact:true});
    assert.equal(await dateInput.inputValue(),'2024-03-04 05:06:07');
    await dateInput.fill('2020-01-02 03:04:05');await page.getByText('Source: Manually entered date and time',{exact:true}).waitFor();
    await page.getByText('Automatic',{exact:true}).click();assert.equal(await dateInput.inputValue(),'2024-03-04 05:06:07');
    const photoDownload=page.waitForEvent('download');await page.getByText('Save Photo',{exact:true}).click();
    const photoPng=await fs.readFile(await (await photoDownload).path());
    const photoRgba=new Uint8Array(UPNG.toRGBA8(UPNG.decode(Uint8Array.from(photoPng).buffer))[0]);
    const blue=(data,x,y)=>{const at=(y*600+x)*4;assert.ok(data[at]<40&&data[at+1]>70&&data[at+2]>120, 'Unexpected margin or missing photo at '+x+','+y+': '+Array.from(data.slice(at,at+4)));};
    for(const [x,y] of [[300,400],[0,0],[599,0],[0,799],[599,799],[300,799]])blue(photoRgba,x,y);
    // The on-screen image rect and the printable canvas must fill the same area.
    const image=await page.getByTestId('print-composition-image').boundingBox(),canvas=await page.getByTestId('print-composition').boundingBox();
    assert.ok(Math.abs(image.x-canvas.x)<1&&Math.abs(image.y-canvas.y)<1&&Math.abs(image.width-canvas.width)<1&&Math.abs(image.height-canvas.height)<1);
    // The former white footer is preserved only when chosen deliberately.
    await page.getByText('Save Photo',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Digital frame',exact:true}).click();
    const legacyDownload=page.waitForEvent('download');await page.getByText('Save Photo',{exact:true}).click();
    const legacyPng=await fs.readFile(await (await legacyDownload).path());
    const legacy=new Uint8Array(UPNG.toRGBA8(UPNG.decode(Uint8Array.from(legacyPng).buffer))[0]);
    for(const [x,y] of [[0,0],[599,0],[0,799],[599,799]])assert.deepEqual(Array.from(legacy.slice((y*600+x)*4,(y*600+x)*4+4)),[255,255,255,255]);
    await page.getByText('Save Photo',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Full bleed',exact:true}).click();
    const jpegDownload=page.waitForEvent('download');await page.getByText('Prepare Print JPEG',{exact:true}).click();
    const jd=await jpegDownload;assert.match(jd.suggestedFilename(),/\.jpg$/);
    const jpeg=await fs.readFile(await jd.path());assert.equal(jpeg.readUInt16BE(0),0xffd8);
    const decoded=await page.evaluate(async data=>{const bmp=await createImageBitmap(new Blob([Uint8Array.from(data)],{type:'image/jpeg'}));const cv=document.createElement('canvas');cv.width=bmp.width;cv.height=bmp.height;const ctx=cv.getContext('2d');ctx.drawImage(bmp,0,0);const pixels=[[300,400],[0,0],[599,0],[0,799],[599,799],[300,799]].map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data));bmp.close();return {width:cv.width,height:cv.height,pixels};},Array.from(jpeg));
    assert.equal(decoded.width,600);assert.equal(decoded.height,800);for(const p of decoded.pixels)assert.ok(p[0]<40&&p[1]>70&&p[2]>120,'Prepared JPEG contains a margin or is missing image: '+p);
    assert.deepEqual(errors,[]);
    console.log('Desktop, tablet, compact resizing, pane swap, retained caption, full-bleed PNG/JPEG edge pixels and optional digital frame passed.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
