const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage();
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>console.error(e.message));
  await page.route('https://demo.test/**',route=>route.fulfill({contentType:'text/html',body:route.request().url().endsWith('/')?'<iframe sandbox="allow-scripts allow-downloads allow-forms" src="/IdentityOps-Lab.html#iga"></iframe>':fs.readFileSync('frontend/public/IdentityOps-Lab.html')}));
  await page.goto('https://demo.test/');
  const f=page.frameLocator('iframe');
  await f.locator('#igName').fill('Teste offline');
  await f.locator('#igNew button').click();
  for(let i=0;i<10;i++){
   assert.equal(await f.locator('#igChoice option').count(),i<6?2:3);
   await f.locator('#igChoice').selectOption(i<8?'Revogar':'Manter');
   await f.locator('#igReason').fill('Justificativa de teste');
   await f.locator('#igSubmit').click();
  }
  await f.locator('#igClose').click();
  await f.locator('#igClose').click();
  const [file]=await Promise.all([page.waitForEvent('download'),f.locator('#igExport').click()]);
  const report=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.ok(report.finished&&report.simulation&&report.events.length===10);
  console.log('Sandbox OK');
 }finally{await browser.close()}
})();
