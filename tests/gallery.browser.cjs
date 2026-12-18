const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
async function main(){
  const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}: {})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:820},acceptDownloads:true,hasTouch:true});
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>localStorage.setItem('liplay-next-onboarding-v1','complete'));
    await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
    const goGallery=async()=>{await page.getByText('Gallery',{exact:true}).first().click();await page.getByTestId('gallery-screen').waitFor();};
    await goGallery();
    await page.getByText('Your story starts here').waitFor();
    await page.screenshot({path:'gallery-empty.png'});
    const cdp=await page.context().newCDPSession(page);
    async function swipe(x1,x2,y){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y}]});
      for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x1+(x2-x1)*i/10,y}]});await page.waitForTimeout(16);}
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    await swipe(345,45,310);
    await page.getByRole('tab',{name:'Device',selected:true}).waitFor();
    await page.getByText('Browse your files').waitFor();
    await page.getByRole('tab',{name:'Instax'}).click();
    const photo=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=180;c.height=240;const ctx=c.getContext('2d');ctx.fillStyle='#56795a';ctx.fillRect(0,0,180,240);ctx.fillStyle='#e7b89c';ctx.fillRect(40,40,120,150);return c.toDataURL('image/jpeg',1).split(',')[1];}),'base64');
    await page.getByRole('button',{name:'Import',exact:true}).click();
    const choose=page.waitForEvent('filechooser');
    await page.getByText('Printed camera transfers',{exact:true}).click();
    await (await choose).setFiles({name:'DSCF0001.JPG',mimeType:'image/jpeg',buffer:photo});
    const tile=page.getByRole('button',{name:'DSCF0001.JPG, Printed image, Transferred image'});
    await tile.waitFor({timeout:15000});
    await page.getByRole('button',{name:'Sound',exact:true}).click();
    await page.getByText('No sound photos').waitFor();
    await page.getByRole('button',{name:'All',exact:true}).click();
    await tile.click();
    // Full-resolution image must load before any button or gesture.
    await page.waitForFunction(()=>{const image=document.querySelector('[data-testid="gallery-swipe-image"] img');return image&&image.complete&&image.naturalWidth>0&&image.naturalHeight>0;});
    await page.getByRole('button',{name:'Zoom in'}).click();
    await page.getByRole('button',{name:'Zoom out'}).click();
    const photoDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Export original photo'}).click();assert.deepEqual(await fs.readFile(await (await photoDownload).path()),photo);
    // Valid 1-second 8 kHz PCM WAV, no private media.
    const wav=Buffer.alloc(44+48000);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVE',8);wav.write('fmt ',12);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(48000,40);
    const soundChooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add sound'}).click();
    await (await soundChooser).setFiles({name:'DSCF0001.WAV',mimeType:'audio/wav',buffer:wav});
    await page.getByRole('button',{name:'Confirm matching sound'}).click();
    await page.getByText('Recording attached and saved.').waitFor();
    const play=page.getByRole('button',{name:'Play recording'});await play.waitFor();await play.click();await page.getByRole('button',{name:'Pause recording'}).waitFor();await page.getByRole('button',{name:'Pause recording'}).click();
    const soundDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Export original recording'}).click();assert.deepEqual(await fs.readFile(await (await soundDownload).path()),wav);
    await page.screenshot({path:'gallery-viewer.png'});
    await page.getByRole('button',{name:'Close photo viewer'}).click();
    await page.getByRole('button',{name:'DSCF0001.JPG, Printed image, Sound-recorded image, Transferred image'}).waitFor();
    await page.screenshot({path:'gallery-populated.png'});
    await page.reload();await goGallery();
    await page.getByRole('button',{name:'DSCF0001.JPG, Printed image, Sound-recorded image, Transferred image'}).waitFor();
    const settled=async(tab)=>{
      await page.getByRole('tab',{name:tab,selected:true}).waitFor();
      await page.waitForFunction(tab=>{
        const outer=document.querySelector('[data-testid="gallery-pager"]').getBoundingClientRect();
        const selected=document.querySelector('[data-testid="gallery-'+tab.toLowerCase()+'-page"]').getBoundingClientRect();
        const other=document.querySelector('[data-testid="gallery-'+(tab==='Instax'?'device':'instax')+'-page"]').getBoundingClientRect();
        return Math.abs(outer.width-selected.width)<2&&Math.abs(outer.left-selected.left)<2&&(other.right<=outer.left+2||other.left>=outer.right-2);
      },tab);
    };
    await page.setViewportSize({width:820,height:1000});await page.emulateMedia({colorScheme:'dark'});
    await settled('Instax');
    await page.screenshot({path:'gallery-tablet-dark.png'});
    await page.getByRole('tab',{name:'Device'}).click();await settled('Device');
    await page.getByText('Browse your files').waitFor();
    await page.setViewportSize({width:1280,height:850});await settled('Device');
    await page.setViewportSize({width:320,height:480});await settled('Device');
    await page.getByRole('tab',{name:'Instax'}).click();await settled('Instax');
    await page.getByRole('button',{name:'DSCF0001.JPG, Printed image, Sound-recorded image, Transferred image'}).click();
    await page.getByRole('button',{name:'Export original recording'}).scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await page.screenshot({path:'gallery-compact-viewer.png'});
    await page.getByRole('button',{name:'Close photo viewer'}).click();
    await page.setViewportSize({width:390,height:820});
    const second=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=80;c.height=110;const ctx=c.getContext('2d');ctx.fillStyle='#c23948';ctx.fillRect(0,0,80,110);return c.toDataURL('image/jpeg',1).split(',')[1];}),'base64');
    await page.getByRole('button',{name:'Import',exact:true}).click();
    const choose2=page.waitForEvent('filechooser');
    await page.getByText('Printed camera transfers',{exact:true}).click();
    await (await choose2).setFiles({name:'DSCF0002.JPG',mimeType:'image/jpeg',buffer:second});
    await page.getByRole('button',{name:'DSCF0002.JPG, Printed image, Transferred image'}).click();
    await page.getByText('1 of 2',{exact:true}).waitFor();
    const bounds=await page.getByTestId('gallery-swipe-image').boundingBox();
    await swipe(bounds.x+bounds.width*.85,bounds.x+bounds.width*.15,bounds.y+bounds.height*.45);
    await page.getByText('2 of 2',{exact:true}).waitFor();
    const opposite=await page.getByTestId('gallery-swipe-image').boundingBox();
    await swipe(opposite.x+opposite.width*.15,opposite.x+opposite.width*.85,opposite.y+opposite.height*.45);
    await page.getByText('1 of 2',{exact:true}).waitFor();
    await page.keyboard.press('ArrowRight');await page.getByText('2 of 2',{exact:true}).waitFor();
    await page.keyboard.press('ArrowLeft');await page.getByText('1 of 2',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Details',exact:true}).click();
    await page.getByText('Photo details',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Add geolocation tag'}).click();
    await page.getByLabel('Latitude',{exact:true}).fill('41');await page.getByLabel('Longitude',{exact:true}).fill('29');
    await page.getByRole('button',{name:'Apply geolocation tag'}).click();
    await page.getByText('Geolocation tag saved in Gallery.').waitFor();
    await page.getByText('41.00000, 29.00000').waitFor();
    await page.getByRole('button',{name:'Close photo viewer'}).click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Gallery document overflow');
    assert.deepEqual(errors,[]);
    console.log('Gallery browser import, filters, device fallback, zoom, sound attachment/play, persistence and resized dark layout passed.');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
