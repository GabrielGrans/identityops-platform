const {chromium}=require('playwright-core'), assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const page=await browser.newPage({viewport:{width:1250,height:900}});
page.setDefaultTimeout(3000);
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.goto(pathToFileURL('frontend/public/IdentityOps-Lab.html').href);
const categories=['Concessão','Revogação','Revisão','Concessão','Triagem manual'];
for(let i=0;i<5;i++){
 await page.locator('#queue button').nth(i).click();
 let s=await page.locator('#prediction').innerText();console.log(s);assert(s.includes(categories[i]));
 if(i===0){assert(!(await page.locator('#action').innerText()).includes('Solicitar aprovação'));}
 await page.fill('#reason','Análise de teste'); await page.click('#decision .primary');
}
assert((await page.innerText('#stats')).includes('100%'));
let dl=page.waitForEvent('download'); await page.click('#download');assert.equal(JSON.parse(require('fs').readFileSync(await (await dl).path())).length,5);
page.once('dialog',d=>d.accept());await page.click('#reset');
await page.fill('#request','revogar conta do funcionário desligado');assert((await page.innerText('#prediction')).includes('Revogação'));assert((await page.innerText('#policy')).includes('Segregação'));
await page.setViewportSize({width:375,height:800});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
assert.deepEqual(errors,[]); console.log('OK')
}finally{await browser.close()}
})()


