const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:820},acceptDownloads:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
    await page.addInitScript(()=>localStorage.setItem('liplay-next-onboarding-v1','complete'));
    await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
    const open=()=>page.getByRole('button',{name:'gallery',exact:true}).click();
    await open();
    await page.getByText('Make room for memories',{exact:true}).waitFor();
    await page.mouse.move(340,720);await page.mouse.down();await page.mouse.move(40,720,{steps:14});await page.mouse.up();
    await page.waitForFunction(()=>document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.includes('Device photos'));
    await page.getByText('Browse local photos',{exact:true}).waitFor();
    await page.getByRole('tab',{name:'Instax'}).click();
    await page.waitForTimeout(350);
    await page.screenshot({path:'/tmp/gallery-empty.png'});
    await page.getByRole('tab',{name:'Device photos'}).click();
    await page.getByText('Browse local photos',{exact:true}).waitFor();
    await page.getByRole('tab',{name:'Instax'}).click();
    const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=180;c.height=240;const ctx=c.getContext('2d');ctx.fillStyle='#196A75';ctx.fillRect(0,0,180,240);ctx.fillStyle='#E0B767';ctx.fillRect(25,32,130,150);return c.toDataURL('image/png').split(',')[1];});
    const bytes=Buffer.from(png,'base64');
    async function importPhoto(kind){
      await page.getByRole('button',{name:'Import to Instax Gallery'}).click();
      if(kind==='transferred'){await page.getByRole('button',{name:'Import transferred prints'}).click();}
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:kind==='transferred'?'Choose transferred prints':'Import edited photos',exact:true}).last().click()]);
      await chooser.setFiles({name:'sample.png',mimeType:'image/png',buffer:bytes});
      await page.getByText('1 original photo imported.',{exact:true}).waitFor({timeout:20000});
    }
    await importPhoto('edited');await importPhoto('transferred');
    const tile=page.getByRole('button',{name:'sample.png, Printed image, Transferred image, Edited image'});
    await tile.waitFor();assert.equal(await tile.count(),1);
    await page.waitForTimeout(350);await page.screenshot({path:'/tmp/gallery-full.png'});
    await tile.click();await page.getByRole('button',{name:'Close image viewer'}).waitFor();
    await page.getByRole('button',{name:'Zoom in'}).click();await page.getByRole('button',{name:'Reset image zoom'}).click();
    const wav=Buffer.alloc(44+8000);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(8000,28);wav.writeUInt16LE(1,32);wav.writeUInt16LE(8,34);wav.write('data',36);wav.writeUInt32LE(8000,40);wav.fill(128,44);
    const soundChooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Attach sound'}).click();await (await soundChooser).setFiles({name:'sample.wav',mimeType:'audio/wav',buffer:wav});
    await page.getByText('Recorded sound',{exact:true}).waitFor({timeout:20000});
    const play=page.getByRole('button',{name:'Play recording'});await play.waitFor();await play.click();await page.getByRole('button',{name:'Pause recording'}).waitFor({timeout:5000});
    await page.getByRole('button',{name:'Save original audio'}).waitFor();
    await page.screenshot({path:'/tmp/gallery-viewer.png'});
    const soundDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Save original audio'}).click();assert.deepEqual(await fs.readFile(await (await soundDownload).path()),wav);
    const download=page.waitForEvent('download');await page.getByRole('button',{name:'Save original',exact:true}).click();assert.deepEqual(await fs.readFile(await (await download).path()),bytes);
    await page.getByRole('button',{name:'Close image viewer'}).click();
    await page.reload();await open();
    await page.getByRole('button',{name:'sample.png, Printed image, Sound-recorded image, Transferred image, Edited image'}).waitFor();
    await page.setViewportSize({width:800,height:1000});
    await page.screenshot({path:'/tmp/gallery-tablet.png'});
    await page.emulateMedia({colorScheme:'dark'});await page.waitForTimeout(200);await page.screenshot({path:'/tmp/gallery-dark.png'});
    await page.setViewportSize({width:320,height:480});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
    assert.deepEqual(errors,[]);
    console.log('Gallery import, status deduplication, viewer, audio, exact-byte export, persistence, and viewport resizing passed.');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
