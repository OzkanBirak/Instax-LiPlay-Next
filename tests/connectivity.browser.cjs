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
   await page.getByText(/Camera\s*Hub/).first().waitFor();
   await page.getByRole('button',{name:/^devices$/i}).first().click();
   await page.getByText('Camera feature status',{exact:true}).scrollIntoViewIfNeeded();
   await page.getByText('Physical shortcuts',{exact:true}).waitFor();
   assert.ok(await page.getByText('Research only / blocked',{exact:true}).count()>=2,'Unverified shortcut and sound writes must remain blocked');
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
   assert.equal(await page.getByRole('button',{name:'Start live preview'}).count(),0,'Web must not expose Android-only preview');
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
  // An explicitly mocked narrow desktop bridge must present the Linux-only status panel,
  // label ambiguous readings, clear results when the input changes, and remain responsive.
  for(const [width,height,colorScheme] of [[320,480,'dark'],[1280,850,'light']]){
   const page=await browser.newPage({viewport:{width,height},colorScheme});
   await page.addInitScript(()=>{
    localStorage.setItem('liplay-next-onboarding-v1','complete');
    window.liplayDesktop={readStatus:async(address,channel)=>{
     if(address!=='00:11:22:33:44:55'||channel!==3)throw Error('Unexpected mock input');
     return {manufacturer:'FUJIFILM',model:'HM1',firmware:'3.09',imageWidth:600,imageHeight:800,reportedImageLimit:153600,batteryStateCode:2,batteryLevelCode:8,printerFlags:37,filmRemainingCandidate:5};
    }};
   });
   await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:/^devices$/i}).first().click();
   const read=page.getByRole('button',{name:'Read camera status'});
   await read.waitFor();assert.ok(await read.isDisabled());
   await page.getByLabel('Camera address',{exact:true}).fill('00:11:22:33:44:55');
   await page.getByLabel('SDP server channel',{exact:true}).fill('3');
   assert.ok(await read.isEnabled());await read.click();
   await page.getByText('Battery codes: 2 / 8 (not a percentage)').waitFor();
   await page.getByText('Possible film remaining: 5 (verify on camera)').waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await page.screenshot({path:'adaptive-desktop-status-'+width+'.png'});
   await page.getByLabel('SDP server channel',{exact:true}).fill('0');
   assert.ok(await read.isDisabled());assert.equal(await page.getByText(/Battery codes: 2/).count(),0);
   await page.close();
  }
  console.log('Connectivity, pairing, remote, frame, shortcut and settings navigation passed at four viewport sizes.');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
