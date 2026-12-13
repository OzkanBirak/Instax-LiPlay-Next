const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');

async function main(){
  const browser=await chromium.launch({headless:true});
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
    await caption.fill('Responsive print test');
    await swap.click();await sideBySide(true);
    assert.equal(await caption.inputValue(),'Responsive print test');
    await page.setViewportSize({width:800,height:1000});await sideBySide(true);
    assert.equal(await caption.inputValue(),'Responsive print test');
    await page.setViewportSize({width:390,height:820});
    await page.getByTestId('stacked-editor').waitFor({state:'visible'});
    assert.equal(await swap.count(),0);
    assert.equal(await caption.inputValue(),'Responsive print test');
    await noOverflow();
    await page.setViewportSize({width:320,height:480});
    await caption.scrollIntoViewIfNeeded();await noOverflow();
    const downloadPromise=page.waitForEvent('download');
    await page.getByText('600 × 800 PNG',{exact:true}).click();
    const download=await downloadPromise;
    const png=await fs.readFile(await download.path());
    assert.equal(png.readUInt32BE(16),600);assert.equal(png.readUInt32BE(20),800);
    await page.setViewportSize({width:1280,height:850});await sideBySide(true);
    assert.equal(await caption.inputValue(),'Responsive print test');
    assert.deepEqual(errors,[]);
    console.log('Desktop, tablet, compact resizing, pane swap, retained caption and PNG size passed.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
