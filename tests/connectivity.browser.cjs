const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function main(){
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  for(const [width,height,colorScheme] of [[320,480,'light'],[390,820,'dark'],[820,1000,'dark'],[1280,850,'light']]){
   const page=await browser.newPage({viewport:{width,height},colorScheme});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(()=>localStorage.setItem('liplay-next-onboarding-v1','complete'));
   await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
   const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Document overflow at '+width);
   const home=async()=>{const nav=page.getByRole('button',{name:/^home$/i});if(await nav.count())await nav.first().click();else await page.getByRole('button',{name:'chevron back'}).click();};
   await page.getByText(/Printer\s*Module/).first().waitFor();
   await page.getByRole('button',{name:/^devices$/i}).first().click();
   await page.getByText('Camera feature status',{exact:true}).scrollIntoViewIfNeeded();
   await page.getByText('Unknown / blocked',{exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Scan Paired Devices'}).count(),0,'Web should not offer Android-only paired scan');
   await noOverflow();
   await page.screenshot({path:'adaptive-devices-'+width+'.png'});
   await page.getByRole('button',{name:'Pairing Guide'}).click();
   await page.getByText(/PAIRING REGISTRATION/).waitFor();
   await page.getByRole('button',{name:'View Devices'}).scrollIntoViewIfNeeded();
   await noOverflow();
   await page.screenshot({path:'adaptive-pairing-'+width+'.png'});
   await page.getByRole('button',{name:'View Devices'}).click();
   await page.getByText('Remote Shooting',{exact:true}).last().click();
   await page.getByText('Live view unavailable',{exact:true}).waitFor();
   assert.equal(await page.getByText(/the\\nmoment/).count(),0,'Remote headline contains a literal escape');await page.getByRole('button',{name:'Demo shutter'}).scrollIntoViewIfNeeded();
   assert.ok(await page.getByRole('button',{name:'Demo shutter'}).isDisabled());
   await noOverflow();
   await page.screenshot({path:'adaptive-remote-'+width+'.png'});
   await page.getByRole('button',{name:'Back',exact:true}).click();
   await page.getByRole('button',{name:/^frames$/i}).first().click();
   await page.getByText('Frame Style',{exact:true}).scrollIntoViewIfNeeded();
   await noOverflow();
   await page.getByRole('button',{name:/^shortcuts$/i}).first().click();
   await page.getByText('BUTTON 03',{exact:true}).scrollIntoViewIfNeeded();
   await noOverflow();
   await home();
   await page.getByRole('button',{name:'menu',exact:true}).click();
   await page.getByText('Device Management',{exact:true}).scrollIntoViewIfNeeded();
   await noOverflow();
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Connectivity, pairing, remote, frame, shortcut and settings navigation passed at four viewport sizes.');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
